// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { world } from '../src/earth/geography.ts'
import { unpack } from '../src/earth/transfer.ts'
import { serve } from '../server/edge.mjs'

// D1's small prepared statement interface backed by real SQLite. The production
// worker gets its identity from the authenticated gateway, never a request body.
function server() {
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../drizzle/0000_worlds.sql',import.meta.url),'utf8'))
  const DB={
    prepare(sql:string) {
      const stmt=db.prepare(sql)
      function bound(...params:(string|number)[]) {
        return {
          bind:bound,
          first:async()=>stmt.get(...params)??null,
          all:async()=>({results:stmt.all(...params)}),
          run:async()=>({meta:{changes:stmt.run(...params).changes}})
        }
      }
      return bound()
    }
  }
  const base='https://earth.example'
  const call=async (name:string,path:string,body?:object,user?:string,map='720x360-hex-6',token?:string)=>{
    const headers=new Headers({origin:base,'Content-Type':'application/json','X-OpenDynasty-Map':map})
    if(token) headers.set('X-OpenDynasty-View',token)
    if(name) headers.set('oai-authenticated-user-id',name)
    if(user) headers.set('X-OpenDynasty-User',user)
    const result=await serve(new Request(base+'/api/'+path,{
      headers,method:body?'POST':'GET',body:JSON.stringify(body)
    }),{DB})
    return {status:result.status,data:await result.json()}
  }
  const client=async(name:string)=>{
    const session=await call(name,'session')
    assert.equal(session.status,200)
    assert.equal(session.data.managed,true)
    assert.ok(!JSON.stringify(session.data).includes(name))
    return (path:string,body?:object,map?:string,token?:string)=>call(name,'rooms'+path,body,session.data.user,map,token)
  }
  return {client,call,db}
}

test('online worlds bind seats to trusted identities, guard stale writes and survive a reconnect', async t=>{
  const {client,call,db}=server()
  t.after(()=>db.close())
  assert.equal((await call('','rooms')).status,401)
  const host=await client('first-player'),guest=await client('second-player')
  const room=await host('',{civ:'egypt',bots:0})
  assert.equal(room.status,200,JSON.stringify(room.data))
  const {code}=room.data
  assert.equal((await guest('/'+code)).status,404)
  assert.equal((await guest('/join',{code,civ:'egypt'})).status,409)
  const joined=await guest('/join',{code,civ:'china'})
  const start={code,revision:joined.data.revision}
  assert.equal((await guest('/start',start)).status,403)
  const launched=await host('/start',start)
  assert.equal(launched.data.view.turn,1)
  assert.equal(launched.data.view.self.civ,'egypt')
  const first={code,revision:launched.data.revision,command:{type:'end'}}
  const staleMap=await host('/command',first,'720x360')
  assert.equal(staleMap.status,412)
  assert.match(staleMap.data.error,/Reload/)
  const ends=await Promise.all([host('/command',first),host('/command',first)])
  assert.deepEqual(ends.map(x=>x.status).sort(),[200,409])
  const other=await guest('/'+code)
  assert.equal(other.data.view.self.civ,'china')
  assert.equal(other.data.view.turn,1)
  assert.ok(other.data.view.units.every(u=>u.owner===1))
  assert.equal((await guest('/'+code+'?since='+other.data.revision)).data.unchanged,true)
  const next=await guest('/command',{...first,revision:other.data.revision})
  assert.equal(next.data.view.turn,2)
  const restored=await client('first-player')
  assert.equal((await restored('')).data.rooms[0].turn,2)
  assert.equal((await restored('/'+code)).data.view.self.civ,'egypt')
  await guest('/leave',{code,revision:next.data.revision})
  const solo=await restored('/'+code)
  assert.equal(solo.data.view.players[1].bot,true)
  assert.equal((await restored('/leave',{code,revision:solo.data.revision})).status,200)
  assert.deepEqual((await restored('')).data.rooms,[])
})

test('managed hosts restore the room row with its seats and provide automatic saves only',async t=>{
  const original=server(),recovered=server()
  t.after(()=>{original.db.close(); recovered.db.close()})
  const name='recovery-player'
  const host=await original.client(name)
  const {code,revision}=(await host('',{civ:'egypt',bots:1,mapSeed:17})).data
  const started=await host('/start',{code,revision,frontier:true})
  const active=await host('/command',{code,revision:started.data.revision,command:{type:'found',unit:1}})
  assert.equal(active.status,200)
  const row=original.db.prepare('SELECT code,revision,members,state,updated FROM worlds WHERE code=?').get(code)!
  recovered.db.prepare('INSERT INTO worlds(code,revision,members,state,updated) VALUES(?,?,?,?,?)')
    .run(row.code,row.revision,row.members,row.state,row.updated)
  const owner=await recovered.client(name)
  const other=await recovered.client('another-identity')
  assert.equal((await other('/'+code)).status,404)
  assert.deepEqual((await owner('/'+code)).data,active.data)
  const user=(await recovered.call(name,'session')).data.user
  assert.equal((await recovered.call(name,'checkpoints',undefined,user)).status,404)
  for(const path of ['checkpoints','checkpoints/restore','guest','register','login'])
    assert.equal((await recovered.call(name,path,{},user)).status,404,path)
  const order={code,revision:active.data.revision,command:{type:'end'}}
  const played=await owner('/command',order)
  assert.equal(played.data.turn,2)
  assert.deepEqual(played,await host('/command',order))
  assert.deepEqual(await owner('/'+code),played)
})

test('managed solo guest cannot impersonate another seat and bots resolve after founding',async t=>{
  const {client,call,db}=server()
  t.after(()=>db.close())
  const host=await client('third-player')
  const created=await host('',{civ:'japan',bots:3})
  const {code,revision}=created.data
  const room=await host('/start',{code,revision})
  const settle={code,revision:room.data.revision,command:{type:'found',unit:1}}
  assert.notEqual((await call('third-player','rooms/command',settle,'somebody-else')).status,200)
  const first=await host('/command',settle)
  assert.equal(first.data.view.cities[0].name,'Kyoto')
  const second=await host('/command',{code,revision:first.data.revision,command:{type:'end'}})
  assert.equal(second.data.view.turn,2)
  assert.equal(second.data.view.players.length,4)
  assert.ok(second.data.view.self.science>0)
})

test('managed saved worlds expand old exploration and keep dense maps compact across reconnects',async t=>{
  const {client,db}=server()
  t.after(()=>db.close())
  const host=await client('map-migration')
  const created=await host('',{civ:'egypt',bots:1})
  const {code,revision}=created.data
  const room=await host('/start',{code,revision})
  const snapshot=()=>JSON.parse(db.prepare('SELECT state FROM worlds WHERE code=?').get(code)!.state as string)
  const state=snapshot()
  state.game.version=1
  for(const p of state.game.players) {
    p.explored=Array.from({length:1000},(_,i)=>i)
    p.news=[]
  }
  for(const u of state.game.units) u.tile=(u.owner===0?30:27)*180+105+u.id%4
  db.prepare('UPDATE worlds SET state=? WHERE code=?').run(JSON.stringify(state),code)
  const read=await host('/'+code)
  assert.equal(read.status,200)
  assert.equal(snapshot().game.version,1)
  assert.ok(read.data.view.explored.length>=16000)
  const command=await host('/command',{code,revision:room.data.revision,command:{type:'found',unit:1}},undefined,'full')
  assert.equal(command.status,200)
  const stored=snapshot()
  assert.equal(stored.game.version,2)
  assert.equal(typeof stored.game.players[0].explored,'string')
  assert.ok(stored.game.players[0].explored.length<45000)
  const resumed=await host('/'+code)
  assert.deepEqual(new Set(resumed.data.view.explored),new Set(command.data.view.explored))
  assert.deepEqual(resumed.data.view.cities,command.data.view.cities)
  const base=unpack(command.data)!
  const prior=base.view!.explored.slice()
  const next=await host('/command',{code,revision:base.revision,command:{type:'end'}},undefined,base.viewToken)
  assert.equal(next.data.delta.sortExplored,true)
  assert.equal(next.data.delta.changed.explored,undefined)
  const result=unpack(next.data,base)!
  assert.deepEqual(base.view!.explored,prior)
  assert.deepEqual(result.view!.explored,resumed.data.view.explored.concat(next.data.delta.additions))
  const storedView=(await host('/'+code)).data.view
  assert.deepEqual(new Set(result.view!.explored),new Set(storedView.explored))
  assert.ok(JSON.stringify(next.data).length<JSON.stringify(storedView).length/10)
})

test('managed maps are fixed by the host at creation and survive commands, lists and reconnects',async t=>{
  const {client,db}=server()
  t.after(()=>db.close())
  const host=await client('world-builder'), guest=await client('traveler')
  const options={civ:'japan',bots:0,mapSeed:429}
  const old='720x360-hex-5'
  assert.equal((await host('',options,old)).status,412)
  for(const mapSeed of [null,0,-1,1.2,2147483648,'10',true,{},[]])
    assert.equal((await host('',{...options,mapSeed})).status,400)
  assert.deepEqual((await host('')).data.rooms,[])
  const lobby=await host('',options)
  const {code}=lobby.data
  assert.equal(lobby.data.mapSeed,options.mapSeed)
  assert.equal((await guest('/'+code)).status,404)
  const joined=await guest('/join',{code,civ:'egypt',mapSeed:123})
  assert.equal(joined.data.mapSeed,options.mapSeed)
  const start={code,revision:joined.data.revision,mapSeed:123}
  assert.equal((await guest('/start',start)).status,403)
  const first=await host('/start',start)
  assert.equal(first.data.view.mapSeed,options.mapSeed)
  const settle={code,revision:first.data.revision,command:{type:'found',unit:1}}
  assert.equal((await host('/command',settle,old)).status,412)
  const founded=await host('/command',settle)
  assert.equal(founded.data.view.cities[0].name,'Kyoto')
  assert.equal((await guest('/'+code)).data.view.mapSeed,options.mapSeed)
  const earth=await host('',{civ:'japan',bots:1})
  const other=await host('/start',{code:earth.data.code,revision:earth.data.revision})
  assert.equal('mapSeed' in other.data,false)
  assert.equal('mapSeed' in other.data.view,false)
  const reconnected=await client('world-builder')
  const rooms=(await reconnected('')).data.rooms
  assert.equal(rooms.find((r:{code:string})=>r.code===code).mapSeed,options.mapSeed)
  assert.deepEqual((await reconnected('/'+code)).data,founded.data)
  assert.deepEqual((await reconnected('/'+earth.data.code)).data,other.data)
})

test('managed games reserve up to fifteen bot seats, lock the host difficulty and default old rooms to Normal',async t=>{
  const {client,db}=server()
  t.after(()=>db.close())
  const host=await client('full-table'), guest=await client('visitor')
  const opts={civ:'finland',bots:15,difficulty:'hard'}
  for(const bots of [16,-1,1.5,'15',null])
    assert.equal((await host('',{...opts,bots})).status,400)
  for(const difficulty of ['Normal','',1,{},['easy'],null])
    assert.equal((await host('',{...opts,difficulty})).status,400)
  assert.deepEqual((await host('')).data.rooms,[])
  const {code,revision}=(await host('',opts)).data
  assert.equal((await guest('/join',{code,civ:'rome'})).status,409)
  const launch=await host('/start',{code,revision,difficulty:'easy'})
  assert.equal(launch.data.view.players.length,16)
  assert.equal(launch.data.view.difficulty,'hard')
  const game=await host('/command',{code,revision:launch.data.revision,command:{type:'end'},difficulty:'easy'})
  assert.equal(game.data.turn,2)
  assert.equal(game.data.view.difficulty,'hard')
  assert.equal((await host('')).data.rooms[0].difficulty,'hard')
  assert.deepEqual((await host('/'+code)).data,game.data)
  const old=await host('',{civ:'japan',bots:2})
  assert.equal(old.data.difficulty,'normal')
  const initial=await host('/start',old.data)
  db.prepare("UPDATE worlds SET state=json_remove(state,'$.difficulty','$.game.difficulty') WHERE code=?").run(old.data.code)
  assert.deepEqual((await host('/'+old.data.code)).data,initial.data)
  const {rooms}=(await host('')).data
  assert.equal(rooms.find((r:{code:string})=>r.code===old.data.code).difficulty,'normal')
})

test('managed solo frontiers require a boolean choice, an immutable seed and exactly one bot',async t=>{
  const {client,db}=server()
  t.after(()=>db.close())
  const host=await client('river-host')
  for(const options of [{bots:1},{bots:2,mapSeed:17}]) {
    const {code,revision}=(await host('',{civ:'finland',...options})).data
    assert.equal((await host('/start',{code,revision,frontier:true,mapSeed:17})).status,400)
  }
  const {code,revision}=(await host('',{civ:'finland',bots:1,mapSeed:17})).data
  assert.equal((await host('/start',{code,revision,frontier:'yes'})).status,400)
  const started=await host('/start',{code,revision,frontier:true})
  assert.equal(started.status,200)
  assert.equal(started.data.view.frontier.crossing,192363)
  assert.equal((await host('')).data.rooms.find(r=>r.code===code).frontier,true)
  const seek=await host('/command',{code,revision:started.data.revision,command:{type:'seek',unit:3}})
  assert.equal(seek.data.view.units[2].seeking,true)
  assert.deepEqual((await host('/'+code)).data,seek.data)
})

test('managed clocks resolve a missed deadline once, including a conditional poll',async t=>{
  t.mock.timers.enable({apis:['Date'],now:1_800_000_000_000})
  const {client,db}=server()
  t.after(()=>db.close())
  const a=await client('clock-host'),b=await client('clock-other')
  const {code}=(await a('',{civ:'egypt',bots:0,clockMinutes:60})).data
  const joined=await b('/join',{code,civ:'rome'})
  const game=(await a('/start',{code,revision:joined.data.revision})).data
  assert.equal(game.clock.deadline,Date.now()+3600000)
  assert.equal((await b('/clock',{code,revision:game.revision,pause:true})).status,403)
  const paused=(await a('/clock',{code,revision:game.revision,pause:true})).data
  t.mock.timers.tick(4000000)
  assert.equal((await b('/'+code)).data.turn,1)
  const now=(await a('/clock',{code,revision:paused.revision,pause:false})).data
  const url='/'+code+'?since='+now.revision
  t.mock.timers.tick(3899999)
  assert.equal((await b(url)).data.unchanged,true)
  t.mock.timers.tick(1)
  await Promise.all([a(url),b(url)])
  const next=(await b('/'+code)).data
  assert.equal(next.turn,2)
  assert.equal(next.revision,now.revision+1)
  assert.match(next.view.self.news.at(-1).text,/keep your seat/)
  assert.equal(next.view.self.bot,false)
})

test('managed retries confirm the same purchase and never publish private receipt contents',async t=>{
  const {client,db}=server()
  t.after(()=>db.close())
  const host=await client('retry-host'),other=await client('retry-friend')
  const {code}=(await host('',{civ:'egypt',bots:0})).data
  const joined=await other('/join',{code,civ:'rome'})
  const start=(await host('/start',{code,revision:joined.data.revision})).data
  const founded=(await host('/command',{code,revision:start.revision,command:{type:'found',unit:1}})).data
  const ordered=(await host('/command',{code,revision:founded.revision,command:{type:'build',city:founded.view.cities[0].id,choice:'warrior'}})).data
  const purchase={code,revision:ordered.revision,requestId:'a'.repeat(32),command:{type:'rush',city:founded.view.cities[0].id}}
  const [paid,retry]=await Promise.all([host('/command',purchase),host('/command',purchase)])
  assert.equal(paid.status,200)
  assert.deepEqual(paid,retry)
  assert.equal(paid.data.ack.id,purchase.requestId)
  assert.equal(paid.data.revision,ordered.revision+1)
  assert.ok(paid.data.view.self.gold<founded.view.self.gold)
  assert.equal((await host('/command',{...purchase,command:{type:'end'}})).status,409)
  assert.equal((await other('/command',purchase)).status,409)
  assert.ok(!JSON.stringify((await other('/'+code)).data).includes(purchase.requestId))
})

test('D1 worker uses private deltas and returns the full projection when the token is unknown',async t=>{
  const {client,call,db}=server()
  t.after(()=>db.close())
  const host=await client('delta')
  const user=(await call('delta','session')).data.user
  const {code,revision}=(await host('',{civ:'finland',bots:1})).data
  const first=(await call('delta','rooms/start',{code,revision},user,undefined,'full')).data
  assert.ok(first.viewToken&&!('explored' in first.view.self))
  const base=unpack(first)!
  const second=await call('delta','rooms/command',{code,revision:base.revision,command:{type:'found',unit:1}},
    user,undefined,base.viewToken)
  assert.ok(second.data.delta)
  const full=(await host('/'+code)).data
  assert.deepEqual(unpack(second.data,base)!.view,full.view)
  const fallback=(await call('delta','rooms/'+code,undefined,user,undefined,'missing')).data
  assert.ok(fallback.view && !fallback.delta)
  assert.deepEqual(unpack(fallback)!.view,full.view)
})

test('interleaved D1 campaigns keep positions and exploration identical to isolated simulation',async t=>{
  const {client,db}=server()
  t.after(()=>db.close())
  const earth=world
  const commands=[{type:'found',unit:1},{type:'auto',unit:2},{type:'auto',unit:3},
    ...Array.from({length:16},()=>({type:'end'}))]
  const rooms=[{mapSeed:undefined,bots:1},{mapSeed:17,bots:1},{mapSeed:17,bots:15},{mapSeed:3901,bots:7}]
  // Complete each reference independently before submitting any requests.
  const reference=rooms.map(({mapSeed,bots})=>{
    let game=createGame(['finland'],bots,mapSeed,'normal',false,'living')
    for(const command of commands) game=applyCommand(game,0,command)
    return JSON.parse(JSON.stringify(game))
  })
  await Promise.all(rooms.map(async(options,index)=>{
    const call=await client('parallel-'+index)
    const {code,revision}=(await call('',{civ:'finland',...options})).data
    let current=(await call('/start',{code,revision})).data
    for(const command of commands) {
      const result=await call('/command',{code,revision:current.revision,command})
      assert.equal(result.status,200,result.data.error)
      current=result.data
      assert.equal(world,earth)
    }
    const saved=JSON.parse(db.prepare('SELECT state FROM worlds WHERE code=?').get(code).state).game
    assert.deepEqual(saved,reference[index])
    const view=JSON.parse(JSON.stringify(project(reference[index],0)))
    assert.deepEqual((await call('/'+code)).data.view,view)
  }))
})

test('private Hall projections show the winner and route on older games without downloading a world',async t=>{
  const {client,db}=server()
  t.after(()=>db.close())
  const host=await client('hall-player'),other=await client('hall-outsider')
  const {code,revision}=(await host('',{civ:'india',bots:1})).data
  await host('/start',{code,revision})
  assert.equal((await host('')).data.rooms[0].result,undefined)
  const state=JSON.parse(db.prepare('SELECT state FROM worlds WHERE code=?').get(code)!.state as string)
  state.status='finished'
  state.game.version=1
  state.game.winner=1
  for(const [route,projects] of [['earth',['orbit']],['mars',['orbit','reactor','habitat','colony']]] as const) {
    state.game.players[1].projects=projects
    db.prepare('UPDATE worlds SET state=? WHERE code=?').run(JSON.stringify(state),code)
    const row=(await host('')).data.rooms[0]
    assert.deepEqual(row.result,{civ:state.game.players[1].civ,route})
    assert.ok(!('game' in row || 'view' in row || 'lastProject' in row))
    assert.deepEqual((await other('')).data.rooms,[])
  }
})

test('managed players can set and change a world alias independently of the gateway identity',async t=>{
  const {client,db}=server()
  t.after(()=>db.close())
  const host=await client('first-player'),guest=await client('second-player'),other=await client('observer')
  const {code}= (await host('',{civ:'finland',bots:0,displayName:'Lumi'})).data
  const join=(await guest('/join',{code,civ:'spain',displayName:'Mar'})).data
  const a=(await host('/start',{code,revision:join.revision})).data
  const edit={code,revision:a.revision,displayName:'Taivas'}
  assert.equal((await other('/name',edit)).status,404)
  assert.equal((await host('/name',{...edit,displayName:42})).status,400)
  const b=(await host('/name',edit)).data
  assert.deepEqual(b.view,a.view)
  assert.equal(b.host,a.host)
  assert.equal((await host('/name',edit)).status,409)
  const peer=(await guest('/'+code+'?since='+a.revision)).data
  assert.equal(peer.players[0].displayName,'Taivas')
  assert.equal(peer.players[1].displayName,'Mar')
  assert.equal((await host('')).data.rooms[0].players[0].displayName,'Taivas')
})

test('managed seats get separate private labels without checkpoints or name disclosure',async t=>{
  const {client,db,call}=server()
  t.after(()=>db.close())
  const host=await client('local-host'),guest=await client('friend'),other=await client('other')
  const {code,revision}= (await host('',{civ:'egypt',bots:0})).data
  const label={code,revision,title:'Private world'}
  assert.equal((await other('/title',label)).status,404)
  assert.equal((await host('/title',{...label,title:'<>!'})).status,400)
  const named=await host('/title',label)
  assert.equal(named.data.title,label.title)
  const joined=await guest('/join',{code,civ:'finland'})
  assert.ok(!JSON.stringify(joined.data).includes(label.title))
  const game=await host('/start',{code,revision:joined.data.revision})
  const next=await guest('/title',{code,revision:game.data.revision,title:'Our coast'})
  assert.equal(next.data.title,'Our coast')
  assert.equal(next.data.turn,game.data.turn)
  assert.ok(!JSON.stringify(next.data).includes(label.title))
  const latest=(await host('')).data
  assert.equal(latest.rooms[0].title,label.title)
  assert.ok(!JSON.stringify(latest).includes('Our coast'))
  assert.equal((await call('local-host','checkpoints')).status,404)
})
