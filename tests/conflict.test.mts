// SPDX-License-Identifier: AGPL-3.0-only
// Play ordinary orders on fresh second-ruleset worlds. No contact, offer,
// sight, treasury or opponent state is injected into the simulation.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { tradeIncome } from '../src/earth/trade.ts'
import { difficulties,type Command,type Game } from '../src/earth/types.ts'

const seeds=[17,37,739,113,2129,4507,6203,8123,9007,10039]
const play=(g:Game,c:Command)=>applyCommand(g,0,c)
const end=(g:Game)=>play(g,{type:'end'})
const treaty=(g:Game)=>play(g,{type:'diplomacy',player:1,choice:'offer'})
const reload=(g:Game)=>migrateGame(JSON.parse(JSON.stringify(g)))
function advance(g:Game,turn:number) {
  while(g.turn<turn)g=end(g)
  return g
}

// From turn 4 on, compare a continuous game and a restored game. Compare
// serialized state to omit JS properties whose values are undefined.
function holdFair(g:Game) {
  let warned=false,war=false
  while(true) {
    if(g.trade?.warning!==undefined)warned=true
    if(g.relations[0][1]==='war'){
      assert.ok(warned,'A rival declaration requires a prior warning')
      war=true
    }
    if(g.turn>=20)break
    g=end(g)
  }
  return {warned,war,state:JSON.stringify(g)}
}

function breach(signed:Game) {
  let g=play(signed,{type:'diplomacy',player:1,choice:'war'})
  assert.equal(g.trade?.route?.status,'lost')
  assert.deepEqual([tradeIncome(g,0),tradeIncome(g,1)],[0,0])
  assert.equal(g.trade?.brokenUntil,signed.turn+5)
  assert.throws(()=>play(g,{type:'trade',choice:'offer',toll:1}),/Restore peace/)
  g=end(treaty(g))
  assert.equal(g.relations[0][1],'war')
  assert.match(g.trade?.reason??'',/promise was broken/)
  assert.throws(()=>treaty(g),/Wait until/)
  g=advance(g,signed.turn+5)
  g=end(treaty(g))
  assert.equal(g.relations[0][1],'peace')
  assert.equal(g.trade?.route?.status,'lost')
  assert.deepEqual(g.trade.route.earned,[2,1])
  return g
}

for(const level of difficulties)test('River Fair disputes and recovery on ten starts at '+level,t=>{
  const warnings:number[]=[],wars:number[]=[]
  for(const seed of seeds){
    const game=createGame(['finland'],1,seed,level,true,true)
    const base=play(play(game,{type:'found',unit:1}),{type:'auto',unit:2})
    const occupation=advance(play(base,{type:'goto',unit:4,tile:game.frontier!.crossing}),4)
    const result=holdFair(occupation)
    assert.deepEqual(holdFair(reload(occupation)),result,'Occupation replay, seed '+seed)
    if(result.warned)warnings.push(seed)
    if(result.war)wars.push(seed)

    let meeting=play(base,{type:'seek',unit:3})
    while(!project(meeting,0).trade?.offer&&meeting.turn<20)meeting=end(meeting)
    assert.equal(project(meeting,0).trade?.offer?.from,1)
    const paid=end(play(meeting,{type:'trade',choice:'accept'}))
    assert.deepEqual(paid.trade?.route?.earned,[2,1])

    // Compare both responses to an offer on the exact same first receipt.
    const restored=breach(paid)
    assert.equal(JSON.stringify(breach(reload(paid))),JSON.stringify(restored),'Treaty replay, seed '+seed)
    const partner=advance(treaty(paid),restored.turn)
    assert.equal(partner.relations[0][1],'allied')
    assert.deepEqual(partner.trade?.route?.earned,[14,7])
    const reopened=end(play(restored,{type:'trade',choice:'offer',toll:1}))
    assert.equal(reopened.trade?.route?.status,'open')
    assert.deepEqual(reopened.trade.history?.at(-1)?.earned,[2,1])
  }
  if(level==='easy')assert.equal(warnings.length,0)
  else assert.ok(warnings.length>0)
  if(level==='hard')assert.ok(wars.length>0)
  t.diagnostic(JSON.stringify({level,warnings,wars}))
})
