// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import './ignore-css.mts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { dismissTip, resetTips } from '../src/earth/frontier-guide.ts'
import { lobby } from '../src/earth/lobby.ts'
import { withWorld } from '../src/earth/geography.ts'
import type { Command } from '../src/earth/types.ts'
const { council }=await import('../src/earth/council.ts')

test('the lobby keeps Living Frontiers optional, solo and fixed to a single opponent',()=>{
  const panels=Object.fromEntries(['setup-heading','settings','homeland','roster'].map(k=>[k,{innerHTML:''}]))
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:(id:string)=>panels[id]}})
  try {
    lobby('finland','solo',[],3,'',false,[],17,'normal',true)
    assert.match(panels.settings.innerHTML,/data-map="frontier" aria-pressed="true"/)
    assert.match(panels.settings.innerHTML,/id="bots" disabled><option value="1" selected/)
    assert.match(panels.homeland.innerHTML,/Living Frontiers/)
    lobby('finland','solo',[],3,'',false,[])
    assert.match(panels.settings.innerHTML,/data-map="earth" aria-pressed="true"/)
    assert.match(panels.settings.innerHTML,/value="3" selected/)
    lobby('finland','host',[],3,'',false,[])
    assert.doesNotMatch(panels.settings.innerHTML,/Living Frontiers/)
  } finally {
    if(old) Object.defineProperty(globalThis,'document',old)
    else Reflect.deleteProperty(globalThis,'document')
  }
})

test('three tips can be dismissed independently without changing orders',()=>withWorld(17,()=>{
  let game=createGame(['finland'],1,17,'normal',true)
  const actions:Command[]=[]
  function details(unit:number) {
    actions.length=0
    return council(project(game,0),{section:'land',unit,tile:game.units.find(u=>u.id===unit)!.tile,route:false},actions)
  }
  assert.match(details(1),/Harbor or inland/)
  assert.deepEqual(actions.find(c=>c.type==='goto'),{type:'goto',unit:1,tile:game.frontier!.inland})
  dismissTip('site')
  assert.doesNotMatch(details(1),/Harbor or inland/)
  assert.equal(game.cities.length,0)
  game=applyCommand(game,0,{type:'found',unit:1})
  assert.match(details(2),/Delegate local work/)
  assert.deepEqual(actions.find(c=>c.type==='auto'),{type:'auto',unit:2})
  dismissTip('worker')
  assert.match(details(3),/Meet at the River Fair/)
  dismissTip('fair')
  const guide=details(3)
  assert.doesNotMatch(guide,/Frontier tip/)
  assert.match(guide,/Seek neighbors/)
  assert.deepEqual(actions.find(c=>c.type==='seek'),{type:'seek',unit:3})
  resetTips()
  assert.match(details(2),/Delegate local work/)
}))
