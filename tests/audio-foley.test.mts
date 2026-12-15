// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { landmarks, accents } from '../src/earth/foley.ts'
import { fieldRecording, fieldRate } from '../src/earth/fieldrecordings.ts'
import { movementSound } from '../src/earth/movementfx.ts'
import { MapListener, locationMix } from '../src/earth/ambience.ts'
import { kinds } from '../src/earth/roster.ts'
import { terrain, WIDTH, hexCenter, rivers, neighbors } from '../src/earth/geography.ts'
import type { View } from '../src/earth/types.ts'

test('all terrain, transport and ignition layers have unique bounded waveforms',t=>{
  const lengths={...landmarks,...accents},seen=new Set<string>()
  let bytes=0
  for(const name of Object.keys(lengths) as (keyof typeof lengths)[]) {
    const pcm=fieldRecording(name)
    assert.equal(pcm.length,Math.floor(lengths[name]*fieldRate))
    assert.ok(!pcm[0] && !pcm.at(-1))
    let max=0,power=0
    for(const n of pcm) {
      max=Math.max(max,Math.abs(n))
      power+=n*n
    }
    assert.ok(max<.95 && power/pcm.length>.002 && power/pcm.length<.05,name)
    const digest=createHash('sha256').update(pcm).digest('hex')
    assert.ok(!seen.has(digest),name)
    seen.add(digest)
    bytes+=pcm.byteLength
  }
  assert.equal(seen.size,44)
  assert.ok(bytes<7*1024*1024)
  t.diagnostic('44 new mono clips fill '+(bytes/1048576).toFixed(2)+' MiB once all have played.')
})

test('the 23 new movement layers all have an actual formation and share the wake for embarking',()=>{
  const land=terrain.indexOf('grass'),sea=terrain.indexOf('ocean')
  const heard=new Set(kinds.map(kind=>movementSound({tile:land-1,kind},land).accent))
  assert.deepEqual(heard,new Set(Object.keys(accents).filter(k=>k!=='ignition')))
  assert.equal(movementSound({tile:land,kind:'warrior'},sea).accent,'canvas')
})

function view(tile:number,era=0) {
  return {self:{era,techs:['printing']},me:0,explored:[tile,...neighbors(tile)],
    visible:[tile,...neighbors(tile)],cities:[],improvements:{}} as unknown as View
}

test('terrain, river, improvements, buildings and launch preparation activate their own detail',()=>{
  const heard=new Set<string>()
  const capture=(v:View,tile:number)=>{
    const mix=locationMix(v,tile)!
    for(const [id,value] of Object.entries(mix)) if(value>0 && Object.hasOwn(landmarks,id)) heard.add(id)
  }
  for(const id of new Set(terrain)) {
    const tile=terrain.indexOf(id)
    capture(view(tile),tile)
  }
  for(const type of ['farm','mine','road'] as const) {
    const tile=rivers[0],v=view(tile)
    v.improvements[tile]=type
    capture(v,tile)
    v.visible=[]
    const mix=locationMix(v,tile)!
    assert.equal(mix.bridge+mix.hens+mix.picks,0)
  }
  const port=terrain.findIndex((kind,i)=>kind==='grass' && neighbors(i).some(n=>terrain[n]==='coast'))
  for(const era of [2,3,5]) {
    const v=view(port,era)
    v.cities=[{owner:0,tile:port,population:5,building:'colony',
      buildings:['shrine','factory','institute','library']} as View['cities'][number]]
    capture(v,port)
    v.cities[0].owner=1
    assert.equal(locationMix(v,port)!.relay,0)
    v.visible=[]
    const mix=locationMix(v,port)!
    assert.equal(mix.temple+mix.press+mix.port+mix.lab+mix.rail,0)
  }
  assert.deepEqual(heard,new Set(Object.keys(landmarks)))
})

test('pan follows the camera across the date line and no hidden source is localized',()=>{
  const east=100*WIDTH,west=east+WIDTH-1
  const scene=view(east)
  scene.cities=[{owner:0,population:7,buildings:['market'],tile:west} as View['cities'][number]]
  scene.visible=scene.explored=[west,east]
  const listener=new MapListener()
  listener.setLocation(scene,east)
  listener.setCamera(0,hexCenter(east).y,180)
  listener.mix()
  // Both mock sites sit on water. The surf is balanced, the town is west.
  assert.ok(listener.bearings.market!<0 && Math.abs(listener.bearings.surf!)<.001)
  assert.ok(listener.perspective(west).pan<0 && listener.perspective(east).pan>0)
  listener.pin(true)
  listener.mix()
  assert.ok(!listener.bearings.surf && !listener.bearings.market)
  listener.setLocation({...scene,visible:[west]},west)
  assert.equal(listener.mix(),undefined)
  assert.deepEqual(listener.bearings,{})
  assert.deepEqual(listener.perspective(east),{pan:0,gain:1})
})
