// SPDX-License-Identifier: AGPL-3.0-only
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Server} from '../src/earth/api.ts'
import type {Room} from '../src/earth/types.ts'

test('retry after a lost reply and tab refresh keeps the identifier, original revision and exact order',async t=>{
  const storage=new Map<string,string>()
  const existing=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage')
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
    setItem:(key:string,value:string)=>storage.set(key,value),
    getItem:(key:string)=>storage.get(key), removeItem:(key:string)=>storage.delete(key)
  }})
  t.after(()=>{
    if(existing) Object.defineProperty(globalThis,'sessionStorage',existing)
    else Reflect.deleteProperty(globalThis,'sessionStorage')
  })
  const before={code:'ABCD1234',revision:4} as Room
  const after={...before,revision:6}
  const sent:string[]=[]
  t.mock.method(globalThis,'fetch',async (_url:string,options:RequestInit)=>{
    sent.push(String(options.body))
    const {requestId}=JSON.parse(sent[0])
    if(sent.length===1) throw Error('reply lost')
    return Response.json({...after,ack:{id:requestId,revision:5}})
  })
  const first=new Server()
  first.user='host'
  await assert.rejects(first.change(before,{type:'rush',city:8}),/lost/)
  const resumed=new Server()
  resumed.user='different'
  assert.equal(resumed.pending(after),undefined)
  resumed.user='host'
  assert.equal(resumed.pending(after)?.command.type,'rush')
  assert.throws(()=>resumed.change(after,{type:'end'}),/previous/)
  assert.equal((await resumed.retry(after)).revision,6)
  assert.equal(sent[0],sent[1])
  assert.equal(resumed.pending(after),undefined)
  assert.equal(storage.size,0)
})

test('a lost baseline after a write triggers a full GET and keeps the original acknowledgement',async t=>{
  const room={code:'ABCD1234',revision:4,viewToken:'baseline',view:{me:0,explored:[1],self:{gold:100}}} as Room
  const requests:string[]=[]
  t.mock.method(globalThis,'fetch',async (_url:string,options:RequestInit)=>{
    requests.push(options.method!)
    if(requests.length===1) return Response.json({code:room.code,revision:5,viewToken:'next',
      delta:{token:'missing',revision:4},ack:{id:JSON.parse(String(options.body)).requestId,revision:5}})
    return Response.json({...room,viewToken:'fresh',revision:6,view:{me:0,explored:[1],self:{gold:17}}})
  })
  const client=new Server()
  client.user='host'
  const result=await client.change(room,{type:'rush',city:8})
  assert.equal(result.view!.self.gold,17)
  assert.equal(client.pending(room),undefined)
  assert.deepEqual(requests,['POST','GET'])
})
