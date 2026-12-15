// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {viewDelivery} from '../server/views.mjs'
import {unpack} from '../src/earth/transfer.ts'
import {applyCommand,createGame,project} from '../src/earth/engine.ts'
import type {Room} from '../src/earth/types.ts'

const wire=(value:unknown)=>JSON.parse(JSON.stringify(value))

test('each delta reproduces the full projection without mutating its baseline or crossing users, rooms or seats',()=>{
  let game=createGame(['finland','egypt'],0)
  const snapshot=(revision:number,me=0)=>wire({code:'F1',revision,view:project(game,me)}) as Room
  const deliver=viewDelivery()
  const original=snapshot(0),saved=wire(original)
  const first=wire(deliver(original,'host','full'))
  assert.ok(!('explored' in first.view.self))
  const base=unpack(first)!
  assert.deepEqual(base.view,saved.view)
  game=applyCommand(game,0,{type:'found',unit:1})
  const current=snapshot(1)
  const response=wire(deliver(current,'host',base.viewToken))
  assert.ok(response.delta)
  const result=unpack(response,base)!
  assert.deepEqual(result.view,current.view)
  assert.deepEqual(base.view,saved.view)
  assert.equal(unpack(response),null)
  assert.equal(unpack(response,{...base,revision:7}),null)
  assert.equal(unpack(response,{...base,code:'X'}),null)
  assert.equal(unpack(response,{...base,viewToken:'lost'}),null)
  for(const [room,user] of [[current,'guest'],[snapshot(1,1),'host'],[{...current,code:'F2'},'host']] as const) {
    const other=wire(deliver(room,user,base.viewToken))
    assert.ok(other.view&&!other.delta)
    assert.deepEqual(unpack(other)!.view,room.view)
  }
  const restarted=wire(viewDelivery()(current,'host',base.viewToken))
  assert.deepEqual(unpack(restarted)!.view,current.view)
})

test('an exploration append checks its baseline and reordered dense exploration falls back to replacement',()=>{
  const game=createGame(['finland'],1)
  const deliver=viewDelivery()
  game.players[0].explored=Array.from({length:12000},(_,i)=>i)
  const send=(rev:number,base?:Room)=>wire(deliver({code:'F1',revision:rev,view:project(game,0)},'host',base?.viewToken??'full'))
  const base=unpack(send(1))!
  game.players[0].explored.push(17000)
  const diff=send(2,base)
  assert.deepEqual(diff.delta.additions,[17000])
  const next=unpack(diff,base)!
  assert.deepEqual(next.view,wire(project(game,0)))
  diff.delta.exploredCount--
  assert.equal(unpack(diff,base),null)
  game.players[0].explored.reverse()
  assert.deepEqual(unpack(send(3,next),next)!.view,wire(project(game,0)))
})

test('private history retains founding records while the rolling window moves',()=>{
  const game=createGame(['finland'],1)
  const deliver=viewDelivery()
  const entry=(id:number)=>({id,turn:id,audience:0,text:'Seat-private memory '+id})
  const history=Array.from({length:384},(_,i)=>entry(i))
  Object.assign(game.players[0],{history})
  const send=(revision:number,token='full')=>wire(deliver({code:'F1',revision,view:project(game,0)},'host',token))
  const base=unpack(send(1))!
  history.splice(64,1)
  history.push(entry(384))
  const diff=send(2,base.viewToken)
  assert.deepEqual(diff.delta.lists.history,{length:384,prefix:64,start:65,tail:[entry(384)]})
  assert.ok(JSON.stringify(diff).length<JSON.stringify(base).length/10)
  assert.deepEqual(unpack(diff,base)!.view,wire(project(game,0)))
  diff.delta.lists.history.length--
  assert.equal(unpack(diff,base),null)
})
