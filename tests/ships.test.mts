// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { origin } from '../src/earth/geography.ts'
import { setLanguage } from '../src/earth/i18n.ts'
import { forecast } from '../src/earth/forecast.ts'
import './ignore-css.mts'
const { catalogue }=await import('../src/earth/city.ts')

test('Trireme remains discoverable while locked and Ships points to an eligible port',()=>{
  const g=applyCommand(createGame(['egypt','japan'],0,undefined,'normal',false,'living'),0,{type:'found',unit:1})
  const c=g.cities[0]
  const html=(filter:'all'|'sea',city=c)=>{
    const v=project(g,0)
    return catalogue(v,city,filter,forecast(v,city),false)
  }
  assert.match(html('all'),/choose:trireme"[^>]+disabled/)
  assert.match(html('sea'),/Requires Sailing/)
  assert.doesNotMatch(html('sea'),/choose:warrior/)
  g.players[0].techs=['pottery','sailing']
  assert.match(html('all'),/No adjacent water for a harbor/)
  assert.match(html('sea'),/choose:trireme"[^>]+disabled/)
  const port={...c,id:g.nextId++,tile:origin('finland'),name:'A & B'}
  g.cities.push(port)
  assert.ok(html('sea').includes('data-city-ui="port:'+port.id+'"'))
  assert.match(html('sea'),/A &amp; B/)
  assert.match(html('sea',port),/Ships start in the garrison/)
  assert.match(html('all',port),/choose:trireme" aria-pressed="false">/)
  try {
    setLanguage('es')
    assert.match(html('sea'),/Trirreme/)
    assert.match(html('sea'),/Barcos/)
    assert.match(html('sea'),/La ciudad no está junto al agua/)
  } finally {setLanguage('en')}
})
