// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ageName, ageLabel, ageIndex, techAge, publicAge } from '../src/earth/ages.ts'
import { techs } from '../src/earth/content.ts'
import { setLanguage } from '../src/earth/i18n.ts'

test('discovery milestones use the highest known age, even on a detour',()=>{
  const player={techs:[] as string[]}
  for(const [index,id] of ['farming','writing','academy','printing','steam','physics','computers','fusion'].entries()) {
    player.techs.push(id,'lore')
    assert.equal(ageIndex(player),index)
    assert.equal(ageName(player),ageLabel(index))
  }
  assert.equal(ageIndex({techs:[]}),0)
  assert.equal(ageName(player),'Interplanetary age')
  try {
    setLanguage('es')
    assert.equal(ageName(player),'Era interplanetaria')
  } finally {setLanguage('en')}
})

test('public era stays compatible with every discovery in the six-era rules',()=>{
  for(const [id,t] of Object.entries(techs)){
    assert.ok(techAge(id)>=publicAge(t.era),id)
    assert.ok(techAge(id)<(t.era===5?8:publicAge(t.era+1)),id)
  }
})
