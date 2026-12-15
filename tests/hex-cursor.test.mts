// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, project } from '../src/earth/engine.ts'
import { withWorld, neighbors, terrain } from '../src/earth/geography.ts'
import { hexNeighbor } from '../src/earth/grid.ts'
import { availableMoves } from '../src/earth/rules.ts'
import { describeHex, directions } from '../src/earth/hex-cursor.ts'

test('all six directions cover wrapped and odd rows and stop at the two poles',()=>{
  for(const tile of [0,719,720,1439,720*359+1,720*360-1]) {
    const choices=directions.map(([,d])=>hexNeighbor(tile,d)).filter(n=>n>=0)
    assert.deepEqual(choices.sort(),neighbors(tile).sort())
  }
})

test('the spoken action follows the projected movement rules and travel preview',()=>{
  const v=project(createGame(['finland'],1,17,'normal',true),0)
  withWorld(17,()=>{
    const u=v.units[0],s={unit:u.id,tile:u.tile,route:false}
    const legal=availableMoves(u,v.self,v.units,v.cities,v.relations,v.improvements)
    const board={v,s,legal}
    const coast=neighbors(u.tile).find(t=>terrain[t]==='coast')!
    const invalid=describeHex(board,coast)
    assert.ok(invalid.disabled)
    assert.match(invalid.description,/cannot cross/)
    const empty=legal.find(t=>!v.units.some(x=>x.tile===t))!
    const next=describeHex(board,empty)
    assert.equal(next.action,'Move here')
    assert.match(next.description,/Movement cost 1/)
    v.improvements[empty]=v.improvements[u.tile]='road'
    assert.match(describeHex(board,empty).description,/Movement cost 0.5/)
    const inland=v.frontier!.inland
    assert.match(describeHex(board,inland).description,/Press G/)
    s.route=true
    const plan=describeHex(board,inland)
    assert.equal(plan.action,'Confirm route')
    assert.match(plan.description,/turns? · 2 hexes/)
    assert.equal(plan.disabled,false)
    assert.equal(describeHex(board,u.tile).disabled,true)
    v.visible=[]
    const hidden=describeHex(board,u.tile)
    assert.match(hidden.description,/Outside sight/)
    assert.doesNotMatch(hidden.description,/Settler/)
  },2)
})
