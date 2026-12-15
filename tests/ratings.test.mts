// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { coord } from '../src/earth/geography.ts'
import { addUnit,observe } from '../src/earth/state.ts'
import { battleDamage,battleForecast } from '../src/earth/battle.ts'
import { attackAt,fieldRatings,unitRatings } from '../src/earth/rules.ts'
import { kinds,roster } from '../src/earth/roster.ts'

test('all unit triplets preserve historical attack, defense and full movement',()=>{
  const game=createGame(['egypt','finland'],0)
  for(const kind of kinds) {
    const m=roster[kind]
    assert.deepEqual(unitRatings(kind),{
      attack:m.power,defense:m.power||(kind==='explorer'?3:1),moves:m.moves
    },kind)
    const p={...game.players[0],techs:['metal','transport','engineering'],era:3,government:'monarchy'}
    const bonus=kind==='warrior'?11:m.combat?2:0
    assert.deepEqual(unitRatings(kind,p),{
      attack:m.power+bonus,defense:m.power+bonus||(kind==='explorer'?3:1),moves:m.moves+2
    },kind)
    assert.equal(attackAt(kind,p,true),m.power+bonus+(m.skill==='siege'?6:0))
  }
})

test('the preview and harvest use the same situational attack and defense as unit cards',()=>{
  const tile=coord(-97,40)
  const base=createGame(['egypt','japan'],0,undefined,'easy',false,'living')
  const founder=addUnit(base,1,'settler',tile)
  const g=applyCommand(base,1,{type:'found',unit:founder.id})
  const city=g.cities[0]
  city.buildings.push('walls')
  const attacker=addUnit(g,0,'catapult',tile-1)
  const defender=addUnit(g,1,'militia',tile)
  defender.stance='fortified'
  addUnit(g,1,'leader',tile+1)
  observe(g,0)
  g.relations[1][0]=g.relations[0][1]='war'
  const held=fieldRatings(defender,g.players[1],g.units,city)
  assert.equal(held.attack,6)
  assert.equal(held.bonuses.fort,7)
  assert.equal(held.bonuses.support,3)
  assert.ok(held.bonuses.city>=5)
  assert.equal(held.defense,6+7+3+held.bonuses.city)
  const preview=battleForecast(project(g,0),attacker.id,tile)!
  assert.equal(preview.attack,22)
  assert.ok(preview.defense[0]<=held.defense&&held.defense<=preview.defense[1])
  const loss=battleDamage(preview.attack,held.defense)
  const next=applyCommand(g,0,{type:'move',unit:attacker.id,tile})
  assert.equal(next.units.find(u=>u.id===attacker.id)!.hp,100-loss.taken)
  assert.equal(next.units.find(u=>u.id===defender.id)!.hp,100-loss.dealt)
})
