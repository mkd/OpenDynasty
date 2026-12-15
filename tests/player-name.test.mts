// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nameForm, nameButton, playerField, rosterLabel } from '../src/earth/player-label.ts'
import { createGame, project } from '../src/earth/engine.ts'
import { setLanguage,term } from '../src/earth/i18n.ts'
import { playerName,playerNameError } from '../src/earth/player-name.ts'
import './ignore-css.mts'
const { council,dateCard }=await import('../src/earth/council.ts')

test('player aliases are optional, single-line, normalized and language-independent',()=>{
  assert.equal(playerName("  Inés   de la Pen\u0303a  "),"Inés de la Peña")
  assert.equal(playerName("O'Neil & 李"),"O'Neil & 李")
  assert.equal(playerName("שמואל"),"שמואל")
  assert.equal(playerName("  "),'')
  assert.equal(playerName("名".repeat(24)),"名".repeat(24))
  for(const name of [23,[],null,undefined,{},'<p>','x\ny','\u200babc','bad\u202ename','---','名'.repeat(25)])
    assert.equal(playerName(name),null)
})

test('rulers are escaped, never translated or mapped to the wrong civilization',()=>{
  const seats=[
    {user:'A',displayName:'Library',civ:'spain'},
    {user:'B',displayName:'J & K',civ:'finland'},
    {user:'C',displayName:'LIBRARY',civ:'china'}
  ]
  const v=project(createGame(['finland','spain','china'],0),0)
  try {
    setLanguage('es')
    assert.match(playerField('J & K'),/J &amp; K/)
    assert.match(nameForm(seats[0]),/Nombre de jugador/)
    assert.match(nameButton(seats[0]),/Cambiar nombre de jugador/)
    assert.match(rosterLabel(seats,seats[0]),/Library<\/bdi> · 1/)
    assert.match(rosterLabel(seats,seats[2]),/LIBRARY<\/bdi> · 3/)
    assert.equal(rosterLabel(seats,seats[1]),'<bdi>J &amp; K</bdi>')
    assert.match(term(playerNameError),/24 letras/)
    assert.match(dateCard(v,'J & K'),/J &amp; K/)
    const html=council(v,{section:'world',tile:0,unit:null,route:false},[],'',seats)
    assert.match(html,/J &amp; K<\/bdi> · Tú/)
    assert.match(html,/Library<\/bdi>/)
    assert.doesNotMatch(html,/Biblioteca<\/bdi>/)
  } finally {setLanguage('en')}
})
