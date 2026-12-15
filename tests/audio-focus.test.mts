// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MapListener, type Mix } from '../src/earth/ambience.ts'
import { coord, hexCenter, neighbors, origin, terrain } from '../src/earth/geography.ts'
import { marineWater } from '../src/earth/habitats.ts'
import type { View } from '../src/earth/types.ts'

function scene(visible:number[]):View {
  return {visible,explored:visible,self:{era:0},cities:[]} as unknown as View
}
function camera(listener:MapListener,tile:number,size=178) {
  const {x,y}=hexCenter(tile)
  listener.setCamera(x,y,size)
}
function inland(mix:Mix|undefined) {
  assert.ok(mix)
  assert.equal(mix.surf+mix.gulls+mix.whale+mix.port,0)
}

test('mouse leaves the Mediterranean for the Nile, Sahara, Congo, Lake Victoria and fog without moving the camera',()=>{
  const sea=coord(30,34),nile=origin('egypt'),sahara=coord(28,26),congo=coord(20,0),lake=coord(33,-1)
  const view=scene([sea,nile,sahara,congo,lake])
  const ear=new MapListener()
  ear.setLocation(view,sea)
  camera(ear,sea)
  assert.ok(ear.mix()!.surf>0)
  ear.setPointer(nile)
  inland(ear.mix())
  assert.ok(ear.mix()!.river>0)
  ear.setPointer(sahara)
  inland(ear.mix())
  assert.ok(ear.mix()!.sand>0)
  assert.equal(ear.mix()!.birds+ear.mix()!.river,0)
  ear.setPointer(congo)
  inland(ear.mix())
  assert.ok(ear.mix()!.leaves>0)
  ear.setPointer(lake)
  assert.equal(terrain[lake],'ocean')
  assert.equal(marineWater(lake),false)
  inland(ear.mix())
  assert.ok(ear.mix()!.river>0)
  ear.setPointer(neighbors(sea)[0])
  assert.equal(ear.mix(),undefined)
  ear.setPointer()
  assert.ok(ear.mix()!.surf>0)
  ear.pin(true)
  ear.setPointer(sahara)
  assert.ok(ear.mix()!.surf>0)
  ear.pin(false)
  inland(ear.mix())
  ear.setLocation()
  ear.setLocation(view,sea)
  assert.ok(ear.mix()!.surf>0)
})

test('camera cannot borrow marine recordings across a coastal edge or leak a nearby sound through fog',()=>{
  const land=terrain.findIndex((kind,i)=>kind==='grass' && neighbors(i).some(marineWater))
  const water=neighbors(land).find(marineWater)!
  const ear=new MapListener()
  ear.setLocation(scene([land,water]),land)
  for(const size of [28,98,245,343]){
    camera(ear,land,size)
    inland(ear.mix())
    camera(ear,water,size)
    assert.ok(ear.mix()!.surf>0)
  }
  const close=ear.mix()!.surf
  camera(ear,water,28)
  assert.ok(ear.mix()!.surf<close/2)
  ear.setLocation({...scene([water]),explored:[land,water]},water)
  camera(ear,land,28)
  assert.equal(ear.mix(),undefined)
  assert.deepEqual(ear.bearings,{})
})
