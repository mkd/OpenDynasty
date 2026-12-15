// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { withWorld } from '../src/earth/geography.ts'
import { order } from '../src/earth/orders.ts'
import { runBot } from '../src/earth/rival.ts'
import { createGame } from '../src/earth/state.ts'

function choose(civ:string,seat:number,modern:boolean) {
  const g=createGame([civ],1,17,'normal',true,modern)
  if(seat===1) {
    g.players[0].civ=g.players[1].civ
    g.players[1].civ=civ
  }
  g.players[0].bot=seat===0
  g.players[1].bot=seat===1
  const p=g.players[seat]
  withWorld(17,()=>{
    order(g,seat,{type:'found',unit:g.units.find(u=>u.owner===seat&&u.kind==='settler')!.id})
    p.techs=['lore']
    p.faith=25
    runBot(g,seat)
  },2)
  assert.equal(p.faith,0)
  return p.religion
}

test('modern frontiers choose a complementary faith independent of the seat',()=>{
  for(const seat of [0,1]) {
    assert.equal(choose('rome',seat,true),'The Open Sky')
    assert.equal(choose('egypt',seat,true),'Keepers of the Flame')
  }
  assert.equal(choose('egypt',0,false),'River Covenant')
  assert.equal(choose('egypt',1,false),'Keepers of the Flame')
})
