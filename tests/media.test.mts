// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {mediaManifest,mediaDefine,verifyMedia} from '../deploy/media.mjs'
import {mediaResponse} from '../server/media.mjs'

test('the shared manifest describes deployed media and omits the optional pack when disabled',()=>{
  const manifest=mediaManifest()
  const hashes=JSON.parse(mediaDefine(manifest).__OD_MEDIA__)
  assert.equal(manifest.schema,1)
  assert.equal(manifest.version,JSON.parse(readFileSync('package.json','utf8')).version)
  assert.equal(manifest.assets['art/units.webp'].priority,'base')
  assert.equal(manifest.assets['art/expedition.webp'].priority,'optional')
  for (const [path,entry] of Object.entries(manifest.assets)) {
    const data=readFileSync(entry.source)
    assert.equal(data.length,entry.bytes,path)
    assert.equal(hashes[path],createHash('sha256').update(data).digest('hex'))
    assert.ok(entry.creator && entry.license && entry.credits)
    if (path.endsWith('.mp3')) {
      assert.equal(entry.type,'audio/mpeg')
      assert.ok(entry.samples && readFileSync(entry.recipe).length)
    }
  }
  const compact=mediaManifest({worker:true,audio:false})
  assert.ok(!Object.keys(compact.assets).some(path=>path.startsWith('audio/')))
  assert.ok(compact.assets['concepts/living-antiquity.png'])
})

test('media responses support single ranges, suffixes, revalidation and cache-safe versions',()=>{
  const file={bytes:10,type:'audio/mpeg',sha256:'abc'}
  const get=(range?:string,opts={})=>mediaResponse(file,{method:'GET',range,...opts})
  assert.equal(get().headers['Cache-Control'],'public, no-cache')
  assert.equal(get(undefined,{version:'old'}).headers['Cache-Control'],'public, no-cache')
  assert.match(get(undefined,{version:'abc'}).headers['Cache-Control'],/immutable/)
  assert.equal(get(undefined,{ifNoneMatch:'"abc"'}).status,304)
  assert.equal(get('bytes=2-',{ifRange:'"old"'}).status,200)
  assert.equal(get('bytes=2-',{method:'HEAD'}).headers['Content-Length'],'10')
  for (const [range,want] of [['1-4','1-4'],['8-99','8-9'],['7-','7-9'],['-4','6-9'],['-80','0-9']]) {
    const response=get('bytes='+range)
    assert.equal(response.status,206)
    assert.equal(response.headers['Content-Range'],'bytes '+want+'/10')
    assert.equal(response.headers['Content-Length'],String(response.end-response.start))
  }
  for (const range of ['10-','2-1','-0']) {
    const response=get('bytes='+range)
    assert.equal(response.status,416)
    assert.equal(response.headers['Content-Range'],'bytes */10')
  }
})

test('omitting a late-game atlas stops both release builds before distribution',()=>{
  const {assets}=mediaManifest({worker:true,audio:false})
  delete assets['art/expedition.webp']
  assert.throws(()=>verifyMedia(assets,false),/art\/expedition\.webp/)
  assert.throws(()=>verifyMedia(assets),/audio\/keys\.mp3/)
})

test('all 24 city views and the landing are optional downloads on both hosts but required in a build',()=>{
  for(const worker of [true,false]){
    const {assets}=mediaManifest({worker})
    const frames=Object.keys(assets).filter(id=>id.startsWith('panoramas/'))
    assert.equal(frames.length,25)
    assert.equal(new Set(frames.map(key=>assets[key].sha256)).size,25)
    for(const key of frames) {
      assert.equal(assets[key].priority,'optional')
      const data=readFileSync(assets[key].source)
      assert.equal(data.toString('ascii',8,16),'WEBPVP8 ')
      const width=data.readUInt16LE(26)&16383,height=data.readUInt16LE(28)&16383
      assert.ok(width>=1600&&height>=720,key+' '+width+'x'+height)
    }
    delete assets['panoramas/ridge-6.webp']
    assert.throws(()=>verifyMedia(assets),/ridge-6/)
  }
})
