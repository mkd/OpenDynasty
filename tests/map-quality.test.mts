// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Landscape, rasterScale, screenScale, squash, type Brush } from '../src/earth/paint.ts'
import { SIZE } from '../src/earth/relief.ts'

test('quality respects the device, with explicit supersampling only on Ultra',()=>{
  const canvas=(w:number,h:number,dpr:number)=>
    (['low','auto','ultra'] as const).map(q=>screenScale(w,h,dpr,q))
  assert.deepEqual(canvas(1920,1080,1),[1,1,2])
  assert.deepEqual(canvas(390,844,3),[1,2,3])
  assert.ok(canvas(7680,4320,2).every(r=>7680*4320*r*r<=8294400))
  assert.ok(canvas(9000,240,2).every(r=>r*9000<=8192))
  const texture=(w:number)=>(['low','auto','ultra'] as const).map(q=>
    rasterScale(w,w*squash,390,844,2,q))
  assert.deepEqual(texture(40),[.25,.25,.25])
  assert.deepEqual(texture(105),[1,2,3])
  assert.deepEqual(texture(190),[1,3,3])
})

test('phone caches retain every visible patch across pans while shedding offscreen rasters',()=>{
  for(const [quality,limit] of [['auto',44],['low',12]] as const) {
    class MockLandscape extends Landscape {
      builds=0
      protected override rasterize(){
        const side=SIZE*rasterScale(198,198*squash,390,844,2,quality)
        this.builds++
        return {canvas:{width:side,height:side} as HTMLCanvasElement,boughs:[]}
      }
    }
    const land=new MockLandscape()
    const c={drawImage(){}} as unknown as Brush
    for(let i=0;i<50;i++){
      const frame=()=>land.draw(c,i*3,45,198,198*squash,390,844,2,quality)
      frame()
      land.builds=0
      frame()
      assert.equal(land.builds,0)
      assert.ok(Reflect.get(land,'bytes')<=limit*1024*1024)
    }
  }
})
