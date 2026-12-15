// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { coord, WIDTH } from '../src/earth/geography.ts'
import { addUnit } from '../src/earth/state.ts'
import { cityResources } from '../src/earth/resources.ts'
import { improvementClaims } from '../src/earth/claims.ts'
import { forecast, districtForecast, improvementForecast, growthTime } from '../src/earth/forecast.ts'
import { migrateGame } from '../src/earth/migration.ts'
const tile=coord(-97,40)
const start=()=>createGame(['egypt','japan'],0,undefined,'normal',false,true)

test('four overlapping cities across a border count a single farm, including after reload',()=>{
  let g=start()
  for(const [owner,t] of [[0,tile-2],[0,tile+2],[1,tile+2*WIDTH],[1,tile-2*WIDTH]]) {
    const unit=addUnit(g,owner,'settler',t)
    g=applyCommand(g,owner,{type:'found',unit:unit.id})
  }
  g.players.forEach(p=>p.techs=['farming'])
  const worker=addUnit(g,0,'worker',tile), rival=addUnit(g,1,'worker',tile)
  const before=project(g,0), other=project(g,1)
  assert.equal(before.claims![tile],g.cities[0].id)
  assert.equal(other.claims![tile],undefined)
  assert.equal(improvementClaims([...g.cities].reverse())[tile],g.cities[0].id)
  assert.equal(improvementClaims(g.cities)[tile+1],g.cities[1].id)
  assert.equal(improvementForecast(before,tile,'farm').length,1)
  assert.throws(()=>applyCommand(g,1,{type:'improve',unit:rival.id,choice:'farm'}),/border/)
  const built=applyCommand(g,0,{type:'improve',unit:worker.id,choice:'farm'})
  const saved=migrateGame(JSON.parse(JSON.stringify(built)))
  assert.deepEqual(project(saved,0).claims,before.claims)
  assert.equal(project(saved,0).income.food-before.income.food,2)
  assert.equal(project(saved,1).income.food-other.income.food,0)
})

test('district choices change worked deposits and dates without touching the old forecast',()=>{
  let g=applyCommand(start(),0,{type:'found',unit:1})
  const city=g.cities[0].id
  const deposits=cityResources(g.cities[0],g.players[0]).deposits
  const stone=deposits.find(d=>d.id==='stone')!.tile
  const fruit=deposits.find(d=>d.id==='fruit')!.tile
  assert.throws(()=>applyCommand(g,0,{type:'pin',city,tile:stone}),/unlocked/)
  assert.throws(()=>applyCommand(g,0,{type:'pin',city,tile:-1}),/unlocked/)
  g.players[0].techs=['stone','farming']
  g=applyCommand(g,0,{type:'build',city,choice:'walls'})
  g=applyCommand(g,0,{type:'mandate',city,choice:'growth'})
  g.cities[0].production=16
  const v=project(g,0), c=v.cities[0]
  const before=districtForecast(v,c,{})
  const industry=districtForecast(v,c,{mandate:'industry'})
  assert.equal(industry.income.production,before.income.production+1)
  assert.equal(industry.income.food,before.income.food-1)
  assert.ok(industry.build!<before.build!)
  assert.equal(forecast(v,c).walls,before.build)
  g=applyCommand(g,0,{type:'mandate',city,choice:'industry'})
  assert.deepEqual(project(g,0).yields[city],industry.income)
  const predicted=districtForecast(project(g,0),g.cities[0],{pin:fruit})
  g=applyCommand(g,0,{type:'pin',city,tile:fruit})
  const saved=migrateGame(JSON.parse(JSON.stringify(g)))
  const pinned=project(saved,0)
  assert.equal(pinned.cities[0].pin,fruit)
  assert.deepEqual(pinned.yields[city],before.income)
  assert.equal(growthTime(pinned.cities[0],pinned.yields[city]),predicted.grow)
  assert.equal(forecast(pinned,pinned.cities[0]).walls,predicted.build)
  addUnit(g,1,'explorer',c.tile)
  assert.ok(!('pin' in project(g,1).cities[0]))
  const cleared=applyCommand(g,0,{type:'pin',city,tile:null})
  assert.deepEqual(project(cleared,0).yields[city],industry.income)
})

test('a same-turn capture or new settlement invalidates every cached owner projection',()=>{
  let g=start()
  const unit=addUnit(g,0,'settler',tile-2)
  g=applyCommand(g,0,{type:'found',unit:unit.id})
  const cities=g.cities
  assert.equal(improvementClaims(cities,0)[tile],cities[0].id)
  assert.equal(improvementClaims(cities,1)[tile],undefined)
  cities[0].owner=1
  assert.equal(improvementClaims(cities,0)[tile],undefined)
  assert.equal(improvementClaims(cities,1)[tile],cities[0].id)
  cities.push({...cities[0],id:g.nextId++,owner:0,tile:tile+1})
  assert.equal(improvementClaims(cities,1)[tile],undefined)
  assert.equal(improvementClaims(cities,0)[tile],cities[1].id)
})

test('switching from Research to a finite order keeps the predicted deposit and date',()=>{
  let g=applyCommand(start(),0,{type:'found',unit:1})
  const city=g.cities[0].id
  g.players[0].techs=['stone']
  g.cities[0].production=16
  g=applyCommand(g,0,{type:'build',city,choice:'research'})
  const before=project(g,0)
  g=applyCommand(g,0,{type:'build',city,choice:'walls'})
  const after=project(g,0)
  assert.equal(after.yields[city].food,before.yields[city].food)
  assert.equal(forecast(before,before.cities[0]).walls,forecast(after,after.cities[0]).walls)
})
