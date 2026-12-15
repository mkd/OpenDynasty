// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { battleForecast } from '../src/earth/battle.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { addUnit, observe } from '../src/earth/state.ts'
import { coord } from '../src/earth/geography.ts'
import { hoverDetails } from '../src/earth/hover.ts'

const tile=coord(-97,40)
function pair(modern=true) {
  const base=createGame(['egypt','japan','finland'],0,undefined,'normal',false,modern)
  const founder=addUnit(base,1,'settler',tile)
  const g=applyCommand(base,1,{type:'found',unit:founder.id})
  const attacker=addUnit(g,0,'warrior',tile-1)
  const defender=addUnit(g,1,'warrior',tile)
  observe(g,0)
  return {game:applyCommand(g,0,{type:'diplomacy',choice:'war',player:1}),attacker,defender}
}
test('walls, orders and technology remain private behind the same bounded forecast',()=>{
  const {game,attacker,defender}=pair()
  const v=project(game,0)
  const preview=battleForecast(v,attacker.id,tile)!
  assert.match(preview.text,/walls/)
  assert.match(hoverDetails(v,tile,null,attacker.id)!.html,/Health loss/)
  assert.equal(battleForecast(project(game,2),attacker.id,tile),undefined)
  const outcomes=new Set()
  for(const walls of [false,true]) for(const fort of [false,true]) for(const metal of [false,true]) {
    const g=structuredClone(game)
    if(walls) g.cities[0].buildings.push('walls')
    if(fort) g.units.find(x=>x.id===defender.id)!.stance='fortified'
    if(metal) g.players[1].techs.push('metal')
    assert.deepEqual(battleForecast(project(g,0),attacker.id,tile),preview)
    const result=applyCommand(g,0,{type:'move',unit:attacker.id,tile})
    const loss=(id:number)=>100-(result.units.find(u=>u.id===id)?.hp??0)
    const taken=loss(attacker.id),dealt=loss(defender.id)
    assert.ok(taken>=preview.taken[0]&&taken<=preview.taken[1])
    assert.ok(dealt>=preview.dealt[0]&&dealt<=preview.dealt[1])
    outcomes.add(dealt)
    for(const seat of [0,1]) {
      const report=result.players[seat].news.at(-1)!
      assert.equal(report.audience,seat)
      assert.ok(report.text.includes('Attacker Warrior −'+taken+' HP'))
      assert.ok(report.text.includes('Defender Warrior −'+dealt+' HP'))
    }
    assert.ok(!result.players[2].news.some(e=>e.kind==='defend'||e.kind==='battle'))
  }
  assert.ok(outcomes.size>1)
})
test('visible losses are capped at current health and old campaigns retain the original text',()=>{
  for(const modern of [true,false]) {
    const {game,attacker,defender}=pair(modern)
    game.units.find(u=>u.id===defender.id)!.hp=1
    const preview=battleForecast(project(game,0),attacker.id,tile)
    assert.deepEqual(preview?.dealt,modern?[1,1]:undefined)
    const next=applyCommand(game,0,{type:'move',unit:attacker.id,tile})
    const report=next.players[0].news.find(e=>e.kind==='battle')!
    assert.equal(report.text.includes('−1 HP (lost)'),modern)
  }
})
