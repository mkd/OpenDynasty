// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cityCore, cityLandmark, cityWindows, districtScale } from '../src/earth/skyline.ts'
import type { Brush } from '../src/earth/paint.ts'
import { applyCommand, createGame } from '../src/earth/engine.ts'

function recording() {
  const commands:string[]=[]
  const brush=new Proxy({} as Brush,{
    get:(_,key)=>(...args:unknown[])=>{
      assert.ok(args.every(a=>typeof a!=='number'||Number.isFinite(a)))
      commands.push(String(key)+' '+args.join(','))
    },
    set:(_,key,value)=>{commands.push(String(key)+':'+value);return true}
  })
  return {commands,brush}
}
const city=applyCommand(createGame(['finland'],1),0,{type:'found',unit:1}).cities[0]

test('all eight skyline profiles are distinct at equal population, including before atlas decode',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'Path2D')
  Object.defineProperty(globalThis,'Path2D',{value:class {},configurable:true})
  t.after(()=>original?Object.defineProperty(globalThis,'Path2D',original):Reflect.deleteProperty(globalThis,'Path2D'))
  for(const detail of [true,false]) {
    const profiles=new Set<string>()
    for(let age=0;age<8;age++) {
      const {brush,commands}=recording()
      const replace=cityCore(brush,city,'timber',age,.64,detail)
      assert.equal(replace,age===0||age>=4)
      cityLandmark(brush,'timber',age,.64)
      assert.equal(commands.filter(x=>x.startsWith('save ')).length,commands.filter(x=>x.startsWith('restore ')).length)
      profiles.add(commands.join(';'))
    }
    assert.equal(profiles.size,8)
  }
})

test('coastal town expansion checks water at the new footprint and retains a compact centre',()=>{
  let checks=0
  const {brush,commands}=recording()
  cityCore(brush,city,'stone',7,1,true,{hasWater(tile,x,y){
    assert.equal(tile,city.tile)
    assert.ok(Math.abs(x)<.5&&Math.abs(y)<.5)
    checks++
    return true
  }})
  assert.ok(checks>8)
  assert.ok(commands.includes('translate 9,3'))
  assert.ok(districtScale(1)<districtScale(5))
  assert.equal(districtScale(20),1)
})

test('night windows occupy actual high rises only, including at the shoreline',()=>{
  const inland=cityWindows(city,6)
  assert.ok(inland.length>20)
  assert.deepEqual(cityWindows(city,6),inland)
  assert.deepEqual(cityWindows(city,4),[])
  assert.deepEqual(cityWindows(city,6,{hasWater:()=>true}),[])
  const coast=cityWindows(city,6,{hasWater:(_tile,x)=>x<=0})
  assert.ok(coast.length<inland.length)
  assert.ok(coast.every(p=>p.x>-7))
})
