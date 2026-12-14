// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { civs } from '../src/earth/content.ts'
import { createGame } from '../src/earth/engine.ts'
import { coord, distance, land, origin } from '../src/earth/geography.ts'
import { cityName } from '../src/earth/names.ts'
import { resourceAt } from '../src/earth/resources.ts'

test('historical choices identify their modern countries and start near their first cities',()=>{
  const starts:[string,string,string,number,number][]=[
    ['spain','Spain','Burgos',-3.70,42.34],
    ['england','England','Winchester',-1.31,51.06],
    ['america','United States','Philadelphia',-75.16,39.95],
    ['france','France','Paris',2.35,48.85],
    ['finland','Finland','Turku',22.27,60.45],
    ['sweden','Sweden','Uppsala',17.63,59.86],
    ['portugal','Portugal','Porto',-8.61,41.15],
    ['vietnam','Vietnam','Thăng Long',105.85,21.03],
    ['indonesia','Indonesia','Trowulan',112.38,-7.55]
  ]
  for(const [id,modern,first,lon,lat] of starts) {
    assert.equal(civs[id].modern,modern)
    assert.equal(civs[id].cities[0],first)
    assert.ok(distance(origin(id),coord(lon,lat))<=1,modern)
  }
})

test('each civilization has its own identity and valid settlement names',()=>{
  const all=Object.values(civs)
  assert.equal(new Set(all.map(c=>c.name)).size,all.length)
  assert.equal(new Set(all.map(c=>c.color.toLowerCase())).size,all.length)
  for(const civ of all) {
    assert.match(civ.color,/^#[0-9a-f]{6}$/i)
    assert.equal(new Set(civ.cities.map(c=>c.toLowerCase())).size,civ.cities.length)
    for(const name of civ.cities) assert.equal(cityName(name,[]),name)
  }
})

test('every Earth opening fits sixteen seats without obscuring deposits or stacking escorts',()=>{
  const starts=Object.keys(civs).map(id=>origin(id))
  for(const [i,tile] of starts.entries())
    for(const other of starts.slice(i+1)) assert.ok(distance(tile,other)>=3)
  for(const civ of Object.keys(civs)) {
    const game=createGame([civ],15)
    assert.equal(new Set(game.players.map(p=>p.civ)).size,16,civ)
    assert.equal(new Set(game.units.map(u=>u.tile)).size,64,civ)
    for(const unit of game.units) {
      const owner=game.players[unit.owner].civ
      assert.equal(distance(unit.tile,origin(owner)),unit.kind==='settler'?0:1,owner)
      assert.ok(land(unit.tile)&&!resourceAt(unit.tile),owner)
    }
  }
})
