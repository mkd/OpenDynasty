// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WIDTH, HEIGHT, coord, distance, land, neighbors, nearestLand, rivers, terrain } from '../src/earth/geography.ts'
import { civs } from '../src/earth/content.ts'

test('Earth uses two-degree north-up cells, east-west wrapping and bounded poles', () => {
  assert.equal(terrain.length, WIDTH * HEIGHT)
  assert.equal(terrain.length, 16200)
  assert.equal(coord(-180, 90), 0)
  assert.equal(coord(180, 90), 0)
  assert.equal(coord(179, -90), terrain.length - 1)
  assert.equal(coord(0, 0), 45 * WIDTH + 90)
  assert.equal(coord(-181, 47), coord(179, 47))
  assert.equal(distance(coord(179, 7), coord(-179, 7)), 1)
  assert.equal(distance(coord(1, 89), coord(1, -89)), HEIGHT - 1)
  assert.equal(land(-1), false)
  assert.throws(() => nearestLand(terrain.length), RangeError)
  for (let i=0; i<terrain.length; i++) {
    const n = neighbors(i)
    assert.equal(new Set(n).size, i < WIDTH || i >= terrain.length-WIDTH ? 5 : 8)
    for (const j of n) {
      assert.equal(distance(i,j), 1)
      assert.ok(j>=0 && j<terrain.length)
    }
  }
})

test('fixed Earth geography includes continent interiors, major islands and oceans', () => {
  for (const [lon,lat] of [[-95,39],[-50,-15],[30,30],[2,49],[110,32],[139,-32],
    [-1,51],[139,36],[49,-19],[173,-42],[110,-7],[-19,65],[-157,21]]) {
    assert.ok(land(coord(lon,lat)), 'expected land at '+lon+', '+lat)
  }
  for (const [lon,lat] of [[-150,-25],[-30,20],[85,-17]]) assert.equal(terrain[coord(lon,lat)], 'ocean')
  assert.equal(terrain[coord(0,-83)], 'ice')
  assert.equal(terrain[coord(40,24)], 'desert')
  assert.equal(terrain[coord(-5,35)], 'coast')
  assert.equal(new Set(rivers).size, rivers.length)
  assert.ok(rivers.every(land))
  for (const [lon,lat] of [[31,29],[-60,-3],[110,32]]) assert.ok(rivers.includes(coord(lon,lat)))
})

function walkingRange(lon:number,lat:number) {
  const reachable=new Set([coord(lon,lat)])
  for (const i of reachable) {
    for (const next of neighbors(i)) if (land(next)) reachable.add(next)
  }
  return reachable
}

test('continental links remain traversable without accidental island land bridges', () => {
  const oldWorld=walkingRange(2,49), americas=walkingRange(-95,39)
  for (const [lon,lat] of [[31,29],[110,32],[77,28]]) assert.ok(oldWorld.has(coord(lon,lat)))
  for (const [lon,lat] of [[-1,51],[139,36],[139,-32],[-95,39]]) assert.ok(!oldWorld.has(coord(lon,lat)))
  assert.ok(americas.has(coord(-50,-15)))
})

test('civilizations start on distinct land within one cell of their assigned origins', () => {
  const starts = new Set<number>()
  for (const {lon,lat,name} of Object.values(civs)) {
    const at = coord(lon, lat), placement = nearestLand(at)
    assert.ok(land(placement) && distance(placement,at)<=1, name)
    assert.ok(neighbors(placement).some(land), name)
    assert.ok(!starts.has(placement), name)
    starts.add(placement)
  }
})
