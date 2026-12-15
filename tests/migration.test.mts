// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { openRooms } from '../server/rooms.mjs'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { coord, distance, land, terrain, WIDTH } from '../src/earth/geography.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { passable, siteError } from '../src/earth/rules.ts'

const cell=(lon:number,lat:number)=>Math.floor((90-lat)/2)*180+Math.floor((180+lon)/2)
const kyoto=cell(136,35), memphis=cell(31,30)
function legacy() {
  const opening=createGame(['japan','egypt'],0)
  const players=applyCommand(applyCommand(opening,0,{type:'found',unit:1}),1,{type:'found',unit:5})
  const game={...players,version:1 as const, turn:32}
  delete game.hex
  const [capital,colony]=game.cities
  capital.tile=kyoto
  capital.population=4
  capital.building='explorer'
  capital.production=7
  colony.tile=memphis
  const [worker,scout,guard]=game.units
  for(const u of game.units) u.tile=u.owner===0?kyoto:memphis
  worker.tile=kyoto+1
  scout.tile=kyoto-1
  scout.target=worker.tile
  guard.asleep=true
  game.improvements={[worker.tile]:'farm',[kyoto]:'road',[memphis+180]:'mine'}
  game.players.forEach((p,i)=>{
    const home=game.cities[i].tile
    p.techs=['farming','pottery','wheel','stone']
    p.contacts=[1-i]
    p.news=[{turn:1,tile:home,text:'Capital'},{turn:2,text:'First contact'}]
    p.explored=[home,home+1,home-1]
  })
  game.players[0].news.push({turn:3,tile:worker.tile,text:'Farm'},{turn:4,tile:0,text:'Map edge'})
  game.players[0].explored.push(0,16199)
  game.players[0].ready=true
  return game
}

test('migration preserves economy, stack identity, orders, explored quadrants and pending turns',()=>{
  const saved=legacy()
  const original=structuredClone(saved)
  const game=migrateGame(saved)
  assert.deepEqual(saved,original)
  assert.equal(game.version,2)
  assert.deepEqual(game,migrateGame(original))
  assert.equal(migrateGame(game),game)
  assert.equal(game.turn,32)
  assert.deepEqual(game.players.map(p=>p.ready),[true,false])
  assert.deepEqual(game.players.map(p=>p.contacts),[[1],[0]])
  assert.deepEqual(game.players[0].news.map(n=>n.text),saved.players[0].news.map(n=>n.text))
  assert.equal(game.players[0].news[3].tile,coord(-179,89))
  const [capital]=game.cities
  assert.deepEqual(capital,{...saved.cities[0],tile:capital.tile})
  assert.ok(distance(capital.tile,coord(137,35))<=1)
  const [worker,scout,guard]=game.units
  assert.ok(guard.asleep)
  assert.equal(guard.tile,capital.tile)
  assert.equal(scout.target,worker.tile)
  assert.equal(game.improvements[capital.tile],'road')
  assert.equal(game.improvements[worker.tile],'farm')
  assert.equal(Object.keys(game.improvements).length,3)
  assert.ok(distance(worker.tile,capital.tile)<=2)
  assert.equal(game.players[0].news[0].tile,capital.tile)
  assert.equal(game.players[0].news[2].tile,worker.tile)
  const view=project(game,0)
  assert.ok(view.visible.every(t=>view.explored.includes(t)))
  assert.equal(view.explored.length,new Set(view.explored).size)
  assert.ok(!view.explored.includes(game.cities[1].tile))
  for(let y=0;y<4;y++) for(let x=0;x<4;x++) {
    assert.ok(view.explored.includes(y*720+x))
    assert.ok(view.explored.includes(terrain.length-1-y*720-x))
  }
  assert.equal(applyCommand(game,1,{type:'end'}).turn,33)
})

test('square-grid corners in v1 remain within city working range on a hex grid',()=>{
  const saved=legacy()
  saved.improvements={[memphis+1+180]:'road',[memphis+2+360]:'mine'}
  const game=migrateGame(saved)
  const home=game.cities[1].tile
  assert.equal(Object.keys(game.improvements).length,2)
  for(const [tile,kind] of Object.entries(game.improvements)) {
    assert.equal(distance(home,+tile),kind==='road'?1:2)
  }
})

test('v2 hex migration expands sight once while preserving tile IDs, orders and past exploration',()=>{
  const saved=applyCommand(createGame(['egypt','china'],0),0,{type:'found',unit:1})
  delete saved.hex
  const home=saved.cities[0].tile
  const corner=home+2*WIDTH+2
  assert.equal(distance(home,corner),3)
  saved.improvements[corner]='mine'
  saved.units[0].target=corner
  // This tip of the fourth ring lay outside the old explorer's sight circle.
  const scout=saved.units.find(u=>u.owner===0 && u.kind==='explorer')!
  const tip=scout.tile-4*WIDTH+2
  const oldTile=coord(-100,0)
  saved.players[0].explored=saved.players[0].explored.filter(t=>t!==tip)
  saved.players[0].explored.push(oldTile)
  const original=structuredClone(saved)
  const migrated=migrateGame(saved)
  assert.deepEqual(saved,original)
  assert.equal(migrateGame(migrated),migrated)
  assert.deepEqual(migrated,{...saved,hex:true,players:saved.players.map((p,i)=>
    i===0 ? {...p,explored:[...p.explored,tip]} : p)})
  const view=project(migrated,0)
  assert.ok(view.visible.includes(tip) && view.explored.includes(tip))
  assert.ok(!view.visible.includes(oldTile) && view.explored.includes(oldTile))
})

test('coastline changes recover legal land and retain ocean-going destinations',()=>{
  const saved=legacy()
  // The old single-cell Okinawa mark at 127°E, 25°N lies offshore on the new atlas.
  const island=cell(127,26)
  assert.equal(land(coord(127,25)),false)
  saved.cities[0].tile=island
  saved.units[0].tile=island
  saved.players[0].news[0].tile=island
  saved.players[1].techs.push('sailing','navigation')
  saved.units[3].tile=cell(-150,-25)
  saved.units[3].target=cell(-170,-30)
  const game=migrateGame(saved)
  for(const city of game.cities) assert.equal(siteError(city.tile,game.cities.filter(c=>c!==city)),'')
  for(const unit of game.units) assert.ok(passable(unit.tile,game.players[unit.owner]))
  assert.equal(game.cities[0].tile,game.units[0].tile)
  assert.equal(game.cities[0].tile,game.players[0].news[0].tile)
  assert.equal(terrain[game.units[3].tile],'ocean')
  assert.equal(terrain[game.units[3].target!],'ocean')
  assert.throws(()=>migrateGame({...saved,version:99} as never),/Unsupported/)
})

test('SQLite migrates the room lazily, persisting only a successful command',t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec("CREATE TABLE players(user TEXT PRIMARY KEY); INSERT INTO players VALUES('A'),('B')")
  const room=openRooms(db)
  const code='ABCD1234', old=JSON.stringify(legacy())
  db.prepare(`INSERT INTO rooms (code, host, bots, revision, status, turn, format, game, updated)
    VALUES(?, 'A', 0, 7, 'active', 32, 1, ?, 0)`).run(code,old)
  db.prepare("INSERT INTO seats(code,user,civ,seat) VALUES(?, 'A', 'japan', 0),(?, 'B', 'egypt', 1)").run(code,code)
  const state=()=>db.prepare('SELECT game FROM rooms').get()!.game as string
  const before=room('GET','/api/rooms/'+code,'A')
  assert.equal(before.difficulty,'normal')
  assert.deepEqual(before.view,project(migrateGame(legacy()),0))
  assert.equal(before.revision,7)
  const body={code,revision:7,command:{type:'end'}}
  assert.throws(()=>room('POST','/api/rooms/command','A',body),/Wait for/)
  assert.equal(state(),old)
  const after=room('POST','/api/rooms/command','B',body)
  assert.equal(after.turn,33)
  assert.equal(after.revision,8)
  assert.equal(JSON.parse(state()).version,2)
  assert.deepEqual(openRooms(db)('GET','/api/rooms/'+code,'B').view,after.view)
})
