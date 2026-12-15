// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { governorPanel, planner, queueHeading } from '../src/earth/cityplans.ts'
import { setLanguage } from '../src/earth/i18n.ts'
import { cityResources } from '../src/earth/resources.ts'
import './ignore-css.mts'
const { district }=await import('../src/earth/resourceui.ts')

const home=(modern=true)=>applyCommand(createGame(['egypt','japan'],0,undefined,'normal',false,modern),
  0,{type:'found',unit:1,name:'Hill & Vale'})

test('the city planner explains locked items, active orders and per-city skips',()=>{
  const g=home()
  const v=project(g,0),city=v.cities[0]
  assert.match(governorPanel(v,city),/Governor priority/)
  const html=planner(v,city,{plan:1,planName:'A & "B"'},true)
  assert.match(html,/Hill &amp; Vale/)
  assert.match(html,/A &amp; &quot;B&quot;/)
  assert.match(html,/Skip Library · Requires Writing/)
  assert.match(html,/data-city-ui="apply-plan" disabled/)
  assert.match(queueHeading(v,city,false),/queue-mode[^>]+disabled/)
  g.players[0].techs=['farming','writing']
  city.queue=['worker','worker','walls']
  assert.match(queueHeading(v,city,false),/Remove Worker 2/)
  assert.match(queueHeading(v,city,false),/queue-mode[^>]+disabled/)
  setLanguage('es')
  try {
    assert.match(governorPanel(v,city),/Prioridad del gobernador/)
    assert.match(planner(v,city,{},true),/Hill &amp; Vale/)
  } finally {setLanguage('en')}
})

test('only available resources are pinnable and current orders include projected dates',()=>{
  const g=home(), city=g.cities[0]
  const stone=cityResources(city,g.players[0]).deposits.find(d=>d.id==='stone')!
  const panel=()=>district(project(g,0),city,true,true)
  assert.doesNotMatch(panel(),/aria-label="Pin Stone/)
  g.players[0].techs=['stone','farming']
  assert.match(panel(),/aria-label="Pin Stone/)
  assert.match(panel(),/Growth · [^<]+ BC/)
  assert.match(panel(),/Turquoise marks/)
  city.pin=stone.tile
  assert.match(panel(),/aria-label="Unpin Stone/)
  const legacy=project(home(false),0)
  assert.equal(governorPanel(legacy,legacy.cities[0]),'')
  assert.equal(planner(legacy,legacy.cities[0],{},true),'')
  assert.doesNotMatch(district(legacy,legacy.cities[0],true,true),/data-city-ui="pin/)
})
