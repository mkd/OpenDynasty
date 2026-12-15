// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {applyCommand, createGame, project} from '../src/earth/engine.ts'
import {addUnit} from '../src/earth/state.ts'
import {coord} from '../src/earth/grid.ts'
import {migrateGame} from '../src/earth/migration.ts'
import {awaiting, orderList, report, stackList, unitRow} from '../src/earth/unitlist.ts'
import {status} from '../src/earth/status.ts'
import type {Game} from '../src/earth/types.ts'

const next=(g:Game)=>applyCommand(applyCommand(g,0,{type:'end'}),1,{type:'end'})
const view=(g:Game)=>project(g,0)
const ready=(g:Game)=>awaiting(view(g)).map(u=>u.id)
const alert=(g:Game)=>report(view(g),awaiting(view(g)))
const start=()=>createGame(['japan','egypt'],0)
const capital=()=>applyCommand(start(),0,{type:'found',unit:1,name:'Pine & Hill'})
function train(g:Game) {
  for(const city of g.cities) {
    city.building='warrior'
    city.production=15
  }
  return next(g)
}

test('recruitment takes priority, survives a reload and clears on orders or next turn',()=>{
  let g=train(capital())
  const recruit=g.units.at(-1)!
  assert.equal(ready(g)[0],recruit.id)
  assert.equal(recruit.trained,2)
  assert.match(alert(g),/Warrior ready in Pine &amp; Hill/)
  assert.match(orderList(view(g),null),/New unit · Pine &amp; Hill/)
  g=migrateGame(JSON.parse(JSON.stringify(g)))
  assert.equal(ready(g)[0],recruit.id)
  assert.match(alert(g),/data-pick-unit/)
  const after=next(g)
  assert.doesNotMatch(alert(after),/data-pick-unit/)
  assert.ok(ready(after).includes(recruit.id))
  const given=applyCommand(g,0,{type:'sentry',unit:recruit.id})
  assert.ok(!ready(given).includes(recruit.id))
  assert.doesNotMatch(alert(given),/data-pick-unit/)
  assert.match(stackList(view(given),recruit.tile,null),/Sentry/)
  const woke=applyCommand(given,0,{type:'wake',unit:recruit.id})
  assert.ok(ready(woke).includes(recruit.id))
  assert.doesNotMatch(alert(woke),/data-pick-unit/)
})

test('multiple completions share a notification, and garrisons list distinct unit IDs',()=>{
  let g=capital()
  const tile=coord(-97,40)
  const settler=addUnit(g,0,'settler',tile)
  g=applyCommand(g,0,{type:'found',unit:settler.id})
  const existing=addUnit(g,0,'warrior',tile)
  g=applyCommand(g,0,{type:'fortify',unit:existing.id})
  g=train(g)
  const recruits=g.units.filter(u=>u.trained===g.turn)
  assert.equal(recruits.length,2)
  assert.match(alert(g),/2 new units awaiting orders/)
  assert.deepEqual(ready(g).slice(0,2),recruits.map(u=>u.id))
  const list=stackList(view(g),tile,existing.id)
  assert.match(list,/Fortified/)
  assert.match(list,/Awaiting orders/)
  assert.match(list,/Open city/)
  const ids=[...list.matchAll(/data-pick-unit="(\d+)"/g)].map(m=>Number(m[1]))
  assert.deepEqual(ids,[existing.id,recruits[1].id])
  g=applyCommand(g,0,{type:'wait',unit:recruits[0].id})
  assert.match(alert(g),/Warrior ready/)
  assert.ok(!ready(g).includes(existing.id))
  assert.deepEqual(ready(applyCommand(g,0,{type:'end'})),[])
})

test('routes rejoin the queue on arrival and a half-move remains usable',()=>{
  let g=start()
  const unit=g.units.find(u=>u.owner===0 && u.kind==='worker')!
  const from=coord(16,20)
  unit.tile=from
  g=applyCommand(g,0,{type:'goto',unit:unit.id,tile:from+3})
  assert.ok(!ready(g).includes(unit.id))
  g=next(g)
  assert.ok(!ready(g).includes(unit.id))
  g=next(g)
  const arrived=g.units.find(u=>u.id===unit.id)!
  assert.equal(arrived.tile,from+3)
  assert.ok(ready(g).includes(unit.id))
  arrived.moves=.5
  assert.ok(ready(g).includes(unit.id))
  assert.equal(status(arrived).label,'Ready')
  assert.match(unitRow(view(g),arrived),/0.5 of 2 moves/)
})

test('foreign orders stay private, and inactive players cannot have an actionable queue',()=>{
  const g=start()
  const other=g.units.find(u=>u.owner===1)!
  other.tile=g.units[0].tile
  other.trained=g.turn
  const v=view(g)
  assert.equal(v.units.find(u=>u.id===other.id)?.trained,undefined)
  assert.equal(unitRow(v,other),'')
  assert.doesNotMatch(alert(g),/recruit-alert/)
  assert.equal(ready(g).length,4)
  assert.deepEqual(awaiting({...v,winner:1}),[])
  assert.deepEqual(awaiting({...v,self:{...v.self,eliminated:true}}),[])
  const [a,b,c,d]=g.units
  a.auto=true
  b.asleep=true
  c.stance='recover'
  d.moves=0
  assert.equal(ready(g).length,0)
  assert.match(orderList(view(g),null),/All units have orders/)
})

test('two recruits and a blocked route remain distinct decisions beside an arrival',()=>{
  let g=capital()
  const settler=addUnit(g,0,'settler',coord(-97,40))
  g=applyCommand(g,0,{type:'found',unit:settler.id})
  const worker=g.units.find(u=>u.owner===0 && u.kind==='worker')!
  const explorer=g.units.find(u=>u.owner===0 && u.kind==='explorer')!
  const from=coord(16,20)
  worker.tile=from
  worker.target=from+1
  addUnit(g,1,'warrior',from+1)
  explorer.tile=from+4
  explorer.target=from+5
  g=train(g)
  const v=view(g)
  const list=orderList(v,null)
  const recruits=g.units.filter(u=>u.trained===v.turn)
  assert.equal(recruits.length,2)
  assert.match(list,/New recruits.*2/)
  assert.match(list,/Blocked routes[\s\S]*Route blocked/)
  assert.match(list,/Arrivals[\s\S]*Explorer/)
  assert.match(list,/Decisions[\s\S]*Warrior/)
  assert.deepEqual(ready(g).slice(0,3),[...recruits.map(u=>u.id),worker.id])
  const ids=[...list.matchAll(/data-pick-unit="(\d+)"/g)].map(m=>Number(m[1]))
  assert.deepEqual(ids,ready(g))
  assert.equal(new Set(ids).size,ids.length)
  const key=alert(g).match(/data-alert="([^"]+)"/)![1]
  assert.doesNotMatch(report(v,awaiting(v),key),/recruit-alert/)
  assert.deepEqual(ready(g),ids)
  for(const u of recruits) g=applyCommand(g,0,{type:'wait',unit:u.id})
  assert.match(alert(g),/Worker needs a new route/)
  const after=applyCommand(g,0,{type:'end'})
  assert.equal(after.players[0].ready,true)
  assert.equal(ready(after).length,0)
})

test('old, moved, foreign and currently busy units never appear in a blocked group',()=>{
  const v=view(start())
  for(const unit of v.units) {
    if(unit.owner!==v.me) continue
    v.self.news.push({turn:v.turn,tile:unit.tile,kind:'blocked',audience:1,unit:unit.id,text:'Foreign'})
    v.self.news.push({turn:v.turn-2,tile:unit.tile,kind:'blocked',audience:0,unit:unit.id,text:'Stale'})
    v.self.news.push({turn:v.turn,tile:unit.tile+1,kind:'blocked',audience:0,unit:unit.id,text:'Moved'})
  }
  v.units[0].target=v.units[0].tile+5
  v.self.news.push({turn:v.turn,tile:v.units[0].tile,kind:'blocked',audience:0,unit:v.units[0].id,text:'Busy'})
  assert.doesNotMatch(orderList(v,null),/Blocked routes|Foreign|Stale|Moved|Busy/)
})

test('losing a selection is explained without confusing another unit on the same tile',async()=>{
  const {selectionLost}=await import('../src/earth/continuity.ts')
  const before=view(capital()), after=structuredClone(before)
  const worker=before.units.find(u=>u.owner===before.me && u.kind==='worker')!
  const city=before.cities[0]
  assert.equal(selectionLost(before,after,worker.tile,worker.id),undefined)
  after.units=after.units.filter(u=>u.id!==worker.id)
  after.units[0].tile=worker.tile
  assert.match(selectionLost(before,after,worker.tile,worker.id)!,/Worker is no longer available/)
  after.cities[0].owner=1
  assert.match(selectionLost(before,after,city.tile,null)!,/Pine & Hill is no longer under your control/)
  after.winner=1
  assert.equal(selectionLost(before,after,city.tile,null),undefined)
})
