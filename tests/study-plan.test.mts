// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { techs } from '../src/earth/content.ts'
import { cost } from '../src/earth/rules.ts'
import { ageGroups,studyPlan,immediateEffects } from '../src/earth/study-plan.ts'

function view() {
  const game=createGame(['finland'],1,17,'normal',true,true)
  return project(applyCommand(game,0,{type:'found',unit:1}),0)
}

test('discovery groups cover all eight ages without changing the saved route',()=>{
  const v=view()
  const original=structuredClone(v)
  assert.equal(ageGroups.length,8)
  assert.ok(ageGroups.every(group=>group.length))
  assert.deepEqual(ageGroups.flat().sort(),Object.keys(techs).sort())
  const path=studyPlan(v,'writing')
  assert.deepEqual(path.map(s=>s.id),['pottery','lore','writing'])
  const estimate=immediateEffects(v,path)
  assert.equal(estimate.science,cost('writing')+cost('pottery')+cost('lore'))
  assert.equal(estimate.age,1)
  assert.equal(estimate.change.gold,1)
  // The governor can switch from research to a newly available library.
  assert.ok(estimate.change.science<0)
  assert.equal(immediateEffects(v,studyPlan(v,'mars')).age,7)
  assert.deepEqual(v,original)
})

test('space research plans respect program, saved science and absence of cities',()=>{
  const v=view()
  assert.ok(studyPlan(v,'flight').some(s=>s.id==='transport'))
  v.self.program='consortium'
  const ids=studyPlan(v,'flight').map(s=>s.id)
  assert.ok(!ids.includes('transport')&&ids.includes('parliament'))
  assert.equal(immediateEffects(v,studyPlan(v,'transport')).moves,2)
  v.self.science=1000
  v.income.science=0
  assert.deepEqual(studyPlan(v,'writing').map(s=>s.total),[1,2,3])
  assert.equal(immediateEffects(v,studyPlan(v,'writing')).science,0)
  const opening=project(createGame(['finland'],1,17,'normal',true,true),0)
  assert.equal(studyPlan(opening,'writing').at(-1)?.total,Infinity)
  assert.deepEqual(immediateEffects(opening,studyPlan(opening,'writing')).change,
    {food:0,production:0,science:0,faith:0,gold:0})
})

test('dialog painting URLs retain the app base when served under a prefix',async()=>{
  const {ageImage}=await import('../src/earth/age-image.ts')
  assert.equal(ageImage(2,'https://example.test/games/earth/?invite=abcd'),
    'url("https://example.test/games/earth/panoramas/age-2.webp")')
})
