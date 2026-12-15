// SPDX-License-Identifier: AGPL-3.0-only
import './ignore-css.mts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WIDTH, HEIGHT, hexCenter } from '../src/earth/grid.ts'
const { EarthMap }=await import('../src/earth/map.ts')

test('keyboard panning follows the same seam and polar limits as pointer travel',()=>{
  const camera=Object.assign(Object.create(EarthMap.prototype),{
    pos:hexCenter(WIDTH*10),tileSize:100,height:148,
    resetPointer(){},request(){}
  })
  camera.panBy(-1,0)
  assert.equal(camera.centerTile(),WIDTH*11-1)
  camera.panBy(1,0)
  assert.equal(camera.centerTile(),WIDTH*10)
  camera.panBy(Infinity,1)
  assert.equal(camera.centerTile(),WIDTH*10)
  camera.panBy(0,HEIGHT)
  assert.equal(camera.pos.y,HEIGHT-1)
  camera.panBy(0,-HEIGHT)
  assert.equal(camera.pos.y,1)
  camera.keyboardCursor(0)
  assert.equal(camera.keyTile,0)
  camera.keyboardCursor(-1)
  assert.equal(camera.keyTile,null)
  camera.keyboardCursor(WIDTH*HEIGHT-1)
  camera.keyboardCursor(null)
  assert.equal(camera.keyTile,null)
})
