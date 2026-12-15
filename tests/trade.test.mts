// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { distance, land, withWorld } from '../src/earth/geography.ts'
import { runBot } from '../src/earth/rival.ts'
import { addUnit } from '../src/earth/state.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { checkTrade, recordTrade, tradeIncome, tradeOrder } from '../src/earth/trade.ts'
import type { Game } from '../src/earth/types.ts'

const end=(g:Game)=>applyCommand(g,0,{type:'end'})
const load=(g:Game)=>migrateGame(JSON.parse(JSON.stringify(g)))
function towns(inland=false) {
  const g=createGame(['finland'],1,17,'normal',true)
  if(inland) g.units[0].tile=g.frontier!.inland
  const started=end(applyCommand(g,0,{type:'found',unit:1,name:'River & Pine'}))
  started.players[0].contacts=[1]
  started.players[1].contacts=[0]
  return started
}
function deal(inland=false) {
  const g=applyCommand(towns(inland),0,{type:'trade',choice:'offer',toll:1})
  tradeOrder(g,1,{type:'trade',choice:'accept'})
  return g
}

test('River Fair needs contact, valid terms, a single offer and the other signature',()=>{
  const cmd={type:'trade',choice:'offer',toll:1}
  assert.throws(()=>applyCommand(createGame(['finland'],1,17),0,cmd),/Living Frontiers/)
  const g=towns()
  assert.throws(()=>applyCommand(g,0,{...cmd,toll:-30}),/toll/)
  const pending=applyCommand(g,0,cmd)
  assert.throws(()=>applyCommand(pending,0,cmd),/one agreement/)
  assert.throws(()=>applyCommand(pending,0,{type:'trade',choice:'accept'}),/no offer/)
  assert.equal(tradeIncome(pending,0),0)
  g.players[0].contacts=[]
  assert.throws(()=>applyCommand(g,0,cmd),/contact/)
})

test('the fair pays both cities exactly once per harvest, expires and reverses the toll inland',()=>{
  for(const inland of [false,true]) {
    let g=deal(inland)
    const expected=inland?[1,2]:[2,1]
    const path=g.trade!.route!.path
    assert.ok(path.includes(g.frontier!.crossing))
    assert.equal(new Set(path).size,path.length)
    for(let i=1;i<=10;i++) {
      const current=g
      const quote=[0,1].map(s=>project(current,s))
      assert.deepEqual([tradeIncome(g,0),tradeIncome(g,1)],expected)
      g=end(load(current))
      for(const seat of [0,1]) {
        assert.equal(g.players[seat].gold-current.players[seat].gold,quote[seat].income.gold)
        assert.equal(g.trade!.route!.earned[seat],expected[seat]*i)
      }
      const retry=load(g)
      retry.turn--
      recordTrade(retry)
      assert.deepEqual(retry.trade,g.trade)
    }
    assert.equal(g.trade!.route!.status,'expired')
    assert.equal(tradeIncome(g,0),0)
    assert.equal(tradeIncome(g,1),0)
    const renewal=applyCommand(end(g),0,{type:'trade',choice:'accept'})
    assert.deepEqual(load(renewal).trade!.history![0],g.trade!.route)
    assert.deepEqual(renewal.trade!.route!.earned,[0,0])
  }
})

test('closing the pass pauses both payments, then a saved bypass keeps the original path',()=>{
  let g=end(deal())
  const original=g.trade!.route!.path
  g=applyCommand(g,0,{type:'trade',choice:'close'})
  assert.equal(tradeIncome(g,0),0)
  assert.equal(tradeIncome(g,1),0)
  assert.deepEqual(g.trade!.route!.earned,[2,1])
  g=end(g)
  assert.deepEqual(g.trade!.route!.earned,[2,1])
  g=load(applyCommand(g,0,{type:'trade',choice:'reroute'}))
  const route=project(g,0).trade!.route!
  assert.equal(route.status,'detour')
  assert.ok(!route.path.includes(g.frontier!.crossing))
  assert.deepEqual(route.originalPath,original)
  assert.equal(route.path[0],original[0])
  assert.equal(route.path.at(-1),original.at(-1))
  assert.ok(withWorld(g.mapSeed,()=>route.path.every(land),2))
  assert.ok(route.path.slice(1).every((t,i)=>distance(route.path[i],t)===1))
  assert.throws(()=>applyCommand(g,0,{type:'trade',choice:'reroute'}),/blocked/)
  assert.deepEqual(end(load(g)).trade!.route!.earned,[3,1])
})

test('war or an endpoint capture ends a contract immediately and keeps past receipts',()=>{
  const g=end(deal())
  const war=applyCommand(g,0,{type:'diplomacy',player:1,choice:'war'})
  assert.equal(war.trade!.route!.status,'lost')
  assert.equal(tradeIncome(war,0),0)
  g.cities[0].owner=1
  assert.equal(tradeIncome(g,0),0)
  checkTrade(g)
  assert.equal(g.trade!.route!.status,'lost')
  assert.deepEqual(g.trade!.route!.earned,[2,1])
})

test('the first meeting can lead to a fair, a counteroffer or a temporary refusal',()=>{
  let g=createGame(['finland'],1,17,'normal',true)
  g=applyCommand(g,0,{type:'found',unit:1})
  g=applyCommand(g,0,{type:'seek',unit:3})
  for(let turn=0;turn<20&&!g.trade?.offer;turn++) g=end(g)
  assert.equal(g.trade?.offer?.from,1)
  const refused=applyCommand(g,0,{type:'trade',choice:'decline'})
  assert.throws(()=>applyCommand(refused,0,{type:'trade',choice:'offer',toll:1}),/Wait until/)
  assert.equal(end(refused).trade?.offer,undefined)
  const open=applyCommand(g,0,{type:'trade',choice:'accept'})
  assert.equal(open.trade?.route?.status,'open')
  const ask=applyCommand(towns(true),0,{type:'trade',choice:'offer',toll:2})
  const reply=end(ask)
  assert.equal(reply.trade?.offer?.toll,1)
  assert.match(reply.trade!.reason!,/bypass/)
  assert.throws(()=>applyCommand(reply,0,{type:'trade',choice:'counter'}),/one counteroffer/)
  const fair=end(applyCommand(towns(true),0,{type:'trade',choice:'offer',toll:1}))
  assert.equal(fair.trade?.route?.status,'open')
  assert.match(fair.trade!.reason!,/Both cities benefit/)
})

test('the same alliance offer is accepted in peace and refused after a broken agreement',()=>{
  const send={type:'diplomacy',player:1,choice:'offer'}
  const accepted=end(applyCommand(deal(),0,send))
  assert.equal(accepted.relations[0][1],'allied')
  assert.match(accepted.trade!.reason!,/Alliance accepted/)
  const closed=applyCommand(deal(),0,{type:'trade',choice:'close'})
  const declined=end(applyCommand(closed,0,send))
  assert.equal(declined.relations[0][1],'peace')
  assert.match(declined.trade!.reason!,/promise was broken/)
  assert.throws(()=>applyCommand(declined,0,send),/Wait until/)
})

test('visible occupation triggers a warning before conflict on either side, except on Easy',()=>{
  for(const seat of [0,1]) for(const level of ['easy','normal','hard'] as const) {
    const g=towns()
    g.players[seat].bot=true
    g.players[1-seat].bot=false
    g.difficulty=level
    const fair=g.frontier!.crossing
    g.units=[]
    addUnit(g,1-seat,'warrior',fair)
    const observe=()=>withWorld(g.mapSeed,()=>runBot(g,seat),2)
    observe()
    assert.equal(g.trade?.warning,undefined,'An unseen guard cannot influence the rival')
    addUnit(g,seat,'worker',fair+1)
    g.trade!.promiseUntil=g.turn+2
    observe()
    assert.equal(g.trade!.warning,undefined,'Respect the recent peace promise')
    g.turn+=2
    observe()
    assert.equal(g.relations[seat][1-seat],'peace')
    assert.equal(g.trade!.warning,level==='easy'?undefined:g.turn+(level==='hard'?2:3))
    g.turn+=3
    observe()
    assert.equal(g.relations[seat][1-seat],level==='easy'?'peace':'war')
  }
})

test('map and World share the same actionable offer, costs and reroute history',async()=>{
  await import('./ignore-css.mts')
  const {council}=await import('../src/earth/council.ts')
  const g=towns()
  const pending=end(g)
  const render=(state:Game,section:'land'|'world')=>{
    const actions=[]
    const html=withWorld(state.mapSeed,()=>council(project(state,0),
      {tile:state.frontier!.crossing,unit:null,section,route:false},actions),2)
    return {html,actions}
  }
  for(const section of ['land','world'] as const) {
    const {html,actions}=render(pending,section)
    assert.match(html,/River &amp; Pine/)
    assert.match(html,/You \+2 gold · Rival \+1 per turn/)
    const sign=actions.find(a=>a.type==='trade'&&a.choice==='accept')
    const open=applyCommand(pending,0,sign)
    assert.match(render(open,section).html,/Lose 2 gold per turn/)
    const closed=applyCommand(open,0,{type:'trade',choice:'close'})
    assert.match(render(closed,section).html,/Reroute around the fair/)
    const detour=applyCommand(closed,0,{type:'trade',choice:'reroute'})
    assert.match(render(load(detour),section).html,/Original crossing/)
  }
})
