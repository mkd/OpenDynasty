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

import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { freshEvents } from '../src/earth/events.ts'
import { milestoneBatch } from '../src/earth/milestones.ts'
import { ageCrest } from '../src/earth/age-crest.ts'

test('one discovery in the same legacy era can start the Renaissance and leave a replayable private memory',()=>{
  const g=createGame(['finland','sweden'],0,undefined,'normal',false,'living')
  const p=g.players[0]
  p.techs=['writing','stone','law','geometry','academy']
  p.era=2
  p.goal='printing'
  p.science=1000
  const play=()=>applyCommand(applyCommand(g,0,{type:'end'}),1,{type:'end'})
  const result=play()
  const before=project(g,0),after=project(result,0)
  assert.equal(after.self.era,before.self.era)
  assert.equal(ageName(after.self),'Renaissance')
  assert.equal(after.self.history?.at(-1)?.text,'Renaissance begins with the discovery of Printing.')
  assert.equal(project(result,1).self.history,undefined)
  const batch=milestoneBatch(before,after,freshEvents(before,after))!
  assert.equal(batch.cue,'era')
  assert.equal(batch.age,3)
  assert.equal(batch.detail,'Renaissance')
  assert.equal(milestoneBatch(after,after,[]),undefined)
  assert.equal(new Set([1,2,3,4,5,6,7].map(ageCrest)).size,7)
  try {
    setLanguage('es')
    assert.deepEqual(play(),result)
    assert.equal(milestoneBatch(before,after,[])?.detail,'Renacimiento')
  } finally {setLanguage('en')}
})
