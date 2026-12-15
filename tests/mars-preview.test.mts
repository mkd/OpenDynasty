// SPDX-License-Identifier: AGPL-3.0-only
import { once } from 'node:events'
import { mkdtempSync,writeFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import test from 'node:test'
import { MAP_VERSION } from '../src/earth/geography.ts'
import { exhibit } from '../deploy/subpath/mars-preview.mjs'

test('the isolated Mac exhibit reaches Mars from a real turn and issues one guest only',async t=>{
  const dist=mkdtempSync(join(tmpdir(),'od-mars-dist-'))
  writeFileSync(join(dist,'index.html'),'ready')
  const {server,code}=exhibit(dist)
  t.after(async()=>{
    server.close()
    await once(server,'close')
    rmSync(dist,{recursive:true,force:true})
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const welcome=await fetch(origin)
  assert.equal(await welcome.text(),'ready')
  const cookie=welcome.headers.get('set-cookie')!.split(';')[0]
  assert.match(cookie,/^od_preview_mars=/)
  assert.equal((await fetch(origin)).headers.has('set-cookie'),false)
  const api=origin+'/api/rooms/'
  assert.equal((await fetch(api+code)).status,401)
  const {user}=await (await fetch(origin+'/api/session',{headers:{cookie}})).json()
  const headers={cookie,origin,'x-opendynasty-user':user,'x-opendynasty-map':MAP_VERSION,'content-type':'application/json'}
  const start=await (await fetch(api+code,{headers})).json()
  assert.equal(start.view.turn,260)
  assert.equal(start.view.winner,null)
  assert.equal(start.view.cities.find((c:{name:string})=>c.name==='Ulvila').building,'colony')
  const result=await fetch(api+'command',{method:'POST',headers,
    body:JSON.stringify({code,revision:start.revision,command:{type:'end'}})})
  assert.equal(result.status,200)
  const {view}=await result.json()
  assert.equal(view.winner,0)
  assert.ok(view.self.projects.includes('colony'))
  assert.equal(view.turn,260)
})
