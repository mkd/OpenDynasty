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

test('close zoom holds the pointer anchor and stops at 343 pixels per hex',()=>{
  const tile=WIDTH*10+12
  const camera=Object.assign(Object.create(EarthMap.prototype),{
    pos:hexCenter(tile),tileSize:145,width:940,height:600,labels:[],
    resetPointer(){},request(){}
  })
  const anchor=camera.screen(tile+1)
  camera.changeZoom(10,anchor)
  assert.equal(camera.tileSize,343)
  assert.equal(camera.tileAt(anchor),tile+1)
  assert.ok(Math.abs(camera.screen(tile+1).x-anchor.x)<1e-8)
  camera.zoom(1.2)
  assert.equal(camera.tileSize,343)
  camera.zoom(.8)
  assert.ok(Math.abs(camera.tileSize-274.4)<1e-8)
  camera.zoom(.001)
  assert.ok(camera.tileSize<45)
})
