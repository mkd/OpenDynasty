// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { wardSVG, wards, type Ward } from '../src/earth/wards.ts'
import { cityArt } from '../src/earth/pieces.ts'
import { onArt } from '../src/earth/atlas.ts'
import { createGame, applyCommand } from '../src/earth/engine.ts'
import { civs } from '../src/earth/content.ts'
import type { Brush } from '../src/earth/paint.ts'

test('city investments add shore-aware districts, with a new skyline in late eras',()=>{
  const city={tile:300,population:5,buildings:['market','library']}
  const ids=(era:number)=>wards(city,era).map(x=>x.id)
  assert.deepEqual(ids(2),['hall','market'])
  city.buildings.push('factory')
  assert.deepEqual(ids(3),['works','hall','market'])
  city.buildings.push('institute')
  assert.deepEqual(ids(4),['tower','works','observatory','market'])
  assert.deepEqual(ids(5),['orbital','works','observatory','market'])
  assert.deepEqual(wards(city,4,{hasWater:()=>true}),[])
  assert.deepEqual(wards({...city,buildings:[],population:2},4),[])
})

test('the original founder tower spans growth, walls and a change of ownership',t=>{
  for(const [key,value] of Object.entries({
    Image:class {complete=true; naturalWidth=1619; naturalHeight=971},
    Path2D:class {}
  })) {
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    t.after(()=>previous?Object.defineProperty(globalThis,key,previous):Reflect.deleteProperty(globalThis,key))
    Object.defineProperty(globalThis,key,{configurable:true,value})
  }
  onArt(()=>{},new AbortController().signal)
  const g=applyCommand(createGame(['finland','rome'],0),0,{type:'found',unit:1})
  const town=g.cities[0]
  const crops:number[][]=[],flags:string[]=[]
  const brush=new Proxy({
    drawImage:(_img:unknown,...p:number[])=>crops.push(p.slice(0,4)),
    fillText:(value:string)=>flags.push(value),
    createRadialGradient:()=>({addColorStop(){}})
  },{get:(obj,key)=>Reflect.get(obj,key)??(()=>{})}) as unknown as Brush
  for(const era of [0,2,5]) {
    town.population=2+era
    town.buildings=era>=5?['market','walls']:[]
    const before=crops.length
    if(era===5) town.owner=1
    const style=civs[g.players[town.founder].civ].style
    cityArt(brush,0,0,198,town,style,civs[g.players[town.owner].civ].color,era)
    assert.ok(crops.slice(before).some(([x,y])=>x===982&&y===7||x===1103&&y===7))
  }
  assert.deepEqual(flags,['1','1','2'])
})

test('all six vector ward masters export distinct, standalone layered SVGs',()=>{
  const keys:Ward[]=['works','hall','observatory','market','tower','orbital']
  const images=keys.map(wardSVG)
  assert.equal(new Set(images.map(image=>image.slice(image.indexOf('<path')))).size,keys.length)
  for(const image of images){
    assert.match(image,/<svg .*viewBox="0 0 80 100"/)
    assert.match(image,/CC BY-SA 4.0/)
    assert.doesNotMatch(image,/href=|NaN|undefined/)
    assert.ok(image.includes('id="layer-6"'))
  }
})
