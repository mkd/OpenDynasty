// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coord, hexAt, hexCenter, neighbors, radius, rivers, terrain } from '../src/earth/geography.ts'
import { treeStands } from '../src/earth/woodland.ts'

const waterways=new Set(rivers)

function around(lon:number,lat:number) {
  const trees=radius(coord(lon,lat),4).flatMap(id=>treeStands(id,waterways))
  return new Set(trees.map(t=>t.kind))
}

test('regional woods pair local trees with familiar species',()=>{
  const japan=around(135.76,35.01)
  assert.ok(japan.has('blossom') && japan.has('cedar') && japan.has('oak'))
  assert.ok(!japan.has('baobab') && !japan.has('mangrove'))
  const highlands=around(41,14)
  assert.ok(highlands.has('acacia') && highlands.has('baobab'))
  const boreal=around(15,63)
  assert.ok(boreal.has('fir') && boreal.has('pine') && boreal.has('birch'))
  assert.ok(!boreal.has('blossom') && !boreal.has('acacia'))
  assert.ok(around(-70,44).has('maple'))
})

test('willows grow on floodplains and mangroves follow tropical shores',()=>{
  assert.ok(around(31,30).has('willow'))
  assert.ok(around(105,9).has('mangrove'))
  for(const id of radius(coord(105,9),9).concat(radius(coord(31,30),9))) {
    for(const tree of treeStands(id,waterways)) {
      if(tree.kind==='willow') assert.ok(waterways.has(id))
      if(tree.kind==='mangrove') assert.ok(neighbors(id).some(n=>terrain[n]==='coast'))
    }
  }
})

test('tree stands repeat across renders and leave space for wildlife on both row parities',()=>{
  let canopies=0
  for(let id=0;id<terrain.length;id+=157) {
    const trees=treeStands(id,waterways)
    if(['ice','desert','tundra','coast','ocean'].includes(terrain[id])) assert.equal(trees.length,0)
    assert.deepEqual(trees,treeStands(id,waterways))
    const center=hexCenter(id)
    for(const tree of trees) {
      canopies++
      assert.equal(hexAt(center.x+tree.x,center.y+tree.y),id)
      // Check the whole projected height, from roots to crown.
      for(let i=0;i<=10;i++) assert.ok(Math.hypot(tree.x,tree.y-.035*tree.scale*i)>.26)
    }
  }
  assert.ok(canopies>500)
})
