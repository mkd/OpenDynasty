// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { inWorld, worldContext, rivers, riverTiles, terrain, withWorld, world } from '../src/earth/geography.ts'
import { migrateGame } from '../src/earth/migration.ts'

test('all seats start with 100 gold on both maps, while existing treasuries survive loading',()=>{
  for(const seed of [undefined,17]) {
    const game=createGame(['rome','japan'],6,seed)
    assert.deepEqual(game.players.map(p=>p.gold),Array(8).fill(100))
  }
  const saved=createGame(['rome','japan'],2)
  const balances=[0,15,37,173]
  saved.players.forEach((p,i)=>{p.gold=balances[i]})
  const restored=migrateGame(JSON.parse(JSON.stringify(saved)))
  assert.deepEqual(restored.players.map(p=>p.gold),balances)
  assert.equal(project(restored,0).self.gold,0)
})

test('nested views, commands and failures restore every active map binding',()=>{
  const earth=world
  assert.equal(earth.seed,undefined)
  const check=(expected:typeof world)=>{
    assert.ok(world===expected && terrain===expected.terrain &&
      rivers===expected.rivers && riverTiles===expected.riverTiles)
  }
  const game=applyCommand(createGame(['rome'],1,17),0,{type:'found',unit:1})
  const view=project(game,0)
  check(earth)
  withWorld(3901,()=>{
    const outer=world
    assert.equal(outer.seed,3901)
    assert.deepEqual(project(game,0),view)
    check(outer)
    assert.throws(()=>applyCommand(game,0,{type:'found',unit:1}))
    check(outer)
    assert.throws(()=>project(game,99),/seat/)
    check(outer)
    assert.throws(()=>withWorld(17,()=>{
      assert.equal(world.seed,17)
      withWorld(undefined,()=>{
        check(earth)
        throw new Error('nested failure')
      })
    }),/nested failure/)
    check(outer)
  })
  check(earth)
})

test('jobs carry only frozen geography descriptors between synchronous stages',async()=>{
  const earth=world
  const context=worldContext(17,16)
  assert.ok(Object.isFrozen(context))
  assert.equal(Reflect.set(context,'seed',5),false)
  let ran=false
  assert.throws(()=>inWorld(context,async()=>{ran=true}),/synchronous/)
  assert.equal(ran,false)
  assert.throws(()=>inWorld(context,()=>Promise.resolve(1)),/synchronous/)
  assert.equal(world,earth)
  const windows=[context,worldContext(undefined,2),worldContext(17,2)]
  await Promise.all(windows.map(async job=>{
    const positions=inWorld(job,()=>world.starts.slice())
    for(let i=0;i<20;i++) {
      await Promise.resolve()
      assert.equal(world,earth)
      inWorld(job,()=>{
        assert.equal(world.seed,job.seed)
        assert.deepEqual(world.starts,positions)
      })
    }
  }))
  assert.equal(world,earth)
})
