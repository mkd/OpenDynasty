// SPDX-License-Identifier: AGPL-3.0-only
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { channels } from '../src/earth/channels.ts'
import { WIDTH, HEIGHT, coord, hexCenter, terrain } from '../src/earth/geography.ts'
import { CHUNK, GRAIN, SIZE, Relief } from '../src/earth/relief.ts'

const relief=new Relief()
function patch(x:number,y:number) {
  const rgba=new Uint8ClampedArray(SIZE*SIZE*4)
  const water=relief.paint(rgba,x,y)
  channels(rgba,water,x,y)
  for(let i=3;i<rgba.length;i+=4) if(rgba[i]!==255) assert.fail('Unpainted ground pixel')
  return {rgba,water}
}

function compare(x:number,y:number,dx:number,dy:number) {
  const a=patch(x,y), b=patch((x+dx)%WIDTH,y+dy)
  const w=SIZE-dx*GRAIN
  for(let row=0;row<SIZE-dy*GRAIN;row++) {
    const i=(row+dy*GRAIN)*SIZE+dx*GRAIN, j=row*SIZE
    assert.deepEqual(a.water.subarray(i,i+w),b.water.subarray(j,j+w))
    assert.deepEqual(a.rgba.subarray(i*4,(i+w)*4),b.rgba.subarray(j*4,(j+w)*4))
  }
}

test('terrain repeats across the date line and covers the polar limits',()=>{
  compare(WIDTH-4,38,4,0)
  compare(0,0,0,4)
  compare(0,HEIGHT-CHUNK-4,0,4)
})

test('relief and river banks match across chunk edges near Kyoto',()=>{
  const tile=coord(135.8,35), x=tile%WIDTH, y=Math.floor(tile/WIDTH)
  const rgba=new Uint8ClampedArray(SIZE*SIZE*4)
  const water=relief.paint(rgba,x,y), previous=water.slice()
  channels(rgba,water,x,y)
  assert.ok(water.some((d,i)=>d<179 && previous[i]===255))
  compare(x-4,y-2,4,0)
  compare(x-2,y-4,0,4)
  compare(x-3,y-3,3,3)
})

test('projected coasts preserve land and sea at even and odd hex centres',()=>{
  const rgba=new Uint8ClampedArray(SIZE*SIZE*4)
  const coverage=new Set<string>()
  for(const [lon,lat] of [[135.7,35],[31.2,30],[11,44],[167,-38],[-155,19],[122,14],[175,-18]]) {
    const tile=coord(lon,lat), x=tile%WIDTH-2, y=Math.floor(tile/WIDTH)-2
    // Sample before rivers, which may legitimately run through a dry centre.
    const depth=relief.paint(rgba,x,y)
    for(let row=y;row<y+CHUNK;row++) for(let col=x;col<x+CHUNK-1;col++) {
      const id=row*WIDTH+col, centre=hexCenter(id)
      const p=(centre.y-y)*GRAIN*SIZE+(centre.x-x)*GRAIN
      const sea=terrain[id]==='coast'||terrain[id]==='ocean'
      coverage.add((row&1)+'/'+sea)
      assert.equal(depth[p]<179,sea,'Unexpected coastline at tile '+id)
    }
  }
  assert.equal(coverage.size,4)
})

test('odd-row projection agrees across the date line and polar water',()=>{
  compare(WIDTH-3,39,3,1)
  compare(0,HEIGHT-CHUNK-3,0,3)
})

test('strategic relief uses the same seams, depths and river channels after a change of scale',()=>{
  const size=SIZE/4
  function overview(x:number,y:number) {
    const rgba=new Uint8ClampedArray(size*size*4)
    const water=relief.paint(rgba,x,y,4)
    channels(rgba,water,x,y,4)
    for(let i=3;i<rgba.length;i+=4) if(rgba[i]!==255) assert.fail('Blank strategic pixel')
    return {rgba,water}
  }
  const tile=coord(135.8,35), x=tile%WIDTH, y=Math.floor(tile/WIDTH)
  const a=overview(x,y)
  assert.equal(a.water.length,size*size)
  assert.ok(a.water.includes(134))
  assert.ok(a.water.includes(255))
  patch(0,0)
  assert.deepEqual(overview(x,y),a)
  for(const [col,row] of [[x,y],[WIDTH-3,39],[0,0],[0,HEIGHT-9]]) {
    const left=overview(col,row), right=overview((col+3)%WIDTH,row+2)
    const w=2*GRAIN/4
    for(let j=0;j<size-w;j++) {
      const start=(j+w)*size+3*GRAIN/4
      assert.deepEqual(left.water.slice(start,start+w),right.water.slice(j*size,j*size+w))
      assert.deepEqual(left.rgba.slice(4*start,4*(start+w)),right.rgba.slice(4*j*size,4*(j*size+w)))
    }
  }
})
