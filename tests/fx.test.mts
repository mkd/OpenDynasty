// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { movementCue } from '../src/earth/duty.ts'
import { fieldRecording, fieldRate } from '../src/earth/fieldrecordings.ts'
import { terrain, WIDTH } from '../src/earth/geography.ts'
import { movementSound, motionLengths } from '../src/earth/movementfx.ts'
import { kinds, type Kind } from '../src/earth/roster.ts'
import type { View } from '../src/earth/types.ts'

test('only actual movement by an existing owned unit produces a sound, once per batch',()=>{
  const units=[
    {id:1,tile:100,owner:1}, {id:2,tile:102,owner:0}, {id:3,tile:103,owner:0}
  ]
  const before={me:0,units} as View
  const after={me:0,units:[
    {id:4,tile:27,owner:0}, {...units[0],tile:101}, {...units[1],target:117}, {...units[2]}
  ]} as View
  assert.equal(movementCue(before,after),undefined)
  after.units[2].tile=110
  after.units[3].tile=111
  assert.deepEqual(movementCue(before,after),{unit:units[1],to:110})
  assert.equal(movementCue(before,{...after,me:1}),undefined)
})

test('the roster shares seven movement families, with embarked travelers and seam-aware pans',()=>{
  const land=terrain.indexOf('grass'), ocean=terrain.indexOf('ocean')
  const cue=(kind:Kind,to=land)=>movementSound({kind,tile:to-1},to)
  assert.equal(cue('warrior').name,'march')
  assert.equal(cue('explorer').name,'steps')
  assert.equal(cue('settler').name,'wheels')
  assert.equal(cue('knight').name,'hooves')
  assert.equal(cue('freight').name,'engine')
  assert.equal(cue('warrior',ocean).name,'wake')
  assert.equal(cue('caravel',ocean).name,'wake')
  assert.equal(cue('biplane',ocean).name,'flyby')
  for(const kind of kinds) for(const to of [land,ocean]) {
    const {name,level,speed,pan}=cue(kind,to)
    assert.ok(Object.hasOwn(motionLengths,name))
    assert.ok(level>0 && level<.6 && speed>.5 && speed<1.3 && pan>0 && pan<=1)
  }
  const west=WIDTH*135,east=west+WIDTH-1
  assert.ok(movementSound({kind:'caravel',tile:east},west).pan>0)
  assert.ok(movementSound({kind:'caravel',tile:west},east).pan<0)
})

test('each movement family has distinct, reproducible takes within the effects headroom',()=>{
  for(const key of Object.keys(motionLengths) as (keyof typeof motionLengths)[]) {
    const first=fieldRecording(key)
    assert.deepEqual(first,fieldRecording(key))
    for(let i=0;i<3;i++) {
      const data=fieldRecording(key,i)
      if(i) assert.notDeepEqual(first,data)
      assert.equal(data.length,Math.floor(fieldRate*motionLengths[key]))
      assert.ok(!data[0] && !data.at(-1),key)
      let peak=0,power=0
      for(const sample of data) {
        peak=Math.max(peak,Math.abs(sample))
        power+=sample*sample
      }
      assert.ok(peak<.95 && power/data.length>.002 && power/data.length<.05,key)
    }
  }
})
