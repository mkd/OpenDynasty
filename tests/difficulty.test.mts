// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { civs, techs } from '../src/earth/content.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { runBot } from '../src/earth/rival.ts'
import { rushCost } from '../src/earth/rules.ts'
import { difficulties, type Difficulty } from '../src/earth/types.ts'

const end={type:'end'} as const
const capital={type:'found',unit:1} as const

test('16 seats support humans and bots, checked before a campaign starts',()=>{
  const roster=Object.keys(civs)
  assert.equal(createGame(roster.slice(0,16),0).players.length,16)
  assert.throws(()=>createGame(roster.slice(0,16),1))
  assert.throws(()=>createGame(['egypt'],15.5))
  for(const level of ['master','',null,false,2,{}])
    assert.throws(()=>createGame(['egypt'],2,undefined,level as Difficulty),/Easy, Normal or Hard/)
  for(const seed of [undefined,77]) {
    const g=createGame(['egypt'],15,seed,'hard')
    assert.equal(g.players.filter(p=>p.bot).length,15)
    assert.equal(new Set(g.players.map(p=>p.civ)).size,16)
    assert.equal(new Set(g.units.map(u=>u.tile)).size,64)
    const settled=applyCommand(applyCommand(g,0,capital),0,end)
    assert.equal(new Set(settled.cities.map(c=>c.owner)).size,16)
    assert.equal(project(settled,0).difficulty,'hard')
  }
})

test('difficulty changes decisions only, and older games play as Normal',()=>{
  const start=createGame(['egypt'],3)
  for(const level of difficulties)
    assert.deepEqual(createGame(['egypt'],3,undefined,level),{...start,difficulty:level})
  const legacy=structuredClone(start)
  delete legacy.difficulty
  assert.deepEqual(project(legacy,0),project(start,0))
  const next=applyCommand(legacy,0,end)
  assert.deepEqual({...next,difficulty:'normal'},applyCommand(start,0,end))
})

test('Hard spends real treasury on settlers and cannot buy what it cannot afford',()=>{
  const g=applyCommand(createGame(['rome','japan'],0,undefined,'hard'),0,capital)
  const p=g.players[0], city=g.cities[0]
  p.bot=true
  city.population=2
  city.production=3
  const cost=rushCost(city,'settler')!
  for(const gold of [cost-1,cost,100]) {
    const game=structuredClone(g)
    game.players[0].gold=gold
    runBot(game,0)
    assert.equal(game.cities[0].building,'settler')
    assert.equal(game.players[0].gold,gold<cost?gold:gold-cost)
    assert.equal(!!game.cities[0].purchased,gold>=cost)
  }
})

test('opening strategies differ, but reloading and replaying each level is deterministic',()=>{
  const counts=difficulties.map(level=>{
    let g=applyCommand(createGame(['finland'],3,17,level),0,capital)
    while(g.turn<50) g=applyCommand(g,0,end)
    assert.equal(project(g,0).difficulty,level)
    assert.deepEqual(applyCommand(JSON.parse(JSON.stringify(g)),0,end),applyCommand(g,0,end))
    return g.cities.filter(c=>c.owner!==0).length
  })
  assert.ok(counts[0]<counts[1] && counts[1]<counts[2],counts.join(', '))
})

test('Easy keeps peace when an expansionist rival would contest a visible border',()=>{
  const base=applyCommand(createGame(['egypt','japan'],0),0,capital)
  const capitalCity=base.cities[0]
  base.turn=23
  base.players[0].bot=true
  base.players[0].contacts.push(1)
  base.players[1].contacts.push(0)
  for(const delta of [-6,-3,3]) {
    const owner=delta<0?0:1
    base.cities.push({...capitalCity,id:base.nextId++,tile:capitalCity.tile+delta,owner,founder:owner})
  }
  for(const level of difficulties) {
    const g=structuredClone(base)
    g.difficulty=level
    runBot(g,0)
    assert.equal(g.relations[0][1],level==='easy'?'peace':'war')
  }
})

test('Hard chooses the strongest industrial city for its shipyard without purchasing a project',()=>{
  const g=applyCommand(createGame(['egypt','japan'],0,undefined,'hard'),0,capital)
  const p=g.players[0]
  p.bot=true
  p.gold=9999
  p.techs=Object.keys(techs).filter(t=>!['fusion','ecology','mars'].includes(t))
  const city=g.cities[0]
  const industrial={...city,id:g.nextId++,tile:city.tile+3,population:11,buildings:['factory']}
  g.cities.push(industrial)
  const library=rushCost(city,'library')!
  runBot(g,0)
  assert.equal(industrial.building,'orbit')
  assert.equal(industrial.production,0)
  assert.equal(city.building,'library')
  assert.equal(p.gold,9999-library)
})
