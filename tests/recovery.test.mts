// SPDX-License-Identifier: AGPL-3.0-only
// This drill never opens a configured data directory. An optional, trusted
// checkout supplies the old server implementation, never its database.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import type { Room, View } from '../src/earth/types.ts'

const current=resolve(import.meta.dirname,'..')
const previous=process.env.OD_RESTORE_PREVIOUS ? resolve(process.env.OD_RESTORE_PREVIOUS) : current
type Identity={user:string,cookie:string}
const revision=({code,revision}:Room)=>({code,revision})
const filename=(dir:string)=>join(dir,'campaigns.sqlite')
const digest=(dir:string)=>createHash('sha256').update(readFileSync(filename(dir))).digest('hex')

function checkOffline(dir:string,invalidate=false) {
  const db=new DatabaseSync(filename(dir),{readOnly:!invalidate})
  try {
    assert.equal(db.prepare('PRAGMA integrity_check').get()!.integrity_check,'ok')
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
    if(invalidate) assert.ok(db.prepare('DELETE FROM sessions').run().changes>=2)
    return db.prepare('PRAGMA table_info(seats)').all().map(row=>row.name)
  } finally {db.close()}
}

async function start(checkout:string,dir:string,dist:string) {
  const load=(path:string)=>import(pathToFileURL(join(checkout,path)).href)
  const {createHost}=await load('server/app.mjs')
  const {MAP_VERSION:map}=await load('src/earth/grid.ts')
  const server=createHost({database:filename(dir),dist,cookiePath:'/opendynasty/'})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  async function request(path:string,identity?:Identity,body?:object,expected=200,version=map) {
    const response=await fetch(origin+'/api/'+path,{
      method:body?'POST':'GET',body:JSON.stringify(body),
      headers:{origin,'Content-Type':'application/json','X-OpenDynasty-Map':version,
        ...(identity?{cookie:identity.cookie,'X-OpenDynasty-User':identity.user}:{})}
    })
    const data=await response.json()
    assert.equal(response.status,expected,path+' '+(data.error??''))
    assert.equal(response.headers.get('cache-control'),'no-store')
    return {data,response}
  }
  async function identify(action:'register'|'login',user:string,password:string):Promise<Identity> {
    const {data,response}=await request(action,undefined,{user,password})
    assert.equal(data.user,user)
    const cookie=response.headers.get('set-cookie')!
    assert.match(cookie,/; Path=\/opendynasty\/; HttpOnly; SameSite=Strict;/)
    return {user,cookie:cookie.split(';')[0]}
  }
  const api=async(path:string,who:Identity,body?:object)=>(await request(path,who,body)).data
  const order=(room:Room,who:Identity,command:object)=>api('rooms/command',who,{...revision(room),command})
  const advance=(room:Room,who:Identity)=>order(room,who,{type:'end'})
  async function close() {
    const done=once(server,'close')
    server.close()
    await done
  }
  return {api,request,identify,map,order,advance,close}
}

// Old campaigns can acquire translations on newly generated reports. Keep
// every other field in the comparison, including the original English text.
function position(v:View) {
  return {...v,self:{...v.self,news:v.self.news.map(({key,params,...entry})=>entry)}}
}

test('a stopped SQLite backup survives a clean-host restore, play and rollback',async t=>{
  const root=mkdtempSync(join(tmpdir(),'od-recovery-'))
  const dist=join(root,'static'),source=join(root,'source'),backup=join(root,'offline')
  let host:Awaited<ReturnType<typeof start>>|undefined
  t.after(async()=>{
    await host?.close()
    rmSync(root,{recursive:true,force:true})
  })
  mkdirSync(dist)
  mkdirSync(source)
  const password=randomBytes(24).toString('hex')
  host=await start(previous,source,dist)
  const oldMap=host.map
  const a=await host.identify('register','Delta',password)
  const b=await host.identify('register','River',password)
  const solo=await host.api('rooms',a,{civ:'egypt',bots:1,mapSeed:17,difficulty:'hard'})
  let frontier=await host.api('rooms/start',a,{...revision(solo),frontier:true})
  frontier=await host.order(frontier,a,{type:'found',unit:1})
  frontier=await host.order(frontier,a,{type:'seek',unit:3})
  for(let i=0;i<4;i++) frontier=await host.advance(frontier,a)
  const name='Harbor · turn '+frontier.turn
  const {id}=await host.api('checkpoints',a,{...revision(frontier),name})
  const nextSolo=await host.advance(frontier,a)
  const lobby=await host.api('rooms',a,{civ:'japan',bots:0})
  const joined=await host.api('rooms/join',b,{code:lobby.code,civ:'finland'})
  const game=await host.api('rooms/start',a,revision(joined))
  const founded=await host.order(game,a,{type:'found',unit:1})
  const pending=await host.advance(founded,a)
  assert.equal(pending.view.self.ready,true)
  const second=await host.api('rooms/'+pending.code,b)
  assert.equal(second.view.self.ready,false)
  assert.equal(second.view.me,1)
  await host.request('checkpoints',a,{...revision(pending),name:'Shared'},404)
  await host.close()
  host=undefined
  cpSync(source,backup,{recursive:true,errorOnExist:true,force:false})
  const sha=digest(backup)
  assert.equal(digest(source),sha)
  const schema=checkOffline(backup)

  // Resolve the waiting round once on the original release as an oracle.
  // Never run either implementation against the archived database.
  host=await start(previous,source,dist)
  const expected=await host.advance(second,b)
  assert.equal(expected.turn,second.turn+1)
  await host.close()
  host=undefined

  for(const [phase,code] of [['upgrade',current],['rollback',previous]] as const) {
    const copy=join(root,phase)
    cpSync(backup,copy,{recursive:true,errorOnExist:true,force:false})
    assert.equal(digest(copy),sha)
    checkOffline(copy,true)
    host=await start(code,copy,dist)
    for(const stale of [a,b]) await host.request('rooms',stale,undefined,409)
    const owner=await host.identify('login',a.user,password)
    const partner=await host.identify('login',b.user,password)
    const stale=oldMap===host.map?'obsolete-grid':oldMap
    await host.request('rooms/'+pending.code,owner,undefined,412,stale)
    await host.request('checkpoints/restore',owner,{id},412,stale)
    const list=await host.api('rooms',owner)
    assert.equal(list.rooms.length,2,'no later room or rejected restore should survive')
    const waiting=await host.api('rooms/'+pending.code,owner)
    assert.deepEqual(waiting,pending)
    assert.deepEqual(await host.api('rooms/'+pending.code,partner),second)
    const resumed=await host.advance(second,partner)
    assert.equal(resumed.revision,second.revision+1)
    assert.deepEqual(position(resumed.view),position(expected.view))
    await host.request('rooms/command',partner,{...revision(second),command:{type:'end'}},409)
    assert.deepEqual((await host.api('checkpoints',partner)).saves,[])
    await host.request('checkpoints/restore',partner,{id},404)
    const {saves}=await host.api('checkpoints',owner)
    assert.equal(saves.length,1)
    assert.equal(saves[0].name,name)
    assert.equal(saves[0].id,id)
    assert.equal(saves[0].frontier,true)
    const restored=await host.api('checkpoints/restore',owner,{id})
    assert.notEqual(restored.code,frontier.code)
    assert.deepEqual(restored.view,frontier.view)
    const advanced=await host.advance(restored,owner)
    assert.equal(advanced.turn,frontier.turn+1)
    assert.deepEqual(position(advanced.view),position(nextSolo.view))
    assert.deepEqual(await host.api('rooms/'+nextSolo.code,owner),nextSolo)
    assert.deepEqual((await host.api('checkpoints',owner)).saves,saves)
    if(phase==='upgrade') {
      // A candidate-only world must disappear with the candidate database.
      const fresh=await host.api('rooms',owner,{civ:'china',bots:1})
      const modern=await host.api('rooms/start',owner,revision(fresh))
      assert.equal(modern.view.modern,true)
      assert.equal((await host.advance(modern,owner)).turn,2)
    }
    t.diagnostic(phase+' '+oldMap+' → '+host.map+' | live '+pending.turn+' → '+resumed.turn+
      ' | named '+frontier.turn+' → '+advanced.turn)
    await host.close()
    host=undefined
    const columns=checkOffline(copy)
    if(phase==='rollback') assert.deepEqual(columns,schema)
    else assert.ok(columns.includes('order_history'))
    assert.equal(digest(backup),sha)
  }
})
