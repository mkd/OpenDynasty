// SPDX-License-Identifier: AGPL-3.0-only
// One inventory for Vite's static distribution and the standalone Worker.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { mediaTypes } from '../server/media.mjs'

const samples = {
  'keys.mp3': 'Sam Gossner and Simon Dalzell (VSCO 2 Community Edition)',
  'tides.mp3': 'Sam Gossner and Simon Dalzell (VSCO 2 Community Edition)',
  'forest.mp3': 'TinyWorlds',
  'shore.mp3': 'jasinski via qubodup',
  'foley.mp3': 'Ali_6868, StephenSaldanha, D4XX, MrFizzywig via congusbongus, and rubberduck',
}
const base = new Set(['living-antiquity.png','fauna.webp','trees.webp','nature.webp','cities.webp','units.webp','resources.webp'])

// Runtime fallback on a slow client is intentional. Accidentally shipping an
// incomplete library is not. Both hosts check this list before bundling.
const panoramas=['mars',...['age','coast','ridge'].flatMap(site=>Array.from({length:8},(_,i)=>site+'-'+i))]
const requiredArt=['cities','company','expedition','fauna','fleet','frontier',
  'machines','nature','resources','stable','trees','units']
export function verifyMedia(assets,audio=true) {
  const paths=[...panoramas.map(id=>'panoramas/'+id+'.webp'),...requiredArt.map(id=>'art/'+id+'.webp'),'concepts/living-antiquity.png',
    ...(audio?Object.keys(samples).map(file=>'audio/'+file):[])]
  const missing=paths.filter(path=>!assets[path]?.bytes)
  if(missing.length)throw new Error('Missing or empty release media: '+missing.join(', '))
}

export function mediaManifest({root = '.', worker = false, audio = true} = {}) {
  const {version} = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const assets = {}
  for (const dir of ['art','concepts','audio','panoramas']) {
    const folder = join(root, 'public', dir)
    if (dir === 'audio' && (!audio || !existsSync(folder))) continue
    for (const file of readdirSync(folder, {withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
      const name = file.name
      if (!file.isFile() || !/^[a-z0-9-]+\.(webp|png|mp3)$/.test(name)) continue
      if (worker && dir === 'concepts' && name !== 'living-antiquity.png') continue
      if (dir === 'audio') {
        if (!Object.hasOwn(samples,name)) throw new Error('Missing audio credits for '+name)
        if (!existsSync(join(root,'docs/audio-sources.py'))) throw new Error('Missing audio source generator')
      }
      const data = readFileSync(join(folder,name))
      const path = dir+'/'+name
      assets[path] = {
        type:mediaTypes[extname(name)], bytes:data.length, sha256:createHash('sha256').update(data).digest('hex'),
        priority:base.has(name)?'base':'optional', creator:'OpenDynasty contributors', license:'CC-BY-SA-4.0',
        source:'public/'+path, credits:dir==='audio'?'docs/audio.md#sample-sources':'docs/art.md',
        ...(dir==='audio'?{samples:samples[name], recipe:'docs/audio-sources.py'}:{}),
      }
    }
  }
  verifyMedia(assets,audio)
  return {schema:1, version, assets}
}

export function mediaDefine(manifest) {
  const hashes = Object.entries(manifest.assets).map(([path,entry])=>[path,entry.sha256])
  return {__OD_MEDIA__:JSON.stringify(Object.fromEntries(hashes))}
}
