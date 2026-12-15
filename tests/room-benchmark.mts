// SPDX-License-Identifier: AGPL-3.0-only
// Run with Node 24 on loopback. No existing database or external host is used.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHost } from '../server/app.mjs'
import { MAP_VERSION } from '../src/earth/geography.ts'
import { unpack } from '../src/earth/transfer.ts'
import type { Room } from '../src/earth/types.ts'

async function benchmark(seats:number) {
  const dist=mkdtempSync(join(tmpdir(),'dynasty-bench-'))
  const server=createHost({dist,database:join(dist,'world.sqlite')})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  try {
    const origin='http://127.0.0.1:'+server.address().port
    const headers={'Content-Type':'application/json','X-OpenDynasty-Map':MAP_VERSION,origin}
    async function call(path:string,body?:object,token?:string) {
      const response=await fetch(origin+'/api/'+path,{
        method:body?'POST':'GET',body:JSON.stringify(body),
        headers:{...headers,...(token?{'X-OpenDynasty-View':token}:{})}
      })
      const json=await response.text()
      assert.equal(response.status,200,json.slice(0,200))
      return {data:JSON.parse(json),bytes:Buffer.byteLength(json),cookie:response.headers.get('set-cookie')}
    }
    const guest=await call('guest',{})
    Object.assign(headers,{cookie:guest.cookie!.split(';')[0],'X-OpenDynasty-User':guest.data.user})
    const {code,revision}=(await call('rooms',{civ:'finland',bots:seats-1,mapSeed:17})).data
    let current:Room=unpack((await call('rooms/start',{code,revision},'full')).data)!
    async function issue(command:object) {
      const start=performance.now()
      const response=await call('rooms/command',{code,revision:current.revision,command},current.viewToken)
      current=unpack(response.data,current)!
      return {ms:performance.now()-start,bytes:response.bytes,delta:!!response.data.delta}
    }
    await issue({type:'found',unit:1})
    for(const unit of [2,3]) await issue({type:'auto',unit})
    const times:number[]=[]
    let full=0,wire=0,patches=0
    while(current.view!.turn<120 && current.view!.winner===null) {
      const {ms,bytes,delta}=await issue({type:'end'})
      if(current.view!.turn<=80) continue
      times.push(ms)
      wire+=bytes
      if(delta) patches++
      const snapshot=await call('rooms/'+code)
      full+=snapshot.bytes
      assert.deepEqual(current.view,snapshot.data.view)
    }
    const samples=times.length
    assert.ok(samples>0)
    return {seats,samples,patches,meanFullBytes:Math.round(full/samples),meanWireBytes:Math.round(wire/samples),
      turnP95Ms:+times.sort((a,b)=>a-b)[Math.ceil(samples*.95)-1].toFixed(1)}
  } finally {
    server.close()
    await once(server,'close')
    rmSync(dist,{recursive:true,force:true})
  }
}
for(const seats of [2,8,16]) console.log(JSON.stringify(await benchmark(seats)))
