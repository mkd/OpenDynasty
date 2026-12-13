// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import test from 'node:test'
import { openRooms } from '../server/rooms.mjs'
import { openStore } from '../server/store.mjs'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { CITY_NAME_LIMIT, escapeHtml, nextCityName } from '../src/earth/names.ts'
import { kinds, roster } from '../src/earth/roster.ts'

test('city names stay plain Unicode in reports, saves and restored games',t=>{
  const store=openStore(':memory:')
  t.after(()=>store.close())
  const user=store.guest(), route=openRooms(store.db)
  const post=(path:string,body:object)=>route('POST','/api/'+path,user,body)
  const lobby=post('rooms',{civ:'japan',bots:1})
  const start=post('rooms/start',lobby)
  const first=post('rooms/command',{...start,command:{type:'found',unit:1,name:'  Київ    &   大阪  '}})
  assert.equal(first.view.cities[0].name,'Київ & 大阪')
  const city=first.view.cities[0].id
  const next=post('rooms/command',{...first,command:{type:'rename',city,name:"Le\u0301on d'Or"}})
  assert.equal(next.view.cities[0].name,"Léon d'Or")
  assert.match(next.view.self.news.at(-1).text,/Київ & 大阪 is now called Léon d'Or/)
  const save=post('checkpoints',{code:next.code,revision:next.revision,name:'City names'})
  const restored=post('checkpoints/restore',save)
  assert.deepEqual(restored.view,next.view)
  assert.equal(escapeHtml(`<"A & B's">`),'&lt;&quot;A &amp; B&#39;s&quot;&gt;')
})

test('naming rejects invalid text and cannot spend a settler or rename another seat’s city',()=>{
  const initial=createGame(['egypt','rome'],0)
  const order={type:'found',unit:1}
  const start=applyCommand(initial,0,order)
  const city=start.cities[0].id
  assert.equal(start.cities[0].name,'Memphis')
  for(const name of [null,{},[],23,'','    ','---','\u202eE','A\nB','<b>City</b>','" title="E','A'.repeat(CITY_NAME_LIMIT+1)]) {
    assert.throws(()=>applyCommand(initial,0,{...order,name}),/city name/)
    assert.throws(()=>applyCommand(start,0,{type:'rename',city,name}),/city name/)
  }
  assert.equal(initial.cities.length,0)
  assert.throws(()=>applyCommand(initial,1,{...order,name:'Wrong seat'}),/your units/)
  assert.throws(()=>applyCommand(start,1,{type:'rename',city,name:'Wrong seat'}),/your city/)
  const ready=applyCommand(start,0,{type:'end'})
  assert.throws(()=>applyCommand(ready,0,{type:'rename',city,name:'Too late'}),/Wait/)
  const renamed=applyCommand(start,0,{type:'rename',city,name:'thebes'})
  const view=project(renamed,0)
  assert.equal(nextCityName(view.self,view.cities),'Giza')
  assert.equal(renamed.turn,start.turn)
  assert.equal(renamed.players[0].founded,1)
  assert.deepEqual(renamed.cities[0],{...start.cities[0],name:'thebes'})
  assert.equal(project(renamed,1).cities.length,0)
})

test('every founder accepts custom names, unique within the current owner’s cities',()=>{
  for(const kind of kinds.filter(k=>roster[k].skill==='found')) {
    let game=createGame(['egypt','rome'],0)
    const founder=game.units.find(u=>u.owner===0 && u.kind==='settler')!
    const rival=game.units.find(u=>u.owner===1 && u.kind==='settler')!
    founder.kind=kind
    game=applyCommand(game,0,{type:'found',unit:founder.id,name:'São Luís'})
    game=applyCommand(game,1,{type:'found',unit:rival.id,name:'São Luís'})
    assert.deepEqual(game.cities.map(c=>c.name),['São Luís','São Luís'])
    // After conquest the current owner should be able to resolve a duplicate.
    const second=game.cities[1]
    second.owner=0
    assert.throws(()=>applyCommand(game,0,{type:'rename',city:second.id,name:'SÃO LUÍS'}),/already has/)
    game=applyCommand(game,0,{type:'rename',city:second.id,name:'Santa Luzia'})
    assert.equal(game.cities[1].name,'Santa Luzia')
    assert.equal(game.cities[1].founder,1)
  }
})
