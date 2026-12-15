// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import './ignore-css.mts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { setLanguage } from '../src/earth/i18n.ts'
import { prefs } from '../src/earth/preferences.ts'
import { displayDate, duration, turnDate } from '../src/earth/calendar.ts'
const {dateCard}=await import('../src/earth/council.ts')

test('turn and era lead the localized header across the BC to AD boundary',()=>{
  const v=project(createGame(['finland'],1,17,'normal',true,true),0)
  const before=structuredClone(v)
  try {
    assert.equal(turnDate(100),'Turn 100 · 100 BC')
    assert.equal(turnDate(101),'Turn 101 · 1 AD')
    assert.equal(turnDate(102),'Turn 102 · 101 AD')
    assert.equal(duration(1),'1 turn · 100 years')
    assert.match(dateCard(v),/Turn 1[\s\S]*First settlements<\/b><small>10,000 BC/)
    setLanguage('es')
    assert.equal(turnDate(100),'Turno 100 · 100 a. C.')
    assert.equal(turnDate(101),'Turno 101 · 1 d. C.')
    assert.match(dateCard(v),/Turno 1[\s\S]*Primeros asentamientos<\/b><small>10.000 a. C.[\s\S]*Agricultura/)
    prefs.calendar=false
    assert.equal(duration(2),'2 turnos')
    assert.equal(displayDate(100),'Turno 100')
    assert.equal(turnDate(101),'Turno 101')
    assert.doesNotMatch(dateCard(v),/a\. C\./)
    assert.deepEqual(v,before)
  } finally {setLanguage('en');prefs.calendar=true}
})

for(const frontier of [false,true]) test((frontier?'Frontiers':'Earth')+' plays to the same outcome with or without dates',t=>{
  function play(show:boolean) {
    prefs.calendar=show
    let game=createGame(['finland'],1,frontier?17:undefined,'normal',frontier,true)
    game=applyCommand(game,0,{type:'found',unit:1})
    let orders=0
    while(game.winner===null&&orders<350) {
      const header=dateCard(project(game,0))
      assert.equal(header.includes(' BC')||header.includes(' AD'),show)
      game=applyCommand(game,0,{type:'end'})
      orders++
    }
    assert.notEqual(game.winner,null)
    return {orders,game}
  }
  try {
    const dated=play(true),undated=play(false)
    t.diagnostic(JSON.stringify({withDates:dated.orders,withoutDates:undated.orders}))
    assert.equal(dated.orders,undated.orders)
    assert.deepEqual(dated.game,undated.game)
  } finally {prefs.calendar=true}
})
