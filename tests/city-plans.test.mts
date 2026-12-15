// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { coord } from '../src/earth/geography.ts'
import { addUnit } from '../src/earth/state.ts'
import { currentBuild } from '../src/earth/rules.ts'
import { planPreview, plans } from '../src/earth/plans.ts'
import type { Game } from '../src/earth/types.ts'
const start=coord(-97,40)
const order=(g:Game,c:unknown)=>applyCommand(g,0,c)
const round=(g:Game)=>applyCommand(order(g,{type:'end'}),1,{type:'end'})

function game(count=1) {
  let g=createGame(['egypt','japan'],0,undefined,'normal',false,true)
  for(let n=0;n<count;n++) {
    const unit=addUnit(g,0,'settler',start+n*3)
    g=order(g,{type:'found',unit:unit.id})
  }
  g.players[0].techs=['farming','writing','stone','steam','flight']
  return g
}

test('mandates diverge on the same position, resume after a manual order and stay private',()=>{
  let g=game()
  const city=g.cities[0].id
  for(const [choice,expected] of [['growth','granary'],['learning','library'],['industry','factory']]) {
    g=order(g,{type:'mandate',city,choice})
    assert.equal(currentBuild(g.cities[0],g.players[0]),expected)
  }
  g=order(g,{type:'build',city,choice:'worker'})
  g=order(g,{type:'rush',city})
  g=round(g)
  assert.equal(currentBuild(g.cities[0],g.players[0]),'factory')
  g=order(g,{type:'queue',city,choice:'worker'})
  addUnit(g,1,'explorer',start+1)
  const foreign=project(g,1).cities.find(c=>c.id===city)!
  assert.ok(!('queue' in foreign)&&!('mandate' in foreign))
  assert.throws(()=>applyCommand(g,1,{type:'queue',city,choice:'warrior'}))
  assert.throws(()=>order(g,{type:'mandate',city,choice:'constructor'}))
})

test('ten-city preview, batch skips, project reservations and funded refunds match the committed state',()=>{
  let g=game(10)
  const ids=g.cities.map(c=>c.id),city=ids[0]
  g.cities[0].buildings=['granary']
  g=order(g,{type:'build',city,choice:'worker'})
  g=order(g,{type:'rush',city})
  const items=['granary','library','university','orbit']
  const rows=planPreview(project(g,0),ids,items)
  assert.equal(rows.length,10)
  assert.deepEqual(rows[0].items,['library','orbit'])
  assert.deepEqual(rows[0].skips.map(s=>s.reason),['Complete','Requires Scholasticism'])
  for(const row of rows.slice(1)) assert.deepEqual(row.skips.map(s=>s.reason),['Requires Scholasticism','Under construction elsewhere'])
  const applied=order(g,{type:'applyPlan',items,cities:ids})
  assert.equal(applied.players[0].gold,100)
  for(const [i,town] of applied.cities.entries()) assert.deepEqual([town.building,...town.queue??[]],rows[i].items)
  assert.throws(()=>order(applied,{type:'build',city:ids[1],choice:'orbit'}),/elsewhere/)
  assert.throws(()=>order(applied,{type:'applyPlan',items,cities:[city,city]}))
  assert.throws(()=>order(applied,{type:'applyPlan',items,cities:[city,-1]}))
  assert.throws(()=>order(applied,{type:'applyPlan',items:['constructor'],cities:ids}))
  assert.throws(()=>order(applied,{type:'applyPlan',items:['university'],cities:ids}))
  assert.deepEqual(order(applied,{type:'applyPlan',items,cities:ids}).players[0].gold,100)
})

test('finite queues follow purchase and save rules and resume automation after the last item',()=>{
  let g=game()
  const city=g.cities[0].id
  g=order(g,{type:'build',city,choice:'warrior'})
  for(const choice of ['library','worker','worker']) g=order(g,{type:'queue',city,choice})
  assert.throws(()=>order(g,{type:'queue',city,choice:'worker'}),/full/)
  g=order(g,{type:'dequeue',city,index:2})
  assert.throws(()=>order(g,{type:'queue',city,choice:'library'}),/scheduled/)
  g=order(g,{type:'savePlan',city,name:'Outpost'})
  assert.deepEqual(plans(project(g,0)).at(-1),{name:'Outpost',items:['warrior','library','worker']})
  assert.ok(!JSON.stringify(project(g,1)).includes('Outpost'))
  g=order(g,{type:'forgetPlan',name:'Outpost'})
  assert.equal(g.players[0].plans!.length,0)
  g.players[0].gold=500
  for(const next of ['library','worker','governor']) {
    g=round(JSON.parse(JSON.stringify(order(g,{type:'rush',city}))))
    assert.equal(g.cities[0].building,next)
  }
  assert.ok(!g.cities[0].queue)
  assert.throws(()=>order(createGame(['egypt','japan'],0),{type:'mandate',city,choice:'growth'}),/new campaign/)
})
