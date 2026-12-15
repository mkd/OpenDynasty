// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { withWorld, riverTiles, neighbors, terrain } from '../src/earth/geography.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { resourceAt } from '../src/earth/resources.ts'
import { siteError } from '../src/earth/rules.ts'
import { previewRoute } from '../src/earth/route.ts'

const frontier=(seed=17)=>createGame(['finland'],1,seed,'normal',true)
const end={type:'end'} as const

test('old saves keep their original rules and unsupported pins fail before taking orders',()=>{
  for(const seed of [undefined,17]) {
    const current=createGame(['finland'],1,seed), old=structuredClone(current)
    delete old.rulesVersion
    delete old.mapVersion
    assert.ok(!current.frontier)
    assert.deepEqual(project(migrateGame(old),0),project(current,0))
    assert.deepEqual(project(applyCommand(old,0,end),0),project(applyCommand(current,0,end),0))
    assert.throws(()=>applyCommand({...current,rulesVersion:'future'} as never,0,end),/Unsupported campaign/)
    assert.throws(()=>migrateGame({...current,mapVersion:'future'} as never),/Unsupported campaign/)
  }
  const game=frontier()
  assert.equal(game.rulesVersion,'frontier-v1')
  assert.throws(()=>project({...game,frontier:undefined},0),/Unsupported campaign/)
  game.frontier!.crossing++
  assert.throws(()=>migrateGame(game),/Unsupported campaign/)
})

test('the public sites are reproducible, while the other seat stays out of sight',()=>{
  assert.throws(()=>createGame(['finland'],1,undefined,'easy',true),/Living Frontiers/)
  assert.throws(()=>createGame(['finland','egypt'],0,17,'normal',true),/Living Frontiers/)
  assert.throws(()=>createGame(['finland'],2,17,'hard',true),/Living Frontiers/)
  const game=frontier(), v=project(game,0)
  assert.deepEqual(v.frontier,{crossing:125962,harbor:125236,inland:125238})
  assert.deepEqual(v,project(migrateGame(JSON.parse(JSON.stringify(game))),0))
  assert.ok(v.units.every(u=>u.owner===0))
  assert.equal(v.self.contacts.length,0)
  const {crossing,harbor,inland}=v.frontier!
  assert.equal(v.units[0].tile,harbor)
  withWorld(17,()=>{
    assert.ok(riverTiles.has(crossing))
    for(const tile of [harbor,inland]) assert.equal(siteError(tile,[]),'')
    assert.ok(neighbors(harbor).some(t=>terrain[t]==='coast'&&resourceAt(t)==='fish'))
    assert.ok(neighbors(inland).some(t=>resourceAt(t)==='stone'))
    assert.ok(previewRoute(v,v.units[0],inland)!.turns<=2)
  })
  let walk=applyCommand(game,0,{type:'goto',unit:1,tile:inland})
  for(let i=0;i<2;i++) walk=applyCommand(walk,0,end)
  assert.equal(walk.cities.filter(c=>c.owner===0).length,0)
  assert.equal(applyCommand(walk,0,{type:'found',unit:1}).cities.find(c=>c.owner===0)?.tile,inland)
  assert.equal(applyCommand(game,0,{type:'found',unit:1}).cities[0].tile,harbor)
})
