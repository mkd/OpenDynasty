// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {kinds} from '../src/earth/roster.ts'
import {artPath,portrait,cityIndex,cityTier,resourceIndex} from '../src/earth/atlas.ts'
import {civs} from '../src/earth/content.ts'
import {resources} from '../src/earth/resources.ts'
import {deposit} from '../src/earth/hexpaint.ts'
import {resourceArt} from '../src/earth/resourceart.ts'

test('the browser can address all transparent sheets under a subpath',()=>{
  for(const name of ['nature','cities','units','resources','fauna','trees','company','stable','machines','fleet','frontier','expedition'] as const) {
    const url=new URL(artPath(name),'https://example.org/opendynasty/')
    assert.equal(url.pathname,'/opendynasty/art/'+name+'.webp')
    const data=readFileSync(new URL('../public/'+artPath(name),import.meta.url))
    assert.equal(data.toString('ascii',8,16),'WEBPVP8X')
    assert.ok(data[20]&0x10,'alpha channel')
    const width=data.readUIntLE(24,3)+1,height=data.readUIntLE(27,3)+1
    assert.deepEqual([width,height],name==='expedition'?[1536,1024]:name==='cities'?[1619,971]:name==='fauna'?[1448,1086]:[1254,1254])
  }
})

test('resources and regional city styles use distinct valid artwork',()=>{
  const keys=Object.keys(resources)
  assert.deepEqual(keys.map(resourceIndex).sort(),[0,1,2,3,4,5,6,7,8])
  assert.equal(new Set(keys.map(k=>resourceArt(k as keyof typeof resources))).size,9)
  assert.deepEqual([...new Set(Object.values(civs).map(c=>cityIndex(c.style)))].sort(),[0,1,2,3,4])
  assert.equal(cityTier({population:1,buildings:[]}),0)
  assert.equal(cityTier({population:4,buildings:[]}),1)
  assert.equal(cityTier({population:1,buildings:['walls']}),2)
})

test('resource painting never prints labels, even while the artwork is loading',()=>{
  const text:string[]=[]
  const capture=(s:string)=>text.push(s)
  const brush={
    save(){},restore(){},translate(){},transform(){},fillRect(){},
    createRadialGradient(){return {addColorStop(){}}},
    fillText:capture,strokeText:capture
  } as unknown as CanvasRenderingContext2D
  for(const id of Object.keys(resources) as Array<keyof typeof resources>)
    for(const size of [32,145,250]) for(const busy of [false,true]) deposit(brush,0,0,size,id,busy)
  assert.deepEqual(text,[])
})

test('every recruit has a distinct portrait with a valid viewport',()=>{
  const portraits=kinds.map(portrait)
  assert.equal(new Set(portraits).size,kinds.length)
  for(const image of portraits) {
    assert.match(image,/viewBox="\d+ \d+ [1-9]\d* [1-9]\d*"/)
    assert.doesNotMatch(image,/undefined|NaN/)
  }
})
