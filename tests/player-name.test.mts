// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { playerName } from '../src/earth/player-name.ts'

test('player aliases are optional, single-line, normalized and language-independent',()=>{
  assert.equal(playerName("  Inés   de la Pen\u0303a  "),"Inés de la Peña")
  assert.equal(playerName("O'Neil & 李"),"O'Neil & 李")
  assert.equal(playerName("שמואל"),"שמואל")
  assert.equal(playerName("  "),'')
  assert.equal(playerName("名".repeat(24)),"名".repeat(24))
  for(const name of [23,[],null,undefined,{},'<p>','x\ny','\u200babc','bad\u202ename','---','名'.repeat(25)])
    assert.equal(playerName(name),null)
})
