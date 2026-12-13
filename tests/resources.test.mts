// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { civs, techs } from '../src/earth/content.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { coordinates, distance, land, neighbors, origin, radius, terrain } from '../src/earth/geography.ts'
import { order } from '../src/earth/orders.ts'
import { cityResources, resourceAt, resourceEffect, resources, type ResourceId } from '../src/earth/resources.ts'
import { cityIncome, siteError } from '../src/earth/rules.ts'

function capital(civ:string) {
  const g=createGame([civ,civ==='rome'?'egypt':'rome'],0)
  const settler=g.units.find(u=>u.owner===0 && u.kind==='settler')!
  return applyCommand(g,0,{type:'found',unit:settler.id})
}

test('resources fit Earth biomes, with richer fishing along the coasts',()=>{
  const counts=new Map<ResourceId,number>()
  let coast=0,ocean=0,coastalFish=0,deepFish=0
  for(const [tile,ground] of terrain.entries()) {
    const id=resourceAt(tile)
    if(ground==='coast') coast++
    if(ground==='ocean') ocean++
    if(!id) continue
    counts.set(id,(counts.get(id)??0)+1)
    assert.notEqual(ground,'ice')
    assert.equal(id==='fish',ground==='coast'||ground==='ocean')
    if(ground==='coast') coastalFish++
    if(ground==='ocean') deepFish++
  }
  assert.ok(deepFish>0 && coastalFish/coast>3*deepFish/ocean)
  for(const id of Object.keys(resources) as ResourceId[]) {
    assert.ok((counts.get(id)??0)>100,id)
    assert.ok(resourceEffect(id))
    if(resources[id].requires) assert.ok(techs[resources[id].requires])
  }
  for(const tile of [-1,.3,NaN,terrain.length]) assert.equal(resourceAt(tile),undefined)
})

test('local fruit replaces deer in Africa south of the Sahara and Australasia with the same yield',()=>{
  const {name:deer,...deerYield}=resources.deer
  const {name:fruit,...fruitYield}=resources.fruit
  assert.deepEqual(deerYield,fruitYield)
  let africanFruit=0,australianFruit=0,tundraDeer=0
  for(const [tile,ground] of terrain.entries()) {
    const id=resourceAt(tile)
    if(id!=='fruit' && id!=='deer') continue
    const {lat,lon}=coordinates(tile)
    if(ground==='tundra') {
      assert.equal(id,'deer')
      tundraDeer++
    }
    if(lon>=-18 && lon<=52 && lat<20) {
      assert.equal(id,'fruit')
      africanFruit++
    }
    if(lon>112 && lat< -10) {
      assert.equal(id,'fruit')
      australianFruit++
    }
  }
  assert.ok(africanFruit>100 && australianFruit>100 && tundraDeer>100)
  for(const civ of ['china','japan','inca','norse','haudenosaunee','mongolia'])
    assert.equal(cityResources({tile:origin(civ),population:1},{techs:[]}).deposits[0].id,'deer',civ)
})

test('all starting districts have two visible resources including one ready for harvest',()=>{
  for(const civ of Object.keys(civs)) {
    const g=capital(civ)
    const city=g.cities[0]
    assert.equal(city.tile,origin(civ))
    const local=cityResources(city,g.players[0])
    assert.equal(local.deposits.length,2,civ)
    assert.equal(resourceEffect(local),'+1 food',civ)
    const [food,later]=local.deposits
    assert.ok(food.active && !food.locked && !later.active && later.locked,civ)
    for(const d of local.deposits) {
      assert.equal(distance(d.tile,city.tile),1,civ)
      assert.ok(g.players[0].explored.includes(d.tile),civ)
      assert.ok(!g.units.some(u=>u.tile===d.tile),civ)
    }
    const tech=resources[later.id].requires
    const grown={...city,population:2}
    assert.deepEqual(cityResources(grown,g.players[0]),local)
    const both=cityResources(grown,{techs:[tech]})
    assert.ok(both.deposits.every(d=>d.active && !d.locked))
    for(const key of ['food','production','gold','defense'] as const)
      assert.equal(both[key],local[key]+resources[later.id][key],civ)
  }
})

test('population limits work and discoveries can change the best assignment',()=>{
  const g=capital('india'),city=g.cities[0]
  assert.equal(cityResources(city,g.players[0]).deposits[0].id,'fruit')
  const known={techs:['farming']}
  const one=cityResources(city,known)
  assert.deepEqual(one.deposits.map(d=>[d.id,d.active,d.locked]),[['cattle',true,false],['fruit',false,false]])
  assert.equal(resourceEffect(one),'+1 food · +1 production')
  city.population++
  assert.equal(resourceEffect(cityResources(city,known)),'+2 food · +1 production')
  city.population--
  assert.deepEqual(cityResources(city,known),one)
})

test('city districts include their own hex and cannot overlap a valid neighboring city',()=>{
  const city=capital('egypt').cities[0]
  const known={techs:Object.keys(techs)}
  const local=cityResources(city,known)
  const onTop={...city,tile:local.deposits[0].tile}
  assert.ok(cityResources(onTop,known).deposits.some(d=>d.tile===onTop.tile))
  let checked=0
  for(const tile of radius(city.tile,3)) {
    if(siteError(tile,[city])) continue
    checked++
    const second=cityResources({...city,tile},known)
    for(const d of second.deposits) assert.ok(!local.deposits.some(a=>a.tile===d.tile))
  }
  assert.ok(checked>0)
})

test('forecasts and authoritative harvest agree after reload for fish, quarry stone and gold',()=>{
  for(const [civ,tech,key,bonus] of [
    ['japan','sailing','food',1],['egypt','stone','production',1],['mali','stone','gold',2]
  ] as const) {
    const g=capital(civ),c=g.cities[0],p=g.players[0]
    c.population=2
    c.building='warrior'
    const before=cityIncome(c,p,g.improvements)
    p.techs.push(tech)
    const forecast=project(g,0)
    assert.equal(forecast.income[key],before[key]+bonus,civ)
    assert.deepEqual(forecast.yields[c.id],forecast.income)
    assert.deepEqual(project(g,1).yields,{})
    const waiting=applyCommand(g,0,{type:'end'})
    const next=applyCommand(JSON.parse(JSON.stringify(waiting)),1,{type:'end'})
    assert.equal(next.players[0].gold,p.gold+forecast.income.gold,civ)
    assert.equal(next.cities[0].food,c.food+forecast.income.food,civ)
    assert.equal(next.cities[0].production,c.production+forecast.income.production,civ)
  }
})

test('resource production combines with mines, government and research conversion once',()=>{
  const g=capital('egypt'),c=g.cities[0],p=g.players[0]
  c.population=2
  c.building='warrior'
  const base=cityIncome(c,p,{})
  p.techs.push('stone')
  const stone=cityResources(c,p).deposits.find(d=>d.id==='stone')!
  g.improvements[stone.tile]='mine'
  p.government='planned'
  c.building='research'
  const income=cityIncome(c,p,g.improvements)
  assert.equal(income.production,Math.ceil((base.production+2)*1.4))
  assert.equal(income.science,base.science+Math.ceil(income.production/2))
})

test('local stone reinforces garrisons, stacks with walls and follows the owner on capture',()=>{
  function battle(stone:boolean,walls:boolean,guard:boolean) {
    const g=capital('egypt'),c=g.cities[0]
    c.population=2
    if(stone) g.players[0].techs.push('stone')
    if(walls) c.buildings.push('walls')
    g.relations[0][1]=g.relations[1][0]='war'
    const attacker=g.units.find(u=>u.owner===1 && u.kind==='warrior')!
    const defender=g.units.find(u=>u.owner===0 && u.kind==='warrior')!
    attacker.tile=neighbors(c.tile).find(t=>land(t)&&!g.units.some(u=>u.tile===t))!
    if(guard) defender.tile=c.tile
    order(g,1,{type:'move',unit:attacker.id,tile:c.tile})
    return {attacker,defender,c,g}
  }
  for(const [stone,walls,defense] of [[false,false,8],[true,false,9],[true,true,14]] as const) {
    const {attacker,defender,c}=battle(stone,walls,true)
    assert.equal(c.owner,0)
    assert.equal(defender.hp,100-Math.ceil(56*8/defense))
    assert.equal(attacker.hp,100-Math.ceil(35*defense/8))
  }
  const {attacker,c,g}=battle(true,true,false)
  assert.equal(attacker.hp,100)
  assert.equal(c.owner,1)
  assert.equal(cityResources(c,g.players[c.owner]).defense,0)
})
