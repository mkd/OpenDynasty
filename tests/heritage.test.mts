// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import {applyCommand,createGame,project} from '../src/earth/engine.ts'
import {news} from '../src/earth/state.ts'
import {production,techs,year} from '../src/earth/content.ts'
import {migrateGame} from '../src/earth/migration.ts'
import {withWorld} from '../src/earth/geography.ts'
test('a founding landmark survives 400 reports with no hindsight or rival timeline',()=>withWorld(17,()=>{
  const seeded=createGame(['finland'],1,17,'normal',true,true)
  const g=applyCommand(seeded,0,{type:'found',unit:1,name:'First Port'})
  const start=structuredClone(project(g,0).self.history![0])
  assert.equal(start.landmark,'harbor')
  assert.equal(start.district?.length,6)
  g.cities[0].name='Later Port'
  for(let i=0;i<400;i++) news(g,0,'Later message '+i,undefined,'trade')
  const loaded=migrateGame(JSON.parse(JSON.stringify(g)))
  const v=project(loaded,0)
  assert.equal(v.self.news.length,80)
  assert.equal(v.self.history!.length,384)
  assert.deepEqual(v.self.history![0],start)
  assert.equal(project(loaded,1).self.history,undefined)
  assert.ok(!('history' in project(loaded,1).players[0]))
},2))
test('simultaneous launches are explained without revealing other cities or science banks',()=>{
  let g=createGame(['finland','egypt'],0,undefined,'normal',false,true)
  for(const i of [0,1]){
    g=applyCommand(g,i,{type:'found',unit:g.units.find(u=>u.owner===i&&u.kind==='settler')!.id})
    const p=g.players[i],c=g.cities[i]
    p.techs=Object.keys(techs)
    p.projects=['orbit','reactor']
    c.building='habitat';c.production=production.habitat.cost
  }
  const end=()=>{for(const i of [0,1])g=applyCommand(g,i,{type:'end'})}
  end()
  for(const i of [0,1]){
    const v=project(g,i)
    assert.deepEqual(v.milestones,project(g,1-i).milestones)
    assert.ok(v.self.history?.some(e=>e.key==='finalRace'))
    assert.equal('science' in v.players[1-i],false)
    g.cities[i].building='colony';g.cities[i].production=production.colony.cost
  }
  g.players[1].science=3000
  end()
  assert.equal(g.winner,1)
  assert.match(g.reason,/science reserve/)
  for(const p of g.players)assert.equal(p.history!.at(-1)?.key,'victory')
})
test('alternate history skips year zero',()=>{
  assert.equal(year(100),'100 BC')
  assert.equal(year(101),'1 AD')
})
