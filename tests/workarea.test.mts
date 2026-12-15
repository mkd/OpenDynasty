// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGame, applyCommand, project } from '../src/earth/engine.ts'
import { workingArea, paintWorkArea } from '../src/earth/workarea.ts'
import { radius,hexCenter } from '../src/earth/grid.ts'
import type { Brush } from '../src/earth/paint.ts'

test('city work lines follow projected assignments while harvested deposits follow population and research',()=>{
  const game=applyCommand(createGame(['finland','rome'],0),0,{type:'found',unit:1})
  const view=project(game,0)
  const city=view.cities[0],hexes=radius(city.tile,2)
  const claims=Object.fromEntries(hexes.map((t,i)=>[t,i<12?city.id:city.id+1]))
  const v={...view,claims}
  const first=workingArea(v,city.tile)!
  assert.equal(first.reach.size,19)
  assert.deepEqual([...first.district],hexes.slice(0,12))
  assert.equal(first.crops.length,1)
  assert.equal(workingArea(v,-1),undefined)
  assert.equal(workingArea({...v,me:1},city.tile),undefined)
  city.population=3
  v.self.techs.push('sailing')
  const after=workingArea(v,city.tile)!
  assert.equal(after.crops.length,2)
  const dashes:number[][]=[]
  const rings:number[]=[]
  const c=new Proxy({setLineDash:(pattern:number[])=>dashes.push(pattern),ellipse:(x:number)=>rings.push(x)},
    {get:(obj,key)=>Reflect.get(obj,key)??(()=>{})}) as unknown as Brush
  paintWorkArea(c,after,hexCenter,160,119,700,400)
  assert.deepEqual(dashes,[[7,6],[]])
  assert.equal(rings.length,2)
})
