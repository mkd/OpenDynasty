// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WIDTH, HEIGHT, directStep, distance, hexAt, hexCenter, hexNeighbor,
  nearestTile, neighbors, radius } from '../src/earth/geography.ts'

const cells=WIDTH*HEIGHT

test('odd rows shift east and every Earth tile is selectable across the date line',()=>{
  assert.deepEqual(hexCenter(0),{x:.5,y:.5})
  assert.deepEqual(hexCenter(WIDTH),{x:1,y:1.5})
  for(let i=0;i<cells;i++) {
    const {x,y}=hexCenter(i)
    assert.equal(hexAt(x,y),i)
    assert.equal(hexAt(x-WIDTH,y),i)
    assert.equal(hexAt(x+WIDTH,y),i)
  }
  assert.equal(hexAt(.5,-10),0)
  assert.equal(hexAt(0,HEIGHT+10),cells-1)
  assert.equal(hexNeighbor(0,0),-1)
  assert.equal(hexNeighbor(cells-1,3),-1)
})

test('picking either side of all six sloping or vertical edges agrees with movement',()=>{
  const vertices=[[0,-2/3],[.5,-1/3],[.5,1/3],[0,2/3],[-.5,1/3],[-.5,-1/3]]
  for(const row of [10,11]) for(const column of [0,212,WIDTH-1]) {
    const tile=row*WIDTH+column, {x,y}=hexCenter(tile)
    for(let edge=0;edge<6;edge++) {
      const next=hexNeighbor(tile,edge)
      assert.ok(neighbors(tile).includes(next))
      assert.equal(hexNeighbor(next,(edge+3)%6),tile)
      const a=vertices[edge],b=vertices[(edge+1)%6]
      for(const t of [.01,.5,.99]) {
        const dx=a[0]*(1-t)+b[0]*t,dy=a[1]*(1-t)+b[1]*t
        assert.equal(hexAt(x+dx*.999,y+dy*.999),tile)
        assert.equal(hexAt(x+dx*1.001,y+dy*1.001),next)
      }
    }
  }
})

test('hex ranges match six-way breadth-first search, including clipped polar rings',()=>{
  for(const start of [0,WIDTH,cells-1,100*WIDTH,102*WIDTH-1]) {
    let frontier=[start]
    const seen=new Set(frontier)
    for(let r=0;r<=8;r++) {
      const tiles=radius(start,r)
      assert.equal(tiles.length,seen.size)
      assert.deepEqual(new Set(tiles),seen)
      if(start>8*WIDTH && start<cells-8*WIDTH) assert.equal(tiles.length,1+3*r*(r+1))
      const next:number[]=[]
      for(const tile of frontier) {
        assert.equal(distance(start,tile),r)
        assert.equal(distance(tile,start),r)
        for(const n of neighbors(tile)) if(!seen.has(n)) {
          seen.add(n)
          next.push(n)
        }
      }
      frontier=next
    }
  }
})

test('direct steps toward distant destinations always reduce wrapped range by one',()=>{
  for(const start of [0,WIDTH,100*WIDTH+80,103*WIDTH-1,cells-1]) {
    assert.equal(directStep(start,start),start)
    const adjacent=neighbors(start)
    for(let target=0;target<cells;target+=11) if(start!==target) {
      const next=directStep(start,target)
      assert.ok(adjacent.includes(next))
      assert.equal(distance(next,target),distance(start,target)-1)
    }
  }
})

test('nearest-tile search covers even the farthest hexes exactly once',()=>{
  const visits=new Uint8Array(cells)
  assert.throws(()=>nearestTile(0,i=>{visits[i]++;return false}),/No matching tile/)
  assert.ok(visits.every(count=>count===1))
  const start=50*WIDTH
  assert.equal(nearestTile(start,i=>i===start+WIDTH-1 || i===start+WIDTH+1),start+WIDTH-1)
})
