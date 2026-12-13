// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, save, restore, start, options } from '../src/game/engine.ts'
import { frames } from '../src/game/chronicle.ts'
import { cartography } from '../src/game/map.ts'

const end = {type:'end'} as const
const capital=act(start(731,'crown'),{type:'found',site:1})
const visited=act(capital,{type:'explore',site:3})
const settled=act(visited,{type:'settle',site:3})
const proposed=act(settled,end)

test('the player chooses whether to accept, decline, or let a rival pact lapse',()=>{
  assert.equal(proposed.offer,2)
  assert.equal(proposed.peaceUntil,0)
  assert.deepEqual(restore(save(proposed)),proposed)
  const accepted=act(proposed,{type:'accept'})
  assert.equal(accepted.peaceUntil,5)
  assert.equal(accepted.nations[0].orders,2)
  assert.throws(()=>act(accepted,{type:'accept'}))
  assert.throws(()=>act(accepted,{type:'decline'}))
  assert.equal(options(accepted).find(o=>o.command.type==='attack')?.reason,'Protected by the pact')
  const declined=act(proposed,{type:'decline'})
  assert.equal(declined.peaceUntil,0)
  assert.throws(()=>act(declined,{type:'accept'}))
  assert.throws(()=>act(act(proposed,end),{type:'accept'}))
})

test('the historical map excludes later discoveries, including on the last unfinished turn',()=>{
  const a=act(capital,end)
  const b=act(act(a,{type:'explore',site:5}),end)
  const c=act(b,{type:'explore',site:7})
  const original=structuredClone(c)
  const history=frames(c)
  assert.deepEqual(history,[a,b,c])
  assert.doesNotMatch(cartography(history[0],-1),/Pinewatch|Stagwood/)
  assert.match(cartography(history[1],-1),/Pinewatch/)
  assert.doesNotMatch(cartography(history[1],-1),/Stagwood/)
  assert.match(cartography(history[2],-1),/Stagwood/)
  assert.deepEqual(c,original)
})

test('the replay ends on the last playable turn without an extra rival order',()=>{
  let game=settled
  while(!game.result) game=act(game,end)
  const history=frames(game)
  assert.equal(history.length,game.turn)
  assert.deepEqual(history.at(-1),game)
})
