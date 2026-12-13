// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coord, coordinates, hexAt, hexCenter, neighbors, radius, rivers, terrain } from '../src/earth/geography.ts'
import { marineWater } from '../src/earth/habitats.ts'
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

test('tree ranges respect hemisphere, climate and marine shorelines across the full atlas',()=>{
  const counts=new Map<string,number>()
  for(let id=0;id<terrain.length;id++) {
    const trees=treeStands(id,waterways)
    if(!trees.length) continue
    const {lon,lat}=coordinates(id)
    assert.ok(!['coast','ocean','ice','tundra','desert'].includes(terrain[id]))
    assert.ok(lat<67)
    for(const {kind} of trees) {
      counts.set(kind,(counts.get(kind)??0)+1)
      switch(kind) {
        case 'birch': assert.ok(lon>=-11 && lat>=38); break
        case 'maple': assert.ok(lon>=108 || lon>=-99 && lon<=-56); break
        case 'blossom': assert.ok(lon>=108 && lon<=146 && lat>=27 && lat<=45); break
        case 'willow': assert.ok(waterways.has(id) && lat>=22 && lat<53); break
        case 'acacia':
        case 'baobab': assert.ok(lon>=-18 && lon<=48 && lat>=-27 && lat<17); break
        case 'mangrove':
          assert.ok(Math.abs(lat)<25 && neighbors(id).some(marineWater))
          break
        case 'cypress': assert.ok(lon>=-10 && lon<=43 && lat>=29 && lat<=46); break
        case 'jungle': assert.ok(Math.abs(lat)<32); break
        case 'cedar': assert.ok(lat>27 && lat<58 && (lon< -115 || lon> -10)); break
        case 'oak':
        case 'fir':
        case 'pine': assert.ok(lat>=25); break
      }
    }
  }
  for(const name of ['birch','maple','blossom','willow','acacia','baobab','mangrove',
    'cypress','jungle','cedar','oak','fir','pine','broadleaf','amber'])
    assert.ok((counts.get(name)??0)>100,name)
})

test('tropical coasts, lake shores and continental interiors have distinct canopies',()=>{
  const amazon=around(-63,-9)
  assert.ok(amazon.has('broadleaf') && amazon.has('jungle'))
  assert.ok(!amazon.has('baobab') && !amazon.has('acacia') && !amazon.has('mangrove'))
  const victoria=around(32,-2)
  assert.ok(victoria.has('acacia') && !victoria.has('mangrove'))
  assert.ok(around(12,42).has('cypress'))
  assert.ok(around(-124,54).has('cedar'))
  assert.ok(around(-84,45).has('maple'))
  assert.ok(!around(-84,45).has('blossom'))
  assert.ok(!around(149,-31).has('fir'))
  assert.ok(!around(88,33).size)
})
