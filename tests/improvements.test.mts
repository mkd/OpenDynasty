// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { improvementForecast } from '../src/earth/forecast.ts'
import { coord, WIDTH } from '../src/earth/geography.ts'
import { addUnit } from '../src/earth/state.ts'
import type { Game, Improvement } from '../src/earth/types.ts'
import './ignore-css.mts'
const { council }=await import('../src/earth/council.ts')

// Two friendly cities and one foreign city can work this hex. A third
// friendly city is too far away. Keep all four small for one fixed harvest.
const tile=coord(-97,40)
function sharedField() {
  let g=createGame(['egypt','japan'],0)
  function found(at:number,name:string,owner=0) {
    const unit=addUnit(g,owner,'settler',at).id
    g=applyCommand(g,owner,{type:'found',unit,name})
  }
  found(tile-2,'Hill & Vale')
  found(tile+2,'East')
  found(tile+6,'Far')
  found(tile+2*WIDTH,'South',1)
  g.players[0].techs=['farming','pottery','wheel','stone','lore','writing']
  addUnit(g,0,'worker',tile)
  return g
}

function checkOrder(g:Game,choice:Improvement) {
  const view=project(g,0), unit=g.units.at(-1)!.id
  const saved=structuredClone(view)
  const preview=improvementForecast(view,tile,choice)
  const html=council(view,{section:'land',tile,unit,route:false},[])
  assert.deepEqual(view,saved)
  assert.deepEqual(preview.map(row=>row.city.name),['Hill & Vale','East'])
  const built=applyCommand(g,0,{type:'improve',unit,choice})
  const forecast=project(built,0)
  const next=applyCommand(applyCommand(built,0,{type:'end'}),1,{type:'end'})
  for(const {city,before,after} of preview) {
    const harvested=next.cities.find(c=>c.id===city.id)!
    assert.deepEqual(before,view.yields[city.id])
    assert.deepEqual(after,forecast.yields[city.id])
    assert.equal(harvested.food-city.food,after.food)
    if(city.building!=='research') assert.equal(harvested.production-city.production,after.production)
  }
  assert.equal(next.players[0].gold-g.players[0].gold,forecast.income.gold)
  assert.equal(next.players[0].science-g.players[0].science,forecast.income.science)
  return html.split('<b>Build '+choice+'</b>')[1].split('</button>')[0]
}

test('mine output reflects Geometry and the separate population limit in each city',()=>{
  const game=sharedField()
  game.improvements[tile-1]='mine'
  const first=checkOrder(game,'mine')
  assert.match(first,/Hill &amp; Vale<\/bdi> · No change at this population/)
  assert.match(first,/East<\/bdi> · \+1 production/)
  game.players[0].techs.push('geometry')
  assert.match(checkOrder(game,'mine'),/East<\/bdi> · \+2 production/)
})

test('replacing a farm shows both the loss and any new gain, including income caps',()=>{
  const game=sharedField()
  game.improvements[tile]='farm'
  game.improvements[tile-1]='road'
  const road=checkOrder(game,'road')
  assert.match(road,/Replaces the farm/)
  assert.match(road,/Hill &amp; Vale<\/bdi> · -2 food per turn/)
  assert.match(road,/East<\/bdi> · -2 food, \+1 gold/)
  assert.match(road,/half a move/)
  game.improvements[tile]='mine'
  assert.match(checkOrder(game,'farm'),/Replaces the mine.*\+2 food, -1 production/)
})

test('planned production and conversion to research use the same rounding as the harvest',()=>{
  const game=sharedField()
  game.players[0].techs.push('geometry')
  game.players[0].government='planned'
  game.cities[0].building='research'
  assert.match(checkOrder(game,'mine'),/\+\d+ production, \+\d+ science/)
})

test('New World forecasts use the campaign geography with the browser on Earth',()=>{
  const g=createGame(['egypt','japan'],0,17)
  const city=applyCommand(g,0,{type:'found',unit:g.units[0].id})
  city.players[0].techs=['stone']
  const worker=city.units.find(u=>u.owner===0 && u.kind==='worker')!
  const [preview]=improvementForecast(project(city,0),worker.tile,'mine')
  const built=applyCommand(city,0,{type:'improve',unit:worker.id,choice:'mine'})
  assert.deepEqual(preview.after,project(built,0).yields[preview.city.id])
})
