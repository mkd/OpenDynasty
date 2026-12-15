// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/earth/engine.ts'
import { WIDTH, hexCenter } from '../src/earth/geography.ts'
import { CHUNK, Landscape, minimumZoom, squash, type Brush } from '../src/earth/paint.ts'

// Exercise the real viewport traversal, LRU and coordinate wrapping without
// allocating hundreds of megabytes of canvas backing stores in the Node suite.
class TestLandscape extends Landscape {
  builds=0
  protected override rasterize(left:number,top:number) {
    this.builds++
    return {canvas:{left,top} as unknown as HTMLCanvasElement,boughs:[]}
  }
}

function frame(land:TestLandscape,x:number,y:number,width:number,height:number,w=minimumZoom(width,height)) {
  const cells=new Set<HTMLCanvasElement>()
  const c={drawImage(canvas:HTMLCanvasElement){cells.add(canvas)}} as unknown as Brush
  const h=w*squash
  land.builds=0
  land.draw(c,x-width/(2*w),y-height/(2*h),w,h,width,height)
  return cells.size
}

test('the 1080p Suomi start keeps all 49 patches between dirty redraws',()=>{
  const land=new TestLandscape()
  const {x,y}=hexCenter(createGame(['finland'],3).units[0].tile)
  const draw=(center=x,zoom?:number)=>frame(land,center,y,1485,1012,zoom)
  assert.equal(draw(),49)
  assert.equal(land.builds,49)
  assert.equal(draw(),49)
  assert.equal(land.builds,0)
  // The new west column arrives before the eastern column leaves the LRU.
  assert.equal(draw(x-CHUNK),49)
  assert.equal(land.builds,7)
  assert.equal(draw(),49)
  assert.equal(land.builds,7)
  // Zooming in returns the borrowed slot. Only one patch should be cold.
  assert.ok(draw(x,198)<48)
  assert.equal(land.builds,0)
  assert.equal(draw(),49)
  assert.equal(land.builds,1)
  land.clear()
  assert.equal(draw(),49)
  assert.equal(land.builds,49)
})

test('wrapped and extreme viewports stay inside the 64-patch raster budget',()=>{
  const land=new TestLandscape()
  for(const [width,height] of [[3440,1440],[7680,300],[300,7680],[390,844]]) {
    const n=frame(land,0,180,width,height)
    assert.ok(n>0 && n<=64)
    assert.equal(frame(land,WIDTH,180,width,height),n)
    assert.equal(land.builds,0)
  }
})

test('shoreline pens follow fractional depth and leave the river channel alone',async t=>{
  const {breakers}=await import('../src/earth/strand.ts')
  const {SIZE}=await import('../src/earth/relief.ts')
  const previous=Object.getOwnPropertyDescriptor(globalThis,'Path2D')
  t.after(()=>previous?Object.defineProperty(globalThis,'Path2D',previous):Reflect.deleteProperty(globalThis,'Path2D'))
  class Track {
    lines:number[]=[]
    moveTo() {}
    lineTo(x:number){this.lines.push(x)}
    quadraticCurveTo() {}
  }
  Object.defineProperty(globalThis,'Path2D',{configurable:true,value:Track})
  const depth=Uint8Array.from({length:SIZE*SIZE},(_,p)=>p%SIZE<200?104:255)
  const {lip,foam}=breakers(depth) as unknown as {lip:Track,foam:Track}
  assert.ok(lip.lines.length>SIZE*.7&&lip.lines.length<SIZE-1) // broken crest
  assert.ok(lip.lines.every(x=>Math.abs(x-(199.5+58.5/151))<.00001))
  assert.ok(foam.lines.length>0&&foam.lines.length<lip.lines.length)
  const river=breakers(depth.fill(134)) as unknown as {lip:Track,foam:Track}
  assert.deepEqual([river.lip.lines.length,river.foam.lines.length],[0,0])
})
