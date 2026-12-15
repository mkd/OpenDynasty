// SPDX-License-Identifier: AGPL-3.0-only
// node tests/prebuilt.mjs OpenDynasty.tar.gz [--revision HEAD]
// Run from the release checkout with Git, Python 3 and Node 24. No npm
// dependencies, Docker daemon, SSH access or existing game data required.
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createReadStream, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { request } from 'node:http'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [archive,flag,ref='HEAD',...extra]=process.argv.slice(2)
if(!archive || extra.length || (flag!==undefined && (flag!=='--revision' || !process.argv[4])))
  throw Error('Usage: node tests/prebuilt.mjs OpenDynasty.tar.gz [--revision HEAD]')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const revision=git('rev-parse','--verify','--end-of-options',ref+'^{commit}')
const scratch=mkdtempSync(join(tmpdir(),'od-prebuilt-'))
const release=join(scratch,'release')
const dist=join(release,'dist')
const host='127.0.0.1'
const domain='release.invalid'
const origin='https://'+domain

// A standalone archive is also valid. A packaged release must agree with the
// checksum the launcher will use, without printing its host or account name.
async function verifyChecksum() {
  const descriptor=join(dirname(archive),'deployment.txt')
  if(!existsSync(descriptor)) return
  const hash=createHash('sha256')
  for await (const chunk of createReadStream(archive)) hash.update(chunk)
  const fields=readFileSync(descriptor,'utf8').trim().split(/\s+/)
  assert.ok(fields.length===4 && fields[3]===hash.digest('hex'),'Invalid deployment checksum')
}

// Use the deployment toolchain's archive readers. Neither tar nor zip members
// are trusted. Write regular files individually, never permissions or links.
// A reference Git archive avoids trusting the release's own revision label.
// Compare decompressed sources across Git versions, time zones and platforms.
function extract() {
  const reference=join(scratch,'expected.zip')
  git('archive','--format=zip','--prefix=OpenDynasty/','--output='+reference,revision)
  const check=spawnSync('python3',['-I','-c',String.raw`
import gzip, re, shutil, sys, tarfile, tempfile, zipfile
from pathlib import Path
archive, reference, revision, root = sys.argv[1:]
root = Path(root)
root.mkdir(mode=0o700)
def require(ok, message):
    if not ok:
        raise SystemExit(message)
# Bound the decoded envelope, including extended tar headers.
with gzip.open(archive, 'rb') as src, tempfile.TemporaryFile() as raw:
    while True:
        chunk = src.read(1048576)
        if not chunk:
            break
        require(raw.tell() + len(chunk) <= 512 * 1048576, 'Oversized release')
        raw.write(chunk)
    raw.seek(0)
    files = set()
    with tarfile.open(fileobj=raw, mode='r:') as tar:
        for index, item in enumerate(tar):
            require(index < 4096, 'Too many release entries')
            name = item.name[2:] if item.name.startswith('./') else item.name
            if name in ('', '.') and item.isdir():
                continue
            require(all(re.fullmatch('[a-zA-Z0-9_][a-zA-Z0-9_.-]*', part) for part in name.split('/')),
                    'Unsafe release path: ' + repr(name))
            if item.isdir():
                continue
            require(item.type in (tarfile.REGTYPE, tarfile.AREGTYPE) and not item.issparse(),
                    'Refusing links or special files: ' + name)
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(item) as source, path.open('xb') as target:
                shutil.copyfileobj(source, target)
            files.add(name)
require((root / 'REVISION').read_bytes() == (revision + '\n').encode(), 'REVISION differs from requested Git commit')
prefix = 'OpenDynasty/'
with zipfile.ZipFile(reference) as expected, zipfile.ZipFile(root / 'dist/source.zip') as source:
    require(source.comment == revision.encode(), 'Wrong Git commit in source.zip')
    require(sorted(expected.namelist()) == sorted(source.namelist()), 'Wrong file list in source.zip')
    runtime = {'Dockerfile':'Dockerfile', 'package.json':'package.json',
               'compose.yaml':'deploy/subpath/compose.yaml', 'install.py':'deploy/subpath/install.py'}
    for item in expected.infolist():
        name = item.filename
        other = source.getinfo(name)
        require(item.file_size == other.file_size and item.external_attr == other.external_attr
                and expected.read(item) == source.read(other), 'Wrong source: ' + name)
        file = name[len(prefix):]
        if not item.is_dir() and file.startswith(('server/', 'src/')):
            runtime[file] = file
        if not item.is_dir() and file.startswith('public/'):
            runtime['dist/' + file[7:]] = file
    for target, original in runtime.items():
        require((root / target).read_bytes() == expected.read(prefix + original),
                'Wrong packaged file: ' + target)
    allowed = set(runtime) | {'REVISION', 'dist/index.html', 'dist/atlas.html', 'dist/study.html',
                              'dist/source.zip', 'dist/media.json'}
    require(allowed <= files, 'Missing package files: ' + repr(allowed - files))
    for file in files - allowed:
        require(re.fullmatch(r'dist/assets/[a-zA-Z0-9_-]+\.(js|css)', file), 'Unexpected package file: ' + file)
`,resolve(archive),reference,revision,release],{stdio:'inherit',timeout:90_000})
  if(check.error) throw check.error
  assert.equal(check.status,0,'Prebuilt package does not match '+revision)
}

async function start() {
  const slot=createServer()
  slot.listen(0,host)
  await once(slot,'listening')
  const {port}=slot.address()
  slot.close()
  await once(slot,'close')
  const child=spawn(process.execPath,['server/index.mjs'],{
    cwd:release,stdio:['ignore','pipe','inherit'],
    env:{NODE_ENV:'production',OD_BIND:host,OD_PORT:String(port),OD_ORIGIN:origin,
      OD_COOKIE_PATH:'/opendynasty/',OD_DATA_DIR:join(scratch,'private'),OD_GUEST:'1',OD_SIGNUP:'1'}
  })
  const exited=once(child,'exit')
  async function stop() {
    const timeout=setTimeout(()=>child.kill('SIGKILL'),3000)
    try { child.kill('SIGTERM'); await exited }
    finally {clearTimeout(timeout)}
  }
  try {
    let output=''
    const ready=new Promise(resolve=>{
      child.stdout.setEncoding('utf8').on('data',chunk=>{
        output+=chunk
        if(output.includes('OpenDynasty listening on '+host+':'+port)) resolve()
      })
    })
    let timer
    try {
      await Promise.race([ready,exited.then(()=>{throw Error('Packaged server exited during startup')}),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Packaged server startup timeout')),15000)})])
    } finally {clearTimeout(timer)}
    return {port,stop}
  } catch(error) {
    await stop()
    throw error
  }
}

// Emulate the reverse proxy after stripping /opendynasty/. Never use the
// public Host header to choose a destination. Do not follow redirects.
function get(port,path,{method='GET',headers={},body,status=200}={}) {
  return new Promise((resolve,reject)=>{
    const req=request({host,port,path,method,agent:false,signal:AbortSignal.timeout(20000),
      headers:{host:domain,origin,...headers}},res=>{
      const chunks=[]
      res.on('data',chunk=>chunks.push(chunk))
      res.on('error',reject)
      res.on('end',()=>{
        if(res.statusCode!==status) reject(Error(method+' '+path+' returned HTTP '+res.statusCode))
        else resolve({headers:res.headers,bytes:Buffer.concat(chunks)})
      })
    })
    req.on('error',reject)
    req.end(body)
  })
}

async function verifyFiles(port,mapVersion) {
  const html=(await get(port,'/')).bytes.toString()
  assert.match(html,/<title>OpenDynasty/)
  const entries=[...html.matchAll(/(?:src|href)="\.\/(assets\/[\w.-]+)"/g)].map(match=>match[1])
  for(const extension of ['js','css']) assert.ok(entries.some(path=>path.endsWith('.'+extension)))
  let scripts=''
  for(const name of entries) {
    const {bytes,headers}=await get(port,'/'+name)
    assert.ok(bytes.length>0)
    assert.match(headers['content-type'],name.endsWith('.js')?/javascript/:/text\/css/)
    if(name.endsWith('.js')) scripts+=bytes.toString()
  }
  assert.ok(scripts.includes(mapVersion),'Browser and packaged server map versions differ')
  const zip=await get(port,'/source.zip')
  assert.match(zip.headers['content-type'],/application\/zip/)
  assert.ok(zip.bytes.equals(readFileSync(join(dist,'source.zip'))))
  const manifest=JSON.parse((await get(port,'/media.json')).bytes)
  assert.equal(manifest.version,JSON.parse(readFileSync(join(release,'package.json'))).version)
  const expected=['art','audio','concepts','panoramas'].flatMap(dir=>readdirSync(join(dist,dir)).map(file=>dir+'/'+file))
  assert.deepEqual(Object.keys(manifest.assets).sort(),expected.sort())
  for(const [name,info] of Object.entries(manifest.assets)) {
    const {bytes,headers}=await get(port,'/'+name+'?v='+info.sha256)
    assert.ok(scripts.includes(info.sha256),'Browser lacks media fingerprint for '+name)
    assert.equal(info.source,'public/'+name)
    assert.equal(headers['content-type'],info.type)
    assert.match(headers['cache-control'],/immutable/)
    assert.equal(bytes.length,info.bytes,name)
    assert.ok(bytes.length>0,name)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),info.sha256,name)
    if(name.endsWith('.mp3')) {
      const part=await get(port,'/'+name,{headers:{range:'bytes=0-31'},status:206})
      assert.ok(part.bytes.equals(bytes.subarray(0,32)))
    }
  }
  console.log('Verified browser entry, matching source ZIP and '+expected.length+' public media files.')
}

async function verifyRoom(mapVersion) {
  const headers={'content-type':'application/json','x-opendynasty-map':mapVersion}
  let server=await start()
  async function api(path,body) {
    const reply=await get(server.port,'/api/'+path,{method:body?'POST':'GET',headers,body:JSON.stringify(body)})
    assert.equal(reply.headers['cache-control'],'no-store')
    const data=JSON.parse(reply.bytes)
    if(path==='guest') {
      const cookie=reply.headers['set-cookie'][0]
      assert.match(cookie,/^__Secure-opendynasty=.+; Path=\/opendynasty\/; HttpOnly; SameSite=Strict;.+; Secure$/)
      headers.cookie=cookie.split(';')[0]
      headers['x-opendynasty-user']=data.user
    }
    return data
  }
  try {
    await verifyFiles(server.port,mapVersion)
    await api('guest',{})
    const lobby=await api('rooms',{civ:'finland',bots:1,mapSeed:17})
    const startRoom=await api('rooms/start',{code:lobby.code,revision:lobby.revision,frontier:true})
    const order=(room,command)=>api('rooms/command',{code:room.code,revision:room.revision,command})
    const founded=await order(startRoom,{type:'found',unit:1})
    assert.equal(founded.view.mapSeed,17)
    assert.equal(founded.view.cities.length,1)
    assert.ok(founded.view.frontier && founded.view.explored.length)
    const {id}=await api('checkpoints',{code:founded.code,revision:founded.revision,name:'Packaged game'})
    const advanced=await order(founded,{type:'end'})
    assert.equal(advanced.view.turn,2)
    await server.stop()
    server=await start()
    assert.deepEqual((await api('rooms/'+advanced.code)).view,advanced.view)
    const restored=await api('checkpoints/restore',{id})
    assert.notEqual(restored.code,founded.code)
    assert.deepEqual(restored.view,founded.view)
    assert.deepEqual((await order(restored,{type:'end'})).view,advanced.view)
  } finally {await server.stop()}
}

try {
  assert.ok(statSync(archive).isFile(),'Pass a local regular file')
  await verifyChecksum()
  extract()
  const {MAP_VERSION}=await import(pathToFileURL(join(release,'src/earth/grid.ts')))
  await verifyRoom(MAP_VERSION)
  console.log('Verified generated map, restart, restore and replay for '+revision+'.')
} finally {rmSync(scratch,{recursive:true,force:true})}
