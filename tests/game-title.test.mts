// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gameTitle } from '../src/earth/game-title.ts'

test('save names allow ordinary Unicode names and punctuation without invisible controls',()=>{
  assert.equal(gameTitle('  宋 & León · 1010  '),'宋 & León · 1010')
  assert.equal(gameTitle('A'.repeat(48)),'A'.repeat(48))
  for(const value of [false,null,{},' ','\u200b','a\nb','x<y','A'.repeat(49),'escape\u202e'])
    assert.equal(gameTitle(value),null)
})
