// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cascade, dayLength, lightCycle, Weather } from '../src/earth/atmosphere.ts'
import { neighbors, riverTiles, terrain } from '../src/earth/geography.ts'
import { createGame, applyCommand, project } from '../src/earth/engine.ts'
import type { Brush } from '../src/earth/paint.ts'

test('the local sky clock wraps into a long day with two transitions',()=>{
  let day=0,night=0,sunset=0
  for(let second=0;second<dayLength/1000;second++){
    const t=1000*second, light=lightCycle(t), next=lightCycle(t+dayLength)
    for(const k of ['night','sunset'] as const) {
      assert.ok(light[k]>=0&&light[k]<=1)
      assert.ok(Math.abs(light[k]-next[k])<1e-10)
    }
    if(!light.night) day++
    if(light.night===1) night++
    if(light.sunset>.75) sunset++
  }
  assert.ok(day>night&&night>20&&sunset>2)
})

test('cascades require both a highland river and a continuous projected channel',()=>{
  const high=(id:number)=>terrain[id]==='hills'||terrain[id]==='mountains'
  const tile=[...riverTiles].find(id=>high(id)||neighbors(id).some(high))!
  const low=[...riverTiles].find(id=>!high(id)&&!neighbors(id).some(high))!
  assert.ok(Number.isInteger(tile)&&Number.isInteger(low))
  assert.equal(cascade(low,{hasWater:()=>true}),undefined)
  assert.equal(cascade(tile,{hasWater:(_tile,x,y)=>Math.abs(x)<.06&&Math.abs(y)<.02}),undefined)
  const fall=cascade(tile,{hasWater:(_tile,x,y)=>Math.abs(x)<.06&&Math.abs(y)<.12})!
  assert.ok(fall.drop>=.096&&Math.abs(fall.x)<.06)
  assert.ok(fall.y+fall.drop<.12)
})

test('industrial smoke, lights and building work remain still with reduced motion',()=>{
  const g=applyCommand(createGame(['finland'],1,17),0,{type:'found',unit:1})
  const v=project(g,0), weather=new Weather()
  v.cities[0].production=10
  v.cities[0].building='factory'
  v.self.techs.push('steam')
  weather.locate(v,()=>({x:100,y:100}),270,230,174,128,{hasWater:()=>false})
  const paint=(t:number,still:boolean)=>{
    const commands:number[][]=[]
    const c=new Proxy({createRadialGradient:()=>({addColorStop(){}})},
      {get:(obj,key)=>Reflect.get(obj,key)??((...p:number[])=>commands.push(p))}) as unknown as Brush
    weather.paint(c,t,0,0,174,128,270,230,{night:1,sunset:0},still,false)
    return commands
  }
  assert.ok(paint(0,true).length>20)
  assert.deepEqual(paint(0,true),paint(582,true))
  assert.notDeepEqual(paint(0,false),paint(582,false))
})
