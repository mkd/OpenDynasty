// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Camera } from '../src/camera.ts'
import {
  bounds,
  corners,
  features,
  H,
  pick,
  type Point,
  sites,
  STEP,
  tileAt,
  tiles,
  W,
} from '../src/world.ts'

function near(actual: Point, expected: Point) {
  assert.ok(
    Math.hypot(actual.x - expected.x, actual.y - expected.y) < 1e-8,
    `(${actual.x}, ${actual.y}) should be near (${expected.x}, ${expected.y})`,
  )
}

test('the 16 × 12 valley has complete, unique, pointy-topped tiles', () => {
  assert.equal(tiles.length, 192)
  assert.equal(corners.length, 6)
  assert.deepEqual(bounds, { width: 16.5 * W, height: 11 * STEP + H })
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 16; col++) {
      const t = tileAt(col, row)
      assert.equal(t.row, row)
      assert.equal(t.col, col)
      assert.ok(features[t.kind])
      assert.equal(t.x, (col + (row % 2 ? 1 : .5)) * W)
      assert.equal(t.y, row * .75 * H + H / 2)
      assert.equal(pick(t), t)
      for (const [dx, dy] of corners) {
        assert.equal(pick({ x: t.x + .999 * dx, y: t.y + .999 * dy }), t)
      }
    }
  }
})

test('out-of-range indices do not wrap and the hex silhouette excludes empty corners', () => {
  for (const [col, row] of [[16, 0], [-1, 1], [1, -1], [1, 12]]) {
    assert.throws(() => tileAt(col, row), RangeError)
  }
  for (const x of [0, bounds.width]) {
    for (const y of [0, bounds.height]) assert.equal(pick({ x, y }), undefined)
  }
  const center = tileAt(4, 4)
  // Just across a sloping edge belongs to the lower odd row.
  assert.equal(pick({ x: center.x + W * .35, y: center.y + H * .34 }), tileAt(4, 5))
  assert.equal(pick({ x: center.x - W * .35, y: center.y + H * .34 }), tileAt(3, 5))
})

test('the founding sites and bridge are on their intended terrain', () => {
  for (
    const [name, col, row, kind] of [
      ['Reedhaven', 5, 7, 'grass'],
      ['Highgate', 11, 3, 'hill'],
      ['Alder', 12, 7, 'grass'],
    ] as const
  ) {
    const tile = tileAt(col, row)
    assert.equal(tile.kind, kind)
    assert.equal(sites.find((s) => s.name === name)?.tile, tile)
  }
  assert.equal(tileAt(5, 5).kind, 'river')
  assert.equal(tileAt(3, 7).kind, 'river')
  assert.equal(tileAt(5, 9).kind, 'sea')
})

test('all river tiles connect by a shared edge from the headwaters to the sea', () => {
  const river = tiles.filter((t) => t.kind === 'river')
  const sources = river.filter((t) => t.row === 0)
  assert.equal(sources.length, 1)
  const visited = new Set(sources)
  let reachesSea = false
  for (const t of visited) {
    for (const n of tiles) {
      const dx = Math.abs(t.x - n.x), dy = Math.abs(t.y - n.y)
      if (!((dx === W && dy === 0) || (dx === W / 2 && dy === STEP))) continue
      if (n.kind === 'river') visited.add(n)
      if (n.kind === 'sea') reachesSea = true
    }
  }
  assert.equal(visited.size, river.length)
  assert.ok(reachesSea)
})

test('tile selection survives camera transforms across aspect ratios and zoom levels', () => {
  const c = new Camera()
  for (const [width, height] of [[1366, 768], [1920, 1080], [390, 844]]) {
    c.width = width
    c.height = height
    c.home()
    assert.ok(bounds.width * c.scale <= width + 1e-8)
    assert.ok(bounds.height * c.scale <= height + 1e-8)
    for (const zoom of [1, 2.25, 4]) {
      c.zoomAt(zoom)
      for (const t of tiles) {
        const location = c.world(c.screen(t))
        near(location, t)
        assert.equal(pick(location), t)
      }
    }
  }
})

test('zoom fixes the pointer, panning uses screen pixels, and home restores fit', () => {
  const c = new Camera()
  c.width = 1366
  c.height = 768
  const p = { x: 930, y: 521 }
  const target = c.world(p)
  c.zoomAt(100, p)
  assert.equal(c.zoom, 4)
  near(c.world(p), target)
  c.pan(82, -41)
  near(c.screen(target), { x: p.x + 82, y: p.y - 41 })
  c.focus({ x: -5, y: bounds.height + 5 })
  near(c, { x: 0, y: bounds.height })
  c.zoomAt(0)
  assert.equal(c.zoom, 1)
  c.home()
  near(c, { x: bounds.width / 2, y: bounds.height / 2 })
  near(c.screen(c), { x: c.width / 2, y: c.height / 2 })
})
