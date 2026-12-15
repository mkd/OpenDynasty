// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import {applyCommand,createGame,project} from '../src/earth/engine.ts'
import {assemblyScience,benefits} from '../src/earth/charter.ts'
import {reformForecast} from '../src/earth/charter-panel.ts'
import {withWorld} from '../src/earth/geography.ts'

test('three durable traditions price their coastal and inland benefit before adoption',()=>withWorld(17,()=>{
  const base=createGame(['finland'],1,17,'normal',true,true)
  for(const tile of [base.frontier!.harbor,base.frontier!.inland]) {
    const start=structuredClone(base)
    start.units[0].tile=tile
    const g=applyCommand(start,0,{type:'found',unit:1})
    for(const choice of ['tide','terrace','forge'] as const) {
      const after=applyCommand(g,0,{type:'tradition',choice,name:'Tuuli'})
      const {slot,amount}=benefits(tile,choice)
      assert.equal(project(after,0).income[slot]-project(g,0).income[slot],amount)
      assert.equal(after.players[0].heritage!.name,'Tuuli')
      assert.throws(()=>applyCommand(after,0,{type:'tradition',choice:choice==='forge'?'tide':'forge'}),/last/)
      assert.throws(()=>applyCommand(after,0,{type:'tradition',choice,name:'<> '}))
    }
  }
},2))
test('faith investment and assembly charge once, previews match all three reform yields',()=>{
  let g=applyCommand(createGame(['finland'],1,undefined,'normal',false,true),0,{type:'found',unit:1})
  const city=g.cities[0].id
  for(const delta of [6,12])g.cities.push({...g.cities[0],id:g.nextId++,tile:g.cities[0].tile+delta})
  g.players[0].techs.push('lore','law','republic')
  g.players[0].faith=200
  const play=(cmd:object)=>{g=applyCommand(g,0,cmd)}
  play({type:'religion',choice:'The Open Sky'})
  play({type:'patron',city})
  assert.throws(()=>play({type:'patron',city}))
  const amount=assemblyScience(project(g,0).yields[city])
  play({type:'assembly',city})
  assert.equal(g.players[0].science,amount)
  assert.equal(g.players[0].faith,85)
  assert.throws(()=>play({type:'assembly',city}))
  const forecast=reformForecast(project(g,0),'republic')
  assert.equal(forecast.length,3)
  play({type:'government',choice:'republic'})
  for(const row of forecast)assert.deepEqual(row.after,project(g,0).yields[row.city.id])
  assert.throws(()=>play({type:'government',choice:'clan'}),/reform/)
})
