// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { travelPath, travelPose, impacts } from '../src/earth/mapfx.ts'
import { WIDTH, hexCenter } from '../src/earth/grid.ts'

test('movement follows real bends and the shortest crossing of the date line',()=>{
  const trail=[WIDTH*2+4,WIDTH+4,WIDTH*2+5]
  assert.deepEqual(travelPath(trail[0],trail[2],trail),trail)
  const mid=travelPose(trail,.5)
  assert.equal(mid.tile,trail[1])
  assert.equal(mid.x,hexCenter(trail[1]).x-hexCenter(trail[2]).x)
  assert.equal(mid.y,-1)
  assert.equal(travelPose([WIDTH-1,0],.5).x,-.5)
  assert.equal(travelPose([0,WIDTH-1],.5).x,.5)
  assert.equal(travelPath(4,8),undefined)
  assert.equal(travelPath(4,8,[4,6,8]),undefined)
  assert.deepEqual(travelPath(4,5,[8,5]),[4,5])
})

test('prioritize visible losses and suppress repeated or hidden impact rings',()=>{
  const reports=impacts(['battle','loss','defend','capture','recruit','loss'].map((kind,i)=>({
    turn:3,text:'event',kind,tile:[3,3,4,5,6,7][i]
  })) as Parameters<typeof impacts>[0],new Set([3,4,5,6]),456)
  assert.deepEqual(reports.map(e=>e.tile),[3,4,5])
  assert.deepEqual(reports.map(e=>e.label),['Loss','Attacked','City taken'])
})
