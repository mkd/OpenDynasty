// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createGame, applyCommand, project} from '../src/earth/engine.ts'
import {news} from '../src/earth/state.ts'
import {eventHighlights, freshEvents} from '../src/earth/events.ts'
import {land,neighbors} from '../src/earth/geography.ts'

test('two battles and a discovery survive one poll without replay or foreign events',()=>{
  const g=createGame(['egypt','japan'],0)
  const before=project(g,0), enemy=project(g,1)
  const tile=g.units[0].tile
  news(g,0,'Clash',tile,'battle',1)
  news(g,0,'Agriculture',undefined,'discovery')
  news(g,0,'Attack',tile,'defend',1)
  const now=project(JSON.parse(JSON.stringify(g)),0)
  const list=freshEvents(before,now)
  assert.deepEqual(list.map(n=>n.kind),['battle','discovery','defend'])
  assert.deepEqual(eventHighlights(list).map(n=>n.kind),['defend','battle','discovery'])
  assert.equal(new Set(list.map(n=>n.id)).size,3)
  assert.deepEqual(freshEvents(now,now),[])
  assert.deepEqual(freshEvents(undefined,now),[])
  assert.deepEqual(freshEvents(enemy,project(g,1)),[])
  assert.deepEqual(freshEvents(enemy,now),[])
  assert.deepEqual(project(g,1).self.news,enemy.self.news)
})

test('old reports keep their text and the last serial survives 80-entry rollover',()=>{
  const g=createGame(['egypt','japan'],0)
  g.players[0].news=[{turn:1,text:'Saved before 0.9'}]
  const before=project(structuredClone(g),0)
  news(g,0,'A')
  assert.equal(freshEvents(before,project(g,0))[0].id,1)
  for(let n=0;n<100;n++) news(g,0,'News '+n)
  const current=project(structuredClone(g),0)
  assert.equal(current.self.news.length,80)
  news(g,0,'A final event')
  assert.deepEqual(freshEvents(current,project(g,0)).map(e=>e.id),[102])
})

test('only the owner gets the traveled path and arrival notification',()=>{
  const g=createGame(['egypt','japan'],0)
  const scout=g.units[2], from=scout.tile
  const to=neighbors(from).find(i=>land(i)&&!g.units.some(u=>u.tile===i))!
  const before=project(g,0)
  const moved=applyCommand(g,0,{type:'goto',unit:scout.id,tile:to})
  const own=project(moved,0)
  assert.deepEqual(own.units.find(u=>u.id===scout.id)?.trail,[from,to])
  const event=freshEvents(before,own).find(n=>n.kind==='arrival')
  assert.equal(event?.unit,scout.id)
  assert.equal(event?.tile,to)
  moved.units.find(u=>u.owner===1)!.tile=from
  const other=project(moved,1).units.find(u=>u.id===scout.id)
  assert.ok(other)
  assert.equal(other.trail,undefined)
  const next=applyCommand(moved,0,{type:'end'})
  assert.equal(next.units.find(u=>u.id===scout.id)?.trail,undefined)
})
