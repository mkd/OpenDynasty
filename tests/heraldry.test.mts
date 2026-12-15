// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crest, drawCrest } from '../src/earth/heraldry.ts'
import { illustration } from '../src/earth/figures.ts'
import { onArt } from '../src/earth/atlas.ts'
import type { Brush } from '../src/earth/paint.ts'

test('painted units retain their source crop, feet and proportions at adjacent zooms',t=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'Image')
  t.after(()=>before?Object.defineProperty(globalThis,'Image',before):Reflect.deleteProperty(globalThis,'Image'))
  Object.defineProperty(globalThis,'Image',{configurable:true,value:class {
    complete=true; naturalWidth=1254; naturalHeight=1254
  }})
  onArt(()=>{},new AbortController().signal)
  const noop=()=>{}
  const frames:string[]=[]
  const c={save:noop,restore:noop,translate:noop,scale:noop,transform:noop,fillRect:noop,
    createRadialGradient:()=>({addColorStop:noop}),
    drawImage:(img:HTMLImageElement,...p:number[])=>{
      const size=p[7]/.653
      frames.push([img.src,...p.slice(0,4),...p.slice(4).map(n=>(n/size).toFixed(4))].join('/'))
    }} as unknown as Brush
  for(const w of [194,195,196]) for(const dir of [-1,1] as const)
    assert.ok(illustration(c,0,0,w,'explorer',0,dir<0?'desert':'grass','vanguard',dir))
  assert.equal(frames.length,6)
  assert.equal(new Set(frames).size,1)
})

test('crests distinguish four relations and identify a wounded unit without color',()=>{
  assert.equal(new Set([crest(0,0,'peace'),...['peace','allied','war'].map(r=>crest(1,0,r))]).size,4)
  const labels:string[]=[],rects:number[][]=[]
  const c=new Proxy({fillText:(label:string)=>labels.push(label),fillRect:(...a:number[])=>rects.push(a)},
    {get:(obj,key)=>Reflect.get(obj,key)??(()=>{})}) as unknown as Brush
  for(const size of [13,17,22]){
    rects.length=0
    drawCrest(c,0,0,size,'#555',0,0,'peace',100,true)
    assert.equal(rects.length,0)
    drawCrest(c,0,0,size,'#555',15,0,'war',50,true)
    assert.equal(rects.at(-1)?.[2],12)
  }
  assert.deepEqual(labels,['1','16','1','16','1','16'])
})
