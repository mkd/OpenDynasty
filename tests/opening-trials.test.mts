// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { holdout, schedule, summary, trial } from './opening-trials.mjs'

test('both trial panels cross each matched start with every difficulty, policy and controller',()=>{
  const runs=[...schedule()]
  assert.equal(runs.length,432)
  assert.equal([...holdout()].length,144)
  assert.ok([...holdout()].every(x=>!runs.some(r=>r.seed===x.seed)))
  assert.equal([...schedule(true)].length,384)
  assert.ok([...schedule(true)].every(x=>x.reverse&&x.seed))
  assert.equal(new Set(runs.map(x=>JSON.stringify(x))).size,runs.length)
  assert.equal(new Set(runs.filter(x=>x.seed).map(x=>x.seed)).size,8)
  for(const panel of ['A','B']) for(const level of ['easy','normal','hard'])
    for(const policy of ['expansion','diplomacy','defense','trade']) for(const seat of [0,1]) {
      const maps=runs.filter(r=>r.panel===panel&&r.level===level&&r.policy===policy&&r.seat===seat)
      assert.equal(maps.filter(x=>x.map==='Earth').length,1)
      assert.equal(maps.filter(x=>x.map==='World').length,4)
      assert.equal(maps.filter(x=>x.map==='Frontier').length,4)
    }
})

test('the trial rotates controllers, preserves both starts and repeats exactly',()=>{
  const setup=[...schedule()].find(r=>r.map==='Frontier'&&r.level==='hard'&&r.policy==='diplomacy')!
  const a=trial(setup),b=trial({...setup,seat:1})
  assert.deepEqual(trial(setup),a)
  const flipped=trial({...setup,reverse:true})
  assert.deepEqual(flipped.starts,a.starts)
  assert.equal(flipped.pilot,b.pilot)
  assert.equal(flipped.opponent,b.opponent)
  assert.deepEqual(a.starts,b.starts)
  assert.equal(a.pilot,b.opponent)
  assert.equal(b.pilot,a.opponent)
  assert.ok(a.allied&&b.allied)
  const {groups,pairs}=summary([a,b])
  assert.equal(pairs.diplomacy.split,Number(a.won!==b.won))
  assert.equal(groups['policy diplomacy'].n,2)
  assert.equal(groups['seat 0'].n,1)
  assert.equal(groups['seat 1'].n,1)
})
