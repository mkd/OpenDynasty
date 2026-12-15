// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'
import { openRooms } from '../server/rooms.mjs'

test('SQLite restores the same frontier from a named checkpoint and rejects unsupported rules',t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec("CREATE TABLE players(user TEXT PRIMARY KEY); INSERT INTO players VALUES('A'),('B')")
  const room=openRooms(db)
  const post=(path:string,body:object)=>room('POST','/api/'+path,'A',body)
  const get=(path:string)=>room('GET','/api/'+path,'A')
  const shared=post('rooms',{civ:'finland',bots:1,mapSeed:17})
  const joined=room('POST','/api/rooms/join','B',{code:shared.code,civ:'egypt'})
  assert.throws(()=>post('rooms/start',{code:shared.code,revision:joined.revision,frontier:true}),/Living Frontiers/)
  for(const opts of [{bots:1},{bots:2,mapSeed:17}]) {
    const {code,revision}=post('rooms',{civ:'finland',...opts})
    assert.throws(()=>post('rooms/start',{code,revision,frontier:true,mapSeed:17}),/Living Frontiers/)
  }
  const {code,revision}=post('rooms',{civ:'finland',bots:1,mapSeed:17})
  assert.throws(()=>post('rooms/start',{code,revision,frontier:'yes'}),/Living Frontiers/)
  const world=post('rooms/start',{code,revision,frontier:true})
  assert.equal(world.view.self.living,true)
  assert.equal(world.view.frontier.crossing,192363)
  assert.equal(get('rooms').rooms.find(r=>r.code===code).frontier,true)
  const game=post('rooms/command',{code,revision:world.revision,command:{type:'seek',unit:3}})
  const {id}=post('checkpoints',{code,revision:game.revision,name:'Crossing'})
  assert.equal(get('checkpoints').saves[0].frontier,true)
  const restored=post('checkpoints/restore',{id})
  assert.deepEqual(restored.view,game.view)
  db.prepare("UPDATE rooms SET game=json_set(game,'$.rulesVersion','unsupported') WHERE code=?").run(code)
  assert.throws(()=>get('rooms/'+code),/Unsupported campaign/)
})
