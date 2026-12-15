// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { alliance,settleExchanges } from '../src/earth/commerce.ts'

function cities(){
  let g=createGame(['finland','egypt','japan'],0,undefined,'normal',false,true)
  for(const seat of [0,1,2]) {
    const unit=g.units.find(u=>u.kind==='settler'&&u.owner===seat)!
    g=applyCommand(g,seat,{type:'found',unit:unit.id})
    g.players[seat].contacts=[0,1,2].filter(n=>n!==seat)
  }
  return g
}
test('offers consume a slot, require mutual agreement and pay only the two partners',()=>{
  let g=cities()
  const [a,b]=g.cities
  const offer={type:'exchange',choice:'offer',city:a.id,player:1,cargo:'market'}
  const before=project(g,0).income.gold
  g=applyCommand(g,0,offer)
  const id=g.exchanges![0].id
  assert.equal(project(g,0).income.gold,before)
  assert.deepEqual(project(g,2).exchanges,[])
  assert.throws(()=>applyCommand(g,0,{...offer,player:2}),/slot/)
  assert.throws(()=>applyCommand(g,2,{type:'exchange',choice:'accept',id,city:b.id}),/available/)
  g=applyCommand(g,1,{type:'exchange',choice:'accept',id,city:b.id})
  assert.equal(project(g,0).income.gold,before+3)
  const buy={type:'exchange',choice:'invest',id}
  g=applyCommand(g,0,buy)
  assert.equal(g.players[0].gold,88)
  assert.throws(()=>applyCommand(g,0,buy),/depot/)
  assert.equal(project(g,0).income.gold,before+5)
  assert.equal(project(g,1).partnership!.trade.gold,3)
  const conflict=applyCommand(g,0,{type:'diplomacy',player:1,choice:'war'})
  assert.equal(conflict.exchanges!.length,0)
  assert.equal(project(conflict,0).income.gold,before)
  const lost=structuredClone(g)
  lost.cities[1].owner=2
  settleExchanges(lost)
  assert.equal(lost.exchanges!.length,0)
  for(const seat of [0,1]) assert.equal(project(lost,seat).partnership!.trade.gold,0)
  for(let turn=0;turn<16;turn++) for(const seat of [0,1,2])g=applyCommand(g,seat,{type:'end'})
  assert.equal(g.exchanges!.length,0)
  assert.throws(()=>applyCommand(g,0,offer),/break/)
})
test('new alliance research has a bounded rate and counts active partners once',()=>{
  assert.equal(alliance(101,1,0).science,11)
  assert.equal(alliance(100,2,2).science,19)
  assert.equal(alliance(100,15,3).science,31)
  assert.equal(alliance(100,15,3,'classic').science,150)
  assert.equal(alliance(100,15,3,'tiered').science,25)
})
test('classic saves reject new trade commands and keep their original projections',()=>{
  const g=createGame(['finland'],1)
  assert.equal(project(g,0).partnership,undefined)
  assert.throws(()=>applyCommand(g,0,{type:'exchange',choice:'invest',id:1}))
  assert.throws(()=>project({...g,modern:true},0),/Unsupported/)
})
