// SPDX-License-Identifier: AGPL-3.0-only
// Build a standalone Worker from the same browser and simulation sources.
// Only deploy this adapter behind a trusted identity gateway. See docs/hosting.md.
import { build } from 'vite'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const output = process.argv[2] ?? 'dist-worker'
if (!['dist', 'dist-worker'].includes(output)) throw new Error('Choose dist or dist-worker.')
const manifest = '.openai/hosting.json'
const images = ['public/concepts/living-antiquity.png',
  ...['units','cities','nature','resources','fauna','trees','company','stable','fleet','machines','frontier','expedition'].map(name=>'public/art/'+name+'.webp')]
const sourceFiles = [
  'index.html', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts',
  '.gitattributes', 'LICENSE.md', 'LICENSES/README.md', 'LICENSES/AGPL-3.0-only.txt', 'LICENSES/CC-BY-SA-4.0.txt',
  'README.md', 'server/edge.mjs', 'tests/licenses.test.mts',
  'deploy/gateway.mjs', 'deploy/worker.mjs', 'drizzle/0000_worlds.sql',
  'tests/edge.test.mts', 'tests/earth.test.mts', 'tests/geography.test.mts',
  ...readdirSync('src/earth').filter(f=>/^[a-z]+\.(ts|css)$/.test(f)).map(f=>'src/earth/'+f),
  ...readdirSync('docs').filter(f=>/^[a-z]+\.md$/.test(f)).map(f=>'docs/'+f)
]
const scratch = mkdtempSync(join(tmpdir(), 'earth-build-'))
try {
  // Store each image once. Serve its range from the matching source archive.
  const zip = join(scratch, 'source.zip')
  execFileSync('zip', ['-Xq', zip, ...sourceFiles])
  execFileSync('zip', ['-Xq0', zip, ...images])
  const source = readFileSync(zip)
  const ranges = Object.fromEntries(images.map(file => {
    const image = readFileSync(file)
    const start = source.indexOf(image)
    if (start < 0) throw new Error('Artwork missing from source archive')
    return [file.slice('public'.length), [start,start+image.length]]
  }))
  const browser = await build({configFile:false, publicDir:false, logLevel:'warn', build:{write:false}})
  const pages = {}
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
  for(const path of ['/',...Object.keys(pages),'/source.zip',...Object.keys(ranges)]) {
    const response=await worker.fetch(new Request('https://example.test'+path),{})
    if(response.status!==200) throw new Error('Missing '+path)
    const bytes=Buffer.from(await response.arrayBuffer())
    if(!bytes.length || (path=== '/source.zip' && !bytes.equals(source)) || (Object.hasOwn(ranges,path) && !bytes.equals(readFileSync('public'+path))))
      throw new Error('Invalid asset at '+path)
  }
  console.log('Verified Worker, browser files, artwork and corresponding source in '+destination)
} finally {
  rmSync(scratch,{recursive:true,force:true})
}
