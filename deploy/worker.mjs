// SPDX-License-Identifier: AGPL-3.0-only
// Build a standalone Worker from the same browser and simulation sources.
// Only deploy this adapter behind a trusted identity gateway. See docs/hosting.md.
import { build } from 'vite'
import { mediaDefine, mediaManifest } from './media.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const output = process.argv[2] ?? 'dist-worker'
if (!['dist', 'dist-worker'].includes(output)) throw new Error('Choose dist or dist-worker.')
const manifest = '.openai/hosting.json'
const media = mediaManifest({worker:true,audio:process.env.OD_WORKER_AUDIO!=='0'})
const assets = Object.values(media.assets).map(entry=>entry.source)
const sourceFiles = [
  'index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts',
  '.gitattributes', 'LICENSE.md', 'LICENSES/README.md', 'LICENSES/AGPL-3.0-only.txt', 'LICENSES/CC-BY-SA-4.0.txt',
  'README.md', 'server/edge.mjs', 'server/turns.mjs', 'server/views.mjs', 'server/media.mjs', 'tests/licenses.test.mts',
  'deploy/media.mjs', 'tests/media.test.mts',
  ...(existsSync('docs/audio-sources.py')?['docs/audio-sources.py']:[]),
  'deploy/gateway.mjs', 'deploy/worker.mjs', 'drizzle/0000_worlds.sql',
  'tests/edge.test.mts', 'tests/earth.test.mts', 'tests/geography.test.mts',
  ...readdirSync('src/earth').filter(f=>/^[a-z0-9-]+\.(ts|css)$/.test(f)).map(f=>'src/earth/'+f),
  ...readdirSync('docs').filter(f=>/^[a-z]+\.md$/.test(f)).map(f=>'docs/'+f)
]
const scratch = mkdtempSync(join(tmpdir(), 'earth-build-'))
try {
  // Store each media file once. Serve its range from the matching source archive.
  const zip = join(scratch, 'source.zip')
  execFileSync('zip', ['-Xq', zip, ...sourceFiles])
  execFileSync('zip', ['-Xq0', zip, ...assets])
  const source = readFileSync(zip)
  const ranges = {'/source.zip':{offset:0,bytes:source.length,type:'application/zip'}}
  for (const [path,{source:file,bytes,type,sha256}] of Object.entries(media.assets)) {
    const offset = source.indexOf(readFileSync(file))
    if (offset < 0) throw new Error('Missing media in source archive: '+file)
    ranges['/'+path]={offset,bytes,type,sha256}
  }
  const browser = await build({configFile:false, publicDir:false, define:mediaDefine(media), logLevel:'warn', build:{write:false}})
  const pages = {'/media.json':['application/json; charset=utf-8',JSON.stringify(media)]}
  for (const file of browser.output) {
    const name = file.fileName
    const type = name.endsWith('.html')?'text/html':name.endsWith('.js')?'text/javascript':'text/css'
    pages['/'+name] = [type+'; charset=utf-8',file.type==='asset'?Buffer.from(file.source).toString():file.code]
  }
  const gateway = await build({
    configFile:false, publicDir:false, logLevel:'warn',
    build:{ssr:'deploy/gateway.mjs',write:false, target:'es2022',minify:false}
  })
  const code = gateway.output.find(file=>file.type==='chunk' && file.isEntry).code
  const bundle = 'const ASSET_DATA='+JSON.stringify({
    pages, ranges, source:source.toString('base64')
  })+';\n'+code
  const destination = join(output, 'server/index.js')
  if (output==='dist') {
    if (!existsSync(manifest) || JSON.parse(readFileSync(manifest)).d1!=='DB')
      throw new Error('Check the database binding before deployment.')
    rmSync('dist',{recursive:true,force:true})
    mkdirSync('dist/.openai',{recursive:true})
    cpSync(manifest, 'dist/'+manifest)
    cpSync('drizzle','dist/.openai/drizzle',{recursive:true})
  }
  mkdirSync(join(output,'server'),{recursive:true})
  writeFileSync(destination,bundle)
  const worker=(await import(pathToFileURL(destination))).default
  for (const path of ['/',...Object.keys(pages),...Object.keys(ranges)]) {
    const get=init=>worker.fetch(new Request('https://example.test'+path,init),{})
    const response=await get()
    const bytes=Buffer.from(await response.arrayBuffer())
    if (response.status!==200 || !bytes.length) throw new Error('Missing '+path)
    if (!Object.hasOwn(ranges,path)) continue
    const expected=path==='/source.zip'?source:readFileSync('public'+path)
    const head=await get({method:'HEAD'})
    const partial=await get({headers:{range:'bytes=1-7'}})
    if (!bytes.equals(expected) || head.status!==200 || head.body ||
        head.headers.get('Content-Type')!==ranges[path].type ||
        +head.headers.get('Content-Length')!==expected.length ||
        partial.status!==206 || !Buffer.from(await partial.arrayBuffer()).equals(expected.subarray(1,8)))
      throw new Error('Invalid asset or byte range at '+path)
  }
  const session = await worker.fetch(new Request('https://example.test/api/session',{
    headers:{'oai-authenticated-user-id':'media-test',range:'bytes=0-1'}
  }),{})
  if (session.status!==200 || session.headers.get('cache-control')!=='no-store')
    throw new Error('Session responses must stay private')
  if (!media.assets['audio/tides.mp3']) {
    const absent=await worker.fetch(new Request('https://example.test/audio/tides.mp3'),{})
    if (absent.status!==404) throw new Error('Unexpected audio in reduced build')
  }
  console.log('Verified Worker, browser files, media and corresponding source in '+destination)
} finally {
  rmSync(scratch,{recursive:true,force:true})
}
