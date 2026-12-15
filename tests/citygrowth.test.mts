// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cityShape, districtPlots } from '../src/earth/settlement.ts'
import { cityLabel, productionLabel } from '../src/earth/pieces.ts'
import { createGame, project } from '../src/earth/state.ts'
import { growth } from '../src/earth/rules.ts'
import { production } from '../src/earth/content.ts'
import type { City } from '../src/earth/types.ts'

const shape=(population:number,buildings:string[]=[],era=0)=>cityShape({population,buildings},era)

test('every early population gain adds streets and buildings in both visual modes',()=>{
  for(const buildings of [[],['walls'],['granary','library','market']]) {
    let previous=shape(1,buildings)
    assert.equal(previous.districts,0)
    for(let population=2;population<=9;population++) {
      const current=shape(population,buildings)
      assert.ok(current.footprint>previous.footprint)
      if(population<=6) assert.ok(current.core>previous.core)
      assert.equal(districtPlots(5,current).length,population-1)
      assert.ok(current.lots>previous.lots)
      previous=current
    }
  }
})

test('landmarks, walls and additional floors have distinct triggers',()=>{
  assert.equal(shape(1).tier,0)
  assert.equal(shape(3).tier,0)
  assert.equal(shape(4).tier,1)
  assert.equal(shape(20).tier,1)
  assert.equal(shape(1,['walls']).tier,2)
  assert.equal(shape(20,['walls']).tier,2)
  assert.ok(shape(3,['granary'],2).core>shape(3).core)
  assert.deepEqual([1,5,10].map(population=>shape(population).floors),[1,2,3])
})

test('large cities retain the label and adjacent tile clearance',()=>{
  for(let population=1;population<=20;population++) {
    const city=shape(population,['walls','granary','library','market'],5)
    assert.ok(city.footprint<=96 && city.lots<=19)
    assert.ok(city.base<23 && city.base-city.core>=-51)
    for(const plot of districtPlots(5,city)) {
      assert.ok(Math.abs(plot.x)+plot.width*.5<=48)
      assert.ok(plot.y<23)
    }
  }
})

test('coastal wards use available dry ground and avoid the garrison side first',()=>{
  assert.ok(districtPlots(42,shape(2))[0].x<0)
  const water={hasWater:(tile:number,x:number)=>{
    assert.equal(tile,42)
    return x<0
  }}
  const plots=districtPlots(42,shape(9),water)
  assert.ok(plots.length>0 && plots.length<8)
  assert.ok(plots.every(plot=>plot.x>0))
  assert.ok(districtPlots(42,shape(2),water)[0].x>0)
  assert.deepEqual(districtPlots(42,shape(9),{hasWater:()=>true}),[])
})

function capital() {
  const game=createGame(['egypt','rome'],0)
  game.players[0].techs.push('farming')
  const city:City={id:game.nextId++,owner:0,founder:0,name:'Memphis',population:1,
    tile:game.units[0].tile,food:0,building:'governor',buildings:[],production:8,founded:1}
  game.cities.push(city)
  return {city,view:project(game,0)}
}

test('production shows the actual order and waits for growth before sending settlers',()=>{
  const {city,view}=capital()
  const order=productionLabel(city,view)
  assert.equal(order?.name,'Granary')
  assert.equal(order?.progress,8/production.granary.cost)
  const settler={...city,building:'settler',production:production.settler.cost}
  const waiting=Math.ceil(growth(city)/view.yields[city.id].food)
  const next={...view,cities:[settler]}
  assert.equal(productionLabel(settler,next)?.eta,waiting+'t')
  assert.deepEqual(productionLabel({...city,building:'research'},view),
    {name:'Research',eta:'Ongoing',progress:null})
  assert.equal(productionLabel({...city,owner:1},view),undefined)
})

test('the production line and its click area only appear on owned cities at normal zoom',()=>{
  const {city,view}=capital()
  function draw(target:City,width:number) {
    const text:string[]=[],bars:number[]=[]
    let panel:number[]=[]
    const brush={
      save(){},restore(){},translate(){},beginPath(){},fill(){},stroke(){},
      measureText:(value:string)=>({width:value.length*7}),
      roundRect:(_x:number,_y:number,w:number,h:number)=>{panel=[w,h]},
      fillText:(value:string)=>text.push(value),
      fillRect:(_x:number,_y:number,w:number)=>bars.push(w)
    } as unknown as CanvasRenderingContext2D
    const hit=cityLabel(brush,100,100,width,target,'#f3c35c',view)
    assert.deepEqual(panel,[hit.width,hit.height])
    assert.equal(hit.x+hit.width/2,100)
    return {text,bars,hit}
  }
  const own=draw(city,145), other=draw({...city,owner:1},145), far=draw(city,75)
  assert.ok(own.text.includes('Granary'))
  assert.equal(own.bars[1],own.bars[0]*.5)
  assert.ok(own.hit.height>other.hit.height)
  assert.ok(!other.text.includes('Granary') && !far.text.includes('Granary'))
  assert.ok(far.text.includes('#1'))
  const compact=draw({...city,owner:1},26)
  assert.ok(compact.text.includes('#2'))
  assert.ok(compact.hit.height<26*.74)
  assert.ok(compact.hit.y>107)
  assert.ok(!own.text.includes('#1'))
  assert.equal(other.bars.length+far.bars.length,0)
})
