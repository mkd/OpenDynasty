// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import { flightScenes,flightTitles,orbitPanel } from '../src/earth/flight.ts'
import { createGame, project } from '../src/earth/engine.ts'
import { setLanguage } from '../src/earth/i18n.ts'

test('the shipyard only lights completed local modules on a modern or legacy world',()=>{
  for(const modern of [false,true]) {
    const g=createGame(['finland','egypt'],0,undefined,'easy',false,modern)
    g.players[1].projects=['reactor','orbit','habitat']
    assert.equal(orbitPanel(project(g,0)),'')
    g.players[0].techs.push('flight')
    assert.match(orbitPanel(project(g,0)),/0 \/ 4/)
    g.players[0].projects=['orbit','habitat']
    const chart=orbitPanel(project(g,0))
    assert.match(chart,/2 \/ 4/)
    assert.match(chart,/Orbital shipyard · Living habitat/)
    assert.match(chart,/opacity="0[.]15"><g class="od-reactor"/)
    assert.match(chart,/opacity="1"><g class="od-habitat"/)
    assert.doesNotMatch(chart,/Fusion core/)
  }
})

test('the three original flight scenes include no external assets, use a faction accent and share translated headings',()=>{
  const scenes=flightScenes.map(draw=>draw('#78caff'))
  for(const svg of scenes) {
    assert.match(svg,/^<svg/)
    assert.doesNotMatch(svg,/href|NaN|undefined|<image|<script/)
    assert.match(svg,/#78caff/)
    for(const match of svg.matchAll(/url\(#(\w+)\)/g)) assert.ok(svg.includes('id="'+match[1]+'"'))
  }
  assert.match(scenes[0],/od-ascent/)
  assert.match(scenes[1],/od-dock/)
  assert.match(scenes[2],/od-descend/)
  setLanguage('es')
  try {assert.deepEqual(flightTitles(),['Despegue','Montaje orbital','Aterrizaje en Marte'])}
  finally {setLanguage('en')}
})
