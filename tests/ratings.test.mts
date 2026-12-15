// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { coord } from '../src/earth/geography.ts'
import { addUnit,observe } from '../src/earth/state.ts'
import { battleDamage,battleForecast } from '../src/earth/battle.ts'
import { attackAt,fieldRatings,unitRatings } from '../src/earth/rules.ts'
import { setLanguage } from '../src/earth/i18n.ts'
import { hoverDetails } from '../src/earth/hover.ts'
import { unitRow } from '../src/earth/unitlist.ts'
import { ratingPanel,triplet } from '../src/earth/ratings.ts'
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

test('cards distinguish full moves, real defense, and public enemy designs in both languages',t=>{
  const v=project(createGame(['egypt','finland'],0),0)
  const u=v.units.find(x=>x.kind==='warrior')!
  assert.equal(triplet(unitRatings('explorer')),'0/3/3')
  assert.equal(triplet(unitRatings('worker')),'0/1/2')
  assert.ok(ratingPanel(v,u).includes('8/8/2'))
  u.stance='fortified'
  u.moves=.5
  const hover=()=>hoverDetails(v,u.tile,u.id)!.html
  assert.ok(ratingPanel(v,u).includes('Defense includes Fortified +3'))
  assert.ok(ratingPanel(v,{...u,kind:'catapult'}).includes('Attack vs garrison 22 (+6)'))
  for(const card of [hover(),unitRow(v,u)]) {
    assert.ok(card.includes('8/11/2'))
    assert.ok(card.includes('Attack 8, defense 11, moves per turn 2'))
    assert.ok(card.includes('0.5 / 2'))
  }
  t.after(()=>setLanguage('en'))
  setLanguage('es')
  assert.ok(hover().includes('Ataque / Defensa / Movimientos'))
  assert.ok(unitRow(v,u).includes('Ataque 8, defensa 11, movimientos por turno 2'))
  u.owner=1
  assert.ok(hover().includes('Base · Ataque'))
  assert.ok(hover().includes('8/8/2'))
  assert.ok(!hover().includes('8/11/2'))
})
