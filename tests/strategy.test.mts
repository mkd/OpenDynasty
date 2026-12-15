// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { coord, distance, neighbors, land, withWorld } from '../src/earth/geography.ts'
import { order } from '../src/earth/orders.ts'
import { runBot } from '../src/earth/rival.ts'
import { addUnit, createGame, observe, project } from '../src/earth/state.ts'
import { objective } from '../src/earth/strategy.ts'

const tile=coord(-97,40)
function base(modern=true) {
  const g=createGame(['egypt'],1,undefined,'normal',false,modern)
  g.units=[]
  order(g,1,{type:'found',unit:addUnit(g,1,'settler',tile).id})
  return g
}
test('visible threats become short-lived map observations, never a tracker for hidden units',()=>{
  const g=base()
  const scout=addUnit(g,1,'explorer',tile+6)
  const foe=addUnit(g,0,'warrior',tile+7)
  const guard=addUnit(g,1,'warrior',tile)
  observe(g,1)
  order(g,1,{type:'diplomacy',choice:'war',player:0})
  runBot(g,1)
  const mark={kind:'intercept',owner:0,tile:tile+7,until:4}
  assert.deepEqual(g.players[1].objective,mark)
  assert.equal(guard.tile,tile+1)
  assert.equal('objective' in project(g,0).players[1],false)
  scout.tile=tile
  for(const hidden of [tile+15,tile-15]) {
    const branch=structuredClone(g)
    branch.units.find(x=>x.id===foe.id)!.tile=hidden
    branch.turn=2
    runBot(branch,1)
    assert.deepEqual(branch.players[1].objective,mark)
    assert.equal(branch.units.find(x=>x.id===guard.id)!.tile,tile+2)
    branch.turn=4
    assert.equal(objective(project(branch,1),5)?.kind,'defend')
    branch.turn=3
    branch.units.find(x=>x.id===scout.id)!.tile=tile+7
    assert.equal(objective(project(branch,1),5)?.kind,'defend')
  }
  g.relations[1][0]='peace'
  assert.equal(objective(project(g,1),5)?.kind,'defend')
})
test('a rival approaches an occupied fair, then withdraws on signing instead of pressing the advance',()=>{
  const g=createGame(['egypt'],1,17,'normal',true,true)
  withWorld(17,()=>{
    const fair=g.frontier!.crossing
    const ours=g.units.find(x=>x.owner===0&&x.kind==='warrior')!
    const their=g.units.find(x=>x.owner===1&&x.kind==='warrior')!
    ours.tile=fair
    const initial=distance(their.tile,fair)
    g.players[0].contacts=[1]
    g.players[1].contacts=[0]
    // The guard is visible to the rival from a nearby explorer.
    g.units.find(x=>x.owner===1&&x.kind==='explorer')!.tile=neighbors(fair).find(land)!
    runBot(g,1)
    const capital=g.cities[0].tile
    assert.equal(g.players[1].objective?.kind,'crossing')
    assert.ok(distance(their.tile,fair)<initial)
    while(distance(their.tile,fair)>1) {
      their.moves=2
      const gap=distance(their.tile,fair)
      runBot(g,1)
      assert.ok(distance(their.tile,fair)<gap)
    }
    const before=distance(their.tile,capital)
    ours.tile=g.frontier!.harbor
    order(g,0,{type:'diplomacy',choice:'offer',player:1})
    their.moves=2
    runBot(g,1)
    assert.equal(g.relations[1][0],'allied')
    assert.equal(g.players[1].objective?.kind,'withdraw')
    assert.ok(distance(their.tile,capital)<before)
  },2)
})
test('an expansion escort gives way to launch defense and then to an immediate threat',()=>{
  const g=base(),p=g.players[1]
  const settler=addUnit(g,1,'settler',tile+1)
  settler.target=tile+4
  assert.deepEqual(objective(project(g,1),5),{kind:'settle',tile:tile+4,until:2})
  p.era=4
  g.cities.push({...g.cities[0],id:g.nextId++,population:12,tile:tile+5,buildings:['factory']})
  assert.deepEqual(objective(project(g,1),5),{kind:'mars',tile:tile+5,until:2})
  addUnit(g,0,'warrior',tile-2)
  g.relations[1][0]='war'
  assert.equal(objective(project(g,1),5)?.kind,'intercept')
  const legacy=base(false)
  runBot(legacy,1)
  assert.ok(!('objective' in legacy.players[1]))
})
