// SPDX-License-Identifier: AGPL-3.0-only
import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { channels } from '../src/earth/channels.ts'
import { WIDTH, HEIGHT, coord } from '../src/earth/geography.ts'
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
})
