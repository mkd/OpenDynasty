// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { coord, distance, land, neighbors, terrain } from '../src/earth/geography.ts'
import { order } from '../src/earth/orders.ts'
import { runBot } from '../src/earth/rival.ts'
import { roster } from '../src/earth/roster.ts'
import { localDefense, siteError } from '../src/earth/rules.ts'
import { specialistChoice } from '../src/earth/specialists.ts'
import { addUnit, observe } from '../src/earth/state.ts'

function port() {
  for(let t=0;t<terrain.length;t++) {
    if(siteError(t,[])) continue
    for(const water of neighbors(t).filter(x=>terrain[x]==='coast')) {
      const next=neighbors(water).find(x=>terrain[x]==='coast'&&distance(x,t)===2)
      if(next!==undefined) return {tile:t,passenger:next}
    }
  }
  throw new Error('No two-hex voyage')
}
const coast=port()
const cases=[
  {kind:'trireme',gold:0,faith:0,science:0,bonus:4},
  {kind:'spy',gold:0,faith:0,science:195,bonus:0},
  {kind:'emissary',gold:26,faith:13,science:0,bonus:0},
  {kind:'caravan',gold:54,faith:0,science:0,bonus:0}
] as const
function sample(kind:typeof cases[number]['kind']) {
  const g=createGame(['egypt'],1,undefined,'normal',false,true)
  const tile=kind==='trireme'?coast.tile:coord(-97,40)
  g.units=g.units.filter(x=>x.owner===0)
  const p=g.players[1]
  p.techs=[roster[kind].requires]
  const found=(owner:number,t:number)=>order(g,owner,{type:'found',unit:addUnit(g,owner,'settler',t).id})
  found(1,tile)
  const c=g.cities[0]
  c.buildings=['shrine','library']
  c.production=roster[kind].cost-1
  if(kind==='trireme') addUnit(g,1,'worker',coast.passenger)
  if(kind==='caravan') found(1,tile+4)
  if(kind==='spy'||kind==='emissary') found(0,tile+3)
  observe(g,1)
  return g
}

for(const expected of cases) test('a rival trains and uses its '+expected.kind+' in a suitable district',t=>{
  const {kind,gold,faith,science,bonus}=expected
  const g=sample(kind)
  const v=project(g,1)
  const plan=specialistChoice(v,g.cities[0])!
  assert.equal(plan.kind,kind)
  assert.equal(plan.cost,roster[kind].cost)
  assert.equal(plan.alternative,'research')
  const control=structuredClone(g)
  control.cities[0].building=plan.alternative
  const alternate=applyCommand(control,0,{type:'end'})
  const trained=applyCommand(g,0,{type:'end'})
  const production=v.yields[g.cities[0].id].production
  const research=Math.ceil(production/2)
  assert.equal(alternate.players[1].science-trained.players[1].science,research)
  assert.equal(alternate.cities[0].production,plan.cost-1)
  const unit=trained.units.find(x=>x.owner===1&&x.kind===kind)!
  assert.ok(unit)
  assert.equal(trained.cities[0].production,v.yields[g.cities[0].id].production-1)
  const p=trained.players[1]
  const before=structuredClone(p)
  for(let i=0;i<3;i++) {
    runBot(trained,1)
    if(kind==='trireme'||!trained.units.includes(unit)) break
    trained.turn++
    unit.moves=roster[kind].moves
  }
  assert.equal(p.gold-before.gold,gold)
  assert.equal(p.faith-before.faith,faith)
  assert.equal(p.science-before.science,science)
  if(kind==='trireme') {
    const passenger=trained.units.find(x=>x.owner===1&&x.kind==='worker')!
    assert.ok(land(g.cities[0].tile)&&!land(unit.tile))
    assert.equal(localDefense(passenger,trained.units.filter(x=>x!==unit)),0)
    assert.equal(localDefense(passenger,trained.units),bonus)
  } else assert.ok(!trained.units.includes(unit))
  assert.ok(!trained.cities.some(x=>x.building===kind))
  assert.ok(!('expeditions' in project(trained,0).players[1]))
  t.diagnostic(JSON.stringify({kind,cost:plan.cost,alternative:plan.alternative,research,gold,faith,science,bonus}))
})
test('unseen or hostile visitors, missing passengers and permanent investments do not justify a diversion',()=>{
  for(const kind of ['spy','trireme','caravan'] as const) {
    const g=sample(kind)
    if(kind==='spy') g.cities[1].tile+=10
    if(kind==='trireme') g.units=g.units.filter(x=>x.owner===0)
    if(kind==='caravan') g.cities[0].buildings=[]
    assert.equal(specialistChoice(project(g,1),g.cities[0]),undefined)
  }
  const g=sample('emissary')
  g.relations[1][0]='war'
  assert.equal(specialistChoice(project(g,1),g.cities[0]),undefined)
})
