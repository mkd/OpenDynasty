// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inExtraTime, remaining, timerHint, timerPicker } from '../src/earth/clock.ts'
import { lobbyClock } from '../server/turns.mjs'

test('setup explains the default and reflects every server time limit',()=>{
  assert.match(timerPicker(0),/Time per turn.*value="0" selected>Unlimited.*everyone to end the turn/)
  for(const n of [5,60,1440]) {
    const clock=lobbyClock(n)!
    assert.match(timerPicker(n),new RegExp('value="'+n+'" selected'))
    assert.ok(timerHint(n).includes(clock.graceMs/60_000+' extra min'))
  }
})
test('the countdown runs through extra time and stops on pause without depending on the UI language',()=>{
  const clock={...lobbyClock(5)!,deadline:300_000}
  assert.equal(remaining(clock,0),'Time left 5:00')
  assert.equal(inExtraTime(clock,299_999),false)
  assert.equal(inExtraTime(clock,300_000),true)
  assert.equal(inExtraTime(clock,359_999),true)
  assert.equal(remaining(clock,359_999),'Extra time 0:01')
  assert.equal(inExtraTime(clock,360_000),false)
  assert.equal(remaining(clock,360_000),'Next turn…')
  const paused={...clock,remainingMs:59_000}
  assert.equal(inExtraTime(paused,301_000),false)
  assert.equal(remaining(paused,301_000),'Timer paused')
})
