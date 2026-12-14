// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { locationMix } from '../src/earth/ambience.ts'
import { fieldRecording, type Recording } from '../src/earth/fieldrecordings.ts'
import { coordinates, distance, neighbors, rivers, terrain } from '../src/earth/geography.ts'
import type { View } from '../src/earth/types.ts'

function site(tile:number,era=0,buildings?:string[]):View {
  const known=[tile,...neighbors(tile)]
  return {self:{era},visible:known,explored:known,
    cities:buildings ? [{tile,buildings,population:7}] : []} as unknown as View
}

test('the shore, forest, river and ice each have distinct sound, without revealing fog',()=>{
  const sea=terrain.indexOf('ocean'),forest=terrain.indexOf('forest'),ice=terrain.indexOf('ice')
  const ocean=locationMix(site(sea),sea)!
  assert.ok(ocean.surf>0 && ocean.gulls>0 && !ocean.birds && !ocean.leaves)
  const woods=locationMix(site(forest),forest)!
  assert.ok(woods.birds>0 && woods.leaves>0)
  const frozen=locationMix(site(ice),ice)!
  assert.ok(!frozen.birds && !frozen.leaves && !frozen.crickets)
  const warm=terrain.findIndex((kind,i)=>kind==='grass' && Math.abs(coordinates(i).lat)<40)
  assert.ok(locationMix(site(warm),warm)!.crickets>0)
  const stream=rivers[0]
  assert.ok(locationMix(site(stream),stream)!.river>0)
  assert.equal(locationMix(site(forest),sea),undefined)
  const unseen=site(forest,5,['market','factory'])
  unseen.visible=[]
  assert.deepEqual(locationMix(unseen,forest),locationMix(site(forest,5),forest))
})

test('market life gives way to industry and later traffic, limited to nearby cities',()=>{
  const tile=terrain.indexOf('grass'),near=neighbors(tile)[0]
  const ancient=locationMix(site(tile,1,[]),tile)!
  const market=locationMix(site(tile,2,['market']),tile)!
  assert.ok(ancient.cart>0 && market.market>ancient.market)
  assert.ok(ancient.hearth>0 && market.workshop>0)
  assert.equal(market.traffic+market.aircraft+market.works,0)
  const factory=locationMix(site(tile,3,['factory']),tile)!
  assert.ok(factory.works>0 && factory.cart===0 && factory.aircraft===0)
  assert.equal(factory.hearth+factory.workshop,0)
  const modern=site(tile,4,['market','factory'])
  const here=locationMix(modern,tile)!,next=locationMix(modern,near)!
  assert.ok(here.aircraft>next.aircraft && next.aircraft>0)
  assert.ok(here.traffic>factory.traffic)
  const far=tile+7
  assert.ok(distance(tile,far)>2)
  modern.explored.push(far)
  assert.equal(locationMix(modern,far)!.aircraft,0)
})

test('environment and battle recordings have finite levels, silent endpoints and repeatable variants',()=>{
  const names:Recording[]=['wind','surf','river','birds','gulls','cart','market','works',
    'leaves','crickets','hearth','workshop',
    'traffic','aircraft','alarm','clash','impact']
  for(const name of names) {
    const data=fieldRecording(name)
    let sum=0,peak=0
    for(const x of data) {
      sum+=x*x
      peak=Math.max(peak,Math.abs(x))
    }
    assert.ok(sum/data.length>.002 && sum/data.length<.05 && peak<.95,name)
    assert.ok(!data[0] && !data.at(-1),name)
  }
  assert.deepEqual(fieldRecording('birds',2),fieldRecording('birds',2))
  assert.notDeepEqual(fieldRecording('birds',2),fieldRecording('birds',3))
})
