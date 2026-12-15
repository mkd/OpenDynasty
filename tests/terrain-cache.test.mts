// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/earth/engine.ts'
import { WIDTH, hexCenter } from '../src/earth/geography.ts'
import { CHUNK, Landscape, minimumZoom, mapDetail, rasterScale, squash, type Brush } from '../src/earth/paint.ts'

// Exercise the real viewport traversal, LRU and coordinate wrapping without
// allocating hundreds of megabytes of canvas backing stores in the Node suite.
class TestLandscape extends Landscape {
  builds=0
  size=800
  protected override rasterize(left:number,top:number) {
    this.builds++
    return {canvas:{left,top,width:this.size,height:this.size} as unknown as HTMLCanvasElement,boughs:[]}
  }
}

function frame(land:TestLandscape,x:number,y:number,width:number,height:number,w=minimumZoom(width,height),dpr=1) {
  const cells=new Set<HTMLCanvasElement>()
  const c={drawImage(canvas:HTMLCanvasElement){cells.add(canvas)}} as unknown as Brush
  const h=w*squash
  land.builds=0
  land.size=400*rasterScale(w,h,width,height,dpr)
  land.draw(c,x-width/(2*w),y-height/(2*h),w,h,width,height,dpr)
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
  // Entering a new detail level must never stretch low-resolution rasters.
  const close=draw(x,198)
  assert.equal(land.builds,close)
  assert.equal(draw(x,198),close)
  assert.equal(land.builds,0)
  assert.equal(draw(),49)
  assert.equal(land.builds,close+1)
  assert.equal(draw(),49)
  assert.equal(land.builds,0)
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

test('near density follows device scale and stays within the mixed-raster budget',()=>{
  assert.deepEqual([26,75.99,76,144.99,145,245,343].map(mapDetail),
    ['strategic','strategic','regional','regional','near','near','near'])
  const scale=(w:number,dpr:number,width=1485,height=1012)=>rasterScale(w,w*squash,width,height,dpr)
  assert.equal(scale(50,2),.25)
  assert.equal(scale(130,2),2)
  assert.equal(scale(198,1),2)
  assert.equal(scale(198,2),3)
  assert.equal(scale(145,2,3840,2160),2)
  const land=new TestLandscape()
  const draw=(x:number,w:number)=>frame(land,x,135,1485,1012,w,2)
  for(const w of [145,146,198,343,120,56,145,76,198]) for(let i=0;i<6;i++) {
    const x=8*i, n=draw(x,w)
    assert.equal(draw(x,w),n)
    assert.equal(land.builds,0)
    const bytes=Reflect.get(land,'bytes')
    assert.ok(bytes>=land.size**2*4*n&&bytes<=64*400*400*17)
  }
  land.clear()
  assert.equal(Reflect.get(land,'bytes'),0)
})

test('high-density near terrain supplies regional views without another relief pass',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>previous?Object.defineProperty(globalThis,'document',previous):Reflect.deleteProperty(globalThis,'document'))
  const copies:number[]=[]
  const context={drawImage:(canvas:HTMLCanvasElement)=>copies.push(canvas.width)}
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>context})}})
  class Closeup extends Landscape {
    first=true
    protected override rasterize(left:number,top:number) {
      if(!this.first) return super.rasterize(left,top)
      this.first=false
      return {canvas:{width:1200,height:1200} as HTMLCanvasElement,boughs:[]}
    }
  }
  const land=new Closeup()
  const widths:number[]=[]
  const c={drawImage:(canvas:HTMLCanvasElement)=>widths.push(canvas.width)} as unknown as Brush
  for(const zoom of [145,144,143,145]) land.draw(c,0,0,zoom,zoom*squash,300,300,2)
  assert.deepEqual(widths,[1200,800,800,1200])
  assert.deepEqual(copies,[1200])
})
