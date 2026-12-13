// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {coord,coordinates,terrain} from '../src/earth/geography.ts'
import {marineWater} from '../src/earth/habitats.ts'
import {resourceAt} from '../src/earth/resources.ts'
import {drawShoal,shoalAt,type Shoal} from '../src/earth/shoals.ts'

const species:Shoal[]=['butterflyfish','perch','salmon','sardines','tuna']

test('all five schools occur on real deposits in suitable water',()=>{
  const seen=new Set<Shoal>()
  for(let tile=0;tile<terrain.length;tile++) {
    if(resourceAt(tile)!=='fish') continue
    const name=shoalAt(tile),{lat}=coordinates(tile)
    seen.add(name)
    assert.equal(name==='perch',!marineWater(tile))
    if(name==='butterflyfish') assert.ok(terrain[tile]==='coast' && Math.abs(lat)<31)
    if(name==='salmon') assert.ok(terrain[tile]==='coast' && lat>=42)
    if(name==='tuna') assert.ok(Math.abs(lat)<39)
  }
  assert.deepEqual([...seen].sort(),species)
})

test('continental lakes and the Black Sea have distinct schools',()=>{
  for(const [lon,lat] of [[-87,44],[33,-1],[51,42],[106,53],[60,45]]) {
    const tile=coord(lon,lat)
    assert.ok(terrain[tile]==='coast'||terrain[tile]==='ocean')
    assert.equal(shoalAt(tile),'perch')
  }
  assert.equal(shoalAt(coord(34,44)),'sardines')
})

// Record drawing operations without a browser. Capturing the path commands
// lets us distinguish swimming from a static image translated around a hex.
function frame(name:Shoal,ms:number,width=140,water?:(tile:number,x:number,y:number)=>boolean) {
  let saves=0,rings=0,fish=0,offsetX=0,span=1,peakAlpha=0
  const path:number[]=[],transforms:number[]=[],palette:string[]=[]
  const trace=(...values:number[])=>path.push(...values)
  const move=(...values:number[])=>transforms.push(...values)
  const context={
    save(){saves++},
    restore(){assert.ok(--saves>=0)},
    translate(x:number,y:number){if(saves===1) offsetX+=x*span;move(x,y)},
    scale(x:number,y:number){if(saves===1) span*=x;move(x,y)},
    rotate:move,
    set globalAlpha(v:number){assert.ok(v>=0&&v<=1);peakAlpha=Math.max(peakAlpha,v)},
    createLinearGradient(){
      return {addColorStop(_:number,color:string){palette.push(color)}}
    },
    set fillStyle(value:unknown){if(typeof value==='object') fish++},
    beginPath(){},fill(){},stroke(){rings++},
    moveTo:trace,lineTo:trace,quadraticCurveTo:trace,bezierCurveTo:trace,
    arc:trace,ellipse:trace,fillRect:trace
  }
  drawShoal(context as unknown as CanvasRenderingContext2D,
    0,0,width,width*.76,0,ms,water?{hasWater:water}:undefined,name)
  assert.equal(saves,0)
  assert.ok(path.every(Number.isFinite)&&transforms.every(Number.isFinite))
  return {path,transforms,palette,fish,rings,offsetX,span,peakAlpha}
}

test('gallery overrides select distinct palettes, sizes and animated outlines',()=>{
  const colors=new Set<string>()
  for(const name of species) {
    const still=frame(name,0),swim=frame(name,300)
    colors.add(still.palette.join(','))
    assert.ok(still.fish>=3)
    assert.equal(still.rings,0)
    assert.notDeepEqual(swim.path,still.path)
    assert.notDeepEqual(swim.transforms,still.transforms)
    assert.deepEqual(frame(name,0),still)
    assert.ok(frame(name,300,26).fish<=still.fish)
    assert.equal(frame(name,300,245).fish,still.fish)
    const guide=frame(name,0,683)
    assert.equal(guide.rings,0)
    assert.deepEqual(frame(name,0,683),guide)
  }
  assert.equal(colors.size,species.length)
})

test('coastal schools shift away from dry ground and compress in a cove',()=>{
  for(const name of species) {
    const open=frame(name,0)
    const cove=frame(name,0,140,(_tile,x)=>x<=.2)
    assert.deepEqual(frame(name,0,140,()=>true),open)
    assert.ok(cove.offsetX<open.offsetX)
    assert.ok(cove.span<open.span)
    assert.equal(cove.fish,open.fish)
  }
})

test('schools avoid opaque flashes and surface only occasionally',()=>{
  for(const name of species) {
    let splashFrames=0,previous=-Infinity
    for(let ms=100;ms<=60000;ms+=200) {
      const {rings,peakAlpha}=frame(name,ms)
      assert.ok(peakAlpha<.93)
      if(rings) {
        if(ms-previous>200) assert.ok(ms-previous>18000)
        splashFrames++
        previous=ms
      }
    }
    if(name==='butterflyfish'||name==='perch') assert.equal(splashFrames,0)
    else assert.ok(splashFrames>0&&splashFrames<26)
  }
})
