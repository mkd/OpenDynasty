// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { test, type TestContext } from 'node:test'
import { createGame, project } from '../src/earth/engine.ts'
import { createHost } from '../server/app.mjs'
import type { Room } from '../src/earth/types.ts'

type Session = { user: string, cookie: string }
type Body = Record<string, unknown>

async function fixture(t: TestContext, config = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'dynasty-rooms-'))
  const database = join(dir, 'worlds.sqlite')
  const dist = join(dir, 'static')
  mkdirSync(dist)
  let server, base = ''
  async function close() {
    server.close()
    await once(server, 'close')
  }
  async function restart() {
    if (server) await close()
    server = createHost({ dist, database, ...config })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port
  }
  t.after(async () => {
    if (server?.listening) await close()
    rmSync(dir, { recursive: true, force: true })
  })
  await restart()
  function request(path: string, session?: Session, body?: Body, map = '720x360-hex-6') {
    return fetch(base + '/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'X-OpenDynasty-Map': map, origin: base, 'content-type': 'application/json',
        cookie: session?.cookie ?? '',
        ...(session?.user ? {'X-OpenDynasty-User': session.user} : {}),
      },
      body: JSON.stringify(body),
    })
  }
  async function identify(path = 'guest', data: Body = {}, session?: Session) {
    const response = await request(path, session, data)
    const result = await response.json()
    assert.equal(response.status, 200, result.error)
    const cookie = response.headers.get('set-cookie')!.split(';')[0]
    return {user: result.user as string, cookie}
  }
  async function room(path: string, session: Session, body?: Body): Promise<Room> {
    const response = await request('rooms' + path, session, body)
    const data = await response.json()
    assert.equal(response.status, 200, data.error)
    return data
  }
  async function create(session: Session, bots: number) {
    return room('', session, { civ: 'egypt', bots })
  }
  return { request, room, identify, create, restart, database }
}

test('private rooms enforce guest identity, membership, seat limits and host-only start', async t => {
  const { request, room, identify, create } = await fixture(t)
  const [a, b, outsider] = await Promise.all([identify(), identify(), identify()])
  const { code, revision } = await create(a, 14)
  assert.equal((await request('rooms')).status, 401)
  assert.equal((await request('rooms/' + code, b)).status, 404)
  assert.equal((await request('rooms/' + code, a, undefined, '180x90')).status, 412)
  const staleMap=await request('rooms/' + code, a, undefined, '720x360')
  assert.equal(staleMap.status, 412)
  assert.match((await staleMap.json()).error, /Reload/)
  assert.equal((await request('rooms/start', a, {code, revision}, '')).status, 412)
  assert.equal((await request('rooms/' + code, { ...a, user: b.user })).status, 409)
  assert.equal((await request('rooms', { ...b, user: '' }, { civ: 'rome', bots: 1 })).status, 400)
  assert.equal((await request('rooms', b, { civ: 'not-a-civ', bots: 3 })).status, 400)
  assert.equal((await request('rooms', b, { civ: 'china', bots: 16 })).status, 400)
  assert.equal((await request('rooms/join', b, { code, civ: 'egypt' })).status, 409)
  const joined = await room('/join', b, { code: code.toLowerCase(), civ: 'rome' })
  assert.equal(joined.revision, revision + 1)
  assert.equal(joined.players.length, 2)
  assert.equal(joined.view, null)
  const poll = 'rooms/' + code + '?since=' + joined.revision
  assert.deepEqual(await (await request(poll, b)).json(), { unchanged: true, revision: joined.revision })
  assert.equal((await request(poll, outsider)).status, 404)
  assert.equal((await request('rooms/join', outsider, { code, civ: 'china' })).status, 409)
  assert.equal((await request('rooms/start', b, { code, revision: joined.revision })).status, 403)
  assert.equal((await request('rooms/start', a, { code, revision })).status, 409)
  const world = await room('/start', a, { code, revision: joined.revision })
  assert.deepEqual(await (await request(poll, a)).json(), world)
  assert.equal(world.view!.players.length, 16)
  assert.equal(world.view!.players.filter(p => p.bot).length, 14)
  assert.equal((await request('rooms/command', outsider, { code, revision: world.revision, command: {type:'end'} })).status, 404)
  assert.deepEqual(await (await request('rooms', outsider)).json(), { rooms: [] })
  const { view, ...summary } = world
  assert.deepEqual(await (await request('rooms', b)).json(), { rooms: [summary] })
})

test('two browsers see only their own units and commit a shared turn exactly once across restart', async t => {
  const { request, room, identify, create, restart } = await fixture(t)
  const a = await identify(), b = await identify()
  const { code, revision } = await create(a, 0)
  assert.equal((await request('rooms/start', a, {code, revision})).status, 409)
  const joined = await room('/join', b, { code, civ: 'china' })
  const initial = await room('/start', a, { code, revision: joined.revision })
  const second = await room('/' + code, b)
  assert.equal(initial.view!.me, 0)
  assert.equal(second.view!.me, 1)
  assert.equal(initial.view!.self.civ, 'egypt')
  assert.equal(second.view!.self.civ, 'china')
  assert.equal(initial.view!.units.length, 4)
  assert.equal(second.view!.units.length, 4)
  assert.ok(!('game' in second))
  const settler = initial.view!.units.find(u => u.kind === 'settler')!
  assert.ok(!second.view!.units.some(u => u.id === settler.id))
  const founding = { code, revision: initial.revision, command: { type: 'found', unit: settler.id } }
  assert.equal((await request('rooms/command', b, founding)).status, 400)
  assert.equal((await request('rooms/command', a, {...founding, command: {type:'retire'}})).status, 400)
  const founded = await room('/command', a, founding)
  assert.equal(founded.view!.cities.length, 1)
  assert.equal((await room('/' + code, b)).view!.cities.length, 0)
  const first = await room('/command', a, { code, revision: founded.revision, command: { type: 'end' } })
  assert.equal(first.turn, initial.turn)
  await restart()
  assert.deepEqual(await room('/' + code, a), first)
  const end = { code, revision: first.revision, command: {type:'end'} }
  const simultaneous = await Promise.all([request('rooms/command', b, end), request('rooms/command', b, end)])
  assert.deepEqual(simultaneous.map(res => res.status).sort(), [200, 409])
  const advanced = await room('/' + code, a)
  assert.equal(advanced.turn, initial.turn + 1)
  assert.equal(advanced.revision, first.revision + 1)
  assert.equal((await request('rooms/command', b, end)).status, 409)
  await restart()
  assert.deepEqual(await room('/' + code, a), advanced)
})

test('leaving a lobby transfers host and a live seat becomes a bot without shifting other players', async t => {
  const { request, room, identify, create } = await fixture(t)
  const a = await identify(), b = await identify(), c = await identify()
  const { code } = await create(a, 1)
  await room('/join', b, { code, civ: 'rome' })
  const joined = await room('/join', c, { code, civ: 'china' })
  assert.equal((await request('rooms/leave', a, { code, revision: joined.revision })).status, 200)
  const lobby = await room('/' + code, b)
  assert.equal(lobby.host, b.user)
  const started = await room('/start', b, { code, revision: lobby.revision })
  assert.equal(started.view!.me, 0)
  const ended = await room('/command', c, { code, revision: started.revision, command: {type:'end'} })
  assert.equal((await request('rooms/leave', b, { code, revision: ended.revision })).status, 200)
  const remaining = await room('/' + code, c)
  assert.equal(remaining.view!.me, 1)
  assert.equal(remaining.view!.self.civ, 'china')
  assert.equal(remaining.view!.players[0].bot, true)
  assert.equal(remaining.host, c.user)
  assert.equal(remaining.bots, 2)
  assert.equal(remaining.turn, started.turn + 1)
  assert.equal((await request('rooms/' + code, b)).status, 404)
  assert.equal((await request('rooms/leave', c, { code, revision: remaining.revision })).status, 200)
  assert.deepEqual(await (await request('rooms', c)).json(), { rooms: [] })
})

test('registering as a guest keeps the world and supports a second signed-in browser', async t => {
  const { request, room, identify, create } = await fixture(t)
  const guest = await identify()
  const lobby = await create(guest, 2)
  const world = await room('/start', guest, {code:lobby.code, revision:lobby.revision})
  const credentials = { user: 'Atlas', password: 'a long test-only password' }
  const first = await identify('register', credentials, guest)
  assert.equal((await request('rooms', guest)).status, 409)
  const signedIn = await identify('login', credentials)
  const recovered = await room('/' + world.code, signedIn)
  assert.equal(recovered.host, first.user)
  assert.ok(recovered.revision > world.revision)
  assert.deepEqual(recovered.view, world.view)
  assert.deepEqual(await (await request('guest', signedIn, {})).json(), { user: first.user })
  const other = await identify()
  const otherLobby = await create(other, 1)
  assert.equal((await request('register', other, credentials)).status, 409)
  assert.deepEqual(await room('/' + otherLobby.code, other), otherLobby)
})

test('operators can close guest access independently of accounts', async t => {
  const { request, identify, create } = await fixture(t, { guest:false })
  assert.equal((await request('guest', undefined, {})).status, 403)
  const user = await identify('register', { user:'Player', password:'a long test-only password' })
  assert.equal((await create(user, 1)).host, user.user)
})

test('a solo world persists bot turns, reaches a final result and rejects further orders', async t => {
  const { request, room, identify, create, restart } = await fixture(t)
  const solo = await identify()
  const {code, revision} = await create(solo, 1)
  let world = await room('/start', solo, {code, revision})
  const settler = world.view!.units.find(u => u.owner === 0 && u.kind === 'settler')!
  const order = async (command: Body) => {
    world = await room('/command', solo, { code, revision: world.revision, command })
  }
  await order({type:'found', unit:settler.id})
  // Let the rival advance while this human manages only one settlement.
  for (let i = 0; i < 500 && world.status === 'active'; i++) await order({type:'end'})
  assert.equal(world.status, 'finished')
  assert.notEqual(world.view!.winner, null)
  await restart()
  const records = (await (await request('rooms',solo)).json()).rooms
  assert.deepEqual(records[0].result,{civ:world.view!.players[world.view!.winner!].civ,route:'mars'})
  assert.ok(!('view' in records[0] || 'lastProject' in records[0]))
  assert.deepEqual((await (await request('rooms',await identify())).json()).rooms,[])
  assert.deepEqual(await room('/' + code, solo), world)
  const after = await request('rooms/command', solo, { code, revision: world.revision, command: {type:'end'} })
  assert.equal(after.status, 409)
})

test('named solo saves survive registration and restart, restore independently, and remain private', async t => {
  const {request, identify, create, room, restart} = await fixture(t)
  const guest = await identify(), other = await identify()
  const lobby = await create(guest, 2)
  const start = await room('/start', guest, lobby)
  const {code,revision} = start, save = {name:'The Nile',code,revision}
  assert.equal((await request('checkpoints')).status,401)
  assert.equal((await request('checkpoints',other,save)).status,404)
  assert.equal((await request('checkpoints',guest,{...save,name:'<tag>'})).status,400)
  const {id} = await (await request('checkpoints',guest,{...save,game:{turn:99}})).json()
  assert.ok(Number.isInteger(id))
  await room('/command',guest,{code,revision,command:{type:'end'}})
  assert.equal((await request('checkpoints',guest,save)).status,409)
  const creds={user:'Nile',password:'An old boat sailing north'}
  const name=await identify('register',creds,guest)
  await request('logout',name,{})
  await restart()
  const account=await identify('login',creds)
  const {saves}=await (await request('checkpoints',account)).json()
  assert.equal(saves.length,1)
  assert.equal(saves[0].name,save.name)
  assert.equal(saves[0].game,undefined)
  for(const path of ['restore','delete'])
    assert.equal((await request('checkpoints/'+path,other,{id})).status,404)
  const restored=await (await request('checkpoints/restore',account,{id})).json()
  assert.notEqual(restored.code,code)
  assert.equal(restored.title,save.name)
  assert.equal((await room('/'+code,account)).title,save.name)
  assert.deepEqual(restored.view,start.view)
  assert.equal((await room('/'+code,account)).turn,2)
  assert.equal((await request('checkpoints/delete',account,{id})).status,200)
  assert.equal((await request('checkpoints/restore',account,{id})).status,404)
  assert.equal((await room('/'+restored.code,account)).turn,1)
  const shared=await create(account,0)
  const both=await room('/join',other,{code:shared.code,civ:'rome'})
  const game=await room('/start',account,both)
  assert.equal((await request('checkpoints',account,{...game,name:'Shared'})).status,404)
})

test('only creation sets the map and all seats keep it across a lobby restart and host transfer', async t => {
  const {request, room, identify, restart} = await fixture(t)
  const host=await identify(), guest=await identify(), friend=await identify()
  const options={civ:'japan',bots:0,mapSeed:2147483647,difficulty:'easy'}
  const old='720x360-hex-5'
  assert.equal((await request('rooms',host,options,old)).status,412)
  for(const mapSeed of [null,0,-1,1.2,2147483648,'10',true,{},[]])
    assert.equal((await request('rooms',host,{...options,mapSeed})).status,400)
  assert.deepEqual((await (await request('rooms',host)).json()).rooms,[])
  const {code}=await room('',host,options)
  assert.equal((await request('rooms/'+code,guest)).status,404)
  const joined=await room('/join',guest,{code,civ:'rome',mapSeed:42,difficulty:'hard'})
  assert.equal(joined.difficulty,'easy')
  assert.equal(joined.mapSeed,options.mapSeed)
  assert.equal((await request('rooms/start',guest,joined)).status,403)
  await restart()
  const lobby=await room('/join',friend,{code,civ:'china'})
  assert.equal(lobby.mapSeed,options.mapSeed)
  assert.equal((await request('rooms/leave',host,lobby)).status,200)
  const transfer=await room('/'+code,guest)
  assert.equal(transfer.host,guest.user)
  assert.equal(transfer.mapSeed,options.mapSeed)
  const world=await room('/start',guest,{...transfer,mapSeed:42,difficulty:'hard'})
  const other=await room('/'+code,friend)
  for(const seat of [world,other]) {
    assert.equal(seat.difficulty,'easy')
    assert.equal(seat.view!.difficulty,'easy')
    assert.equal(seat.mapSeed,options.mapSeed)
    assert.equal(seat.view!.mapSeed,options.mapSeed)
    assert.equal(seat.view!.self.gold,100)
  }
  assert.notEqual(world.view!.units[0].tile,other.view!.units[0].tile)
  assert.equal((await request('rooms/'+code,host)).status,404)
  assert.equal((await request('rooms/'+code,friend,undefined,old)).status,412)
  const first=await room('/command',guest,{code,revision:world.revision,command:{type:'end'}})
  const next=await room('/command',friend,{code,revision:first.revision,command:{type:'end'}})
  assert.equal(next.turn,2)
  assert.equal(next.view!.mapSeed,options.mapSeed)
  await restart()
  assert.deepEqual(await room('/'+code,friend),next)
})

test('an Earth room and a New World checkpoint stay independent after deleting the original room', async t => {
  const {request, room, identify, restart} = await fixture(t)
  const a=await identify(), b=await identify()
  const start=async (mapSeed?:number)=>{
    const lobby=await room('',a,{civ:'japan',bots:1,mapSeed})
    const {code,revision}=await room('/start',a,lobby)
    return room('/command',a,{code,revision,command:{type:'found',unit:1}})
  }
  const world=await start(1), earth=await start()
  assert.equal('mapSeed' in earth,false)
  assert.equal('mapSeed' in earth.view!,false)
  assert.equal(world.view!.mapSeed,1)
  assert.notEqual(world.view!.cities[0].tile,earth.view!.cities[0].tile)
  assert.deepEqual(await room('/'+world.code,a),world)
  const listed=async()=> (await (await request('rooms',a)).json()).rooms as Room[]
  const rooms=await listed()
  assert.equal(rooms.find(entry=>entry.code===earth.code)?.mapSeed,undefined)
  assert.equal(rooms.find(entry=>entry.code===world.code)?.mapSeed,1)
  const save={code:world.code,revision:world.revision,name:'Horizon',mapSeed:42}
  const {id}=await (await request('checkpoints',a,save)).json()
  assert.equal((await request('rooms/leave',a,save)).status,200)
  await restart()
  assert.equal((await request('rooms/'+world.code,a)).status,404)
  assert.deepEqual((await (await request('checkpoints',b)).json()).saves,[])
  const {saves}=await (await request('checkpoints',a)).json()
  assert.equal(saves[0].mapSeed,1)
  assert.equal((await request('checkpoints/restore',a,{id},'720x360-hex-5')).status,412)
  assert.equal((await request('checkpoints/restore',b,{id})).status,404)
  const restored=await (await request('checkpoints/restore',a,{id,mapSeed:42})).json()
  assert.equal(restored.mapSeed,1)
  assert.deepEqual(restored.view,world.view)
  assert.deepEqual(await room('/'+earth.code,a),earth)
  assert.equal((await listed()).length,2)
})

test('fifteen opponents fill a lobby, challenge settings survive a solo restore and cannot be changed by later orders', async t=>{
  const {request, room, identify, restart}=await fixture(t)
  const host=await identify(), other=await identify()
  const opts={civ:'finland',bots:15,difficulty:'hard',mapSeed:123}
  for(const bots of [16, -1, 2.5, '15', null, false])
    assert.equal((await request('rooms', host, {...opts,bots})).status,400)
  for(const difficulty of ['Hard','',null,false,1,{},['easy']])
    assert.equal((await request('rooms', host, {...opts,difficulty})).status,400)
  assert.deepEqual((await (await request('rooms',host)).json()).rooms,[])
  const {code,revision}=await room('',host,opts)
  assert.equal((await request('rooms/join',other,{code,civ:'rome'})).status,409)
  const start=await room('/start',host,{code,revision,difficulty:'easy'})
  assert.equal(start.view!.players.filter(p=>p.bot).length,15)
  assert.equal(new Set(start.view!.players.map(p=>p.civ)).size,16)
  const game=await room('/command',host,{code,revision:start.revision,command:{type:'end'},difficulty:'easy'})
  assert.equal(game.turn,2)
  assert.equal(game.difficulty,'hard')
  assert.equal(game.view!.difficulty,'hard')
  const save={code,revision:game.revision,name:'Rivals',difficulty:'easy'}
  const {id}=await (await request('checkpoints',host,save)).json()
  await restart()
  const {saves}=await (await request('checkpoints',host)).json()
  assert.equal(saves[0].difficulty,'hard')
  const copy=await (await request('checkpoints/restore',host,{id,difficulty:'easy'})).json()
  assert.equal(copy.difficulty,'hard')
  assert.equal(copy.bots,15)
  assert.deepEqual(copy.view,game.view)
  const {rooms}=await (await request('rooms',host)).json()
  assert.deepEqual(rooms.map((r:Room)=>r.difficulty),['hard','hard'])
})

test('SQLite upgrade defaults existing lobbies, games and checkpoints to Normal and preserves the exact turn', async t=>{
  const {request, room, create, identify, restart, database}=await fixture(t)
  const user=await identify()
  const lobby=await create(user,1)
  const game=await room('/start',user,await create(user,2))
  const {code,revision}=game
  const {id}=await (await request('checkpoints',user,{code,revision,name:'Legacy'})).json()
  // Recreate the 0.7 schema in this disposable fixture.
  const db=new DatabaseSync(database)
  try {
    db.exec(`
      ALTER TABLE rooms DROP COLUMN difficulty;
      ALTER TABLE seats DROP COLUMN save_title;
      UPDATE rooms SET game=json_remove(game,'$.difficulty') WHERE game IS NOT NULL;
      UPDATE checkpoints SET game=json_remove(game,'$.difficulty');
    `)
  } finally {db.close()}
  await restart()
  assert.equal((await room('/'+lobby.code,user)).difficulty,'normal')
  const launched=await room('/start',user,lobby)
  assert.equal(launched.view!.difficulty,'normal')
  assert.deepEqual(await room('/'+code,user),game)
  const {saves}=await (await request('checkpoints',user)).json()
  assert.equal(saves[0].difficulty,'normal')
  const copy=await (await request('checkpoints/restore',user,{id})).json()
  assert.equal(copy.difficulty,'normal')
  assert.equal(copy.title,'Legacy')
  assert.deepEqual(copy.view,game.view)
  await restart()
  const next=await room('/command',user,{code,revision,command:{type:'end'}})
  assert.equal(next.turn,game.turn+1)
  assert.equal(next.view!.difficulty,'normal')
})

test('the optional clock survives restarts, pauses and resolves one delayed harvest without losing a seat',async t=>{
  t.mock.timers.enable({apis:['Date'],now:1_800_000_000_000})
  const {request,identify,room,restart}=await fixture(t)
  const a=await identify(),b=await identify()
  assert.equal((await request('rooms',a,{civ:'egypt',bots:0,clockMinutes:1})).status,400)
  const {code}=await room('',a,{civ:'egypt',bots:0,clockMinutes:5})
  const joined=await room('/join',b,{code,civ:'rome'})
  const game=await room('/start',a,{code,revision:joined.revision})
  assert.equal(game.clock!.deadline,Date.now()+300000)
  const pause={code,revision:game.revision,pause:true}
  assert.equal((await request('rooms/clock',b,pause)).status,403)
  const paused=await room('/clock',a,pause)
  assert.equal(paused.clock!.remainingMs,360000)
  t.mock.timers.tick(600000)
  await restart()
  assert.deepEqual(await room('/'+code,b).then(r=>r.clock),paused.clock)
  const resumed=await room('/clock',a,{code,revision:paused.revision,pause:false})
  const step=await room('/command',a,{code,revision:resumed.revision,command:{type:'end'}})
  t.mock.timers.tick(359999)
  assert.equal((await room('/'+code,b)).turn,1)
  await restart()
  t.mock.timers.tick(1)
  const query='/'+code+'?since='+step.revision
  const next=await room(query,b)
  assert.equal(next.turn,2)
  assert.equal(next.revision,step.revision+1)
  assert.equal(next.view!.self.bot,false)
  assert.match(next.view!.self.news.at(-1)!.text,/keep your seat/)
  assert.equal((await room('/'+code,a)).revision,next.revision)
  t.mock.timers.tick(3600000)
  assert.equal((await request('rooms/command',b,{code,revision:next.revision,command:{type:'end'}})).status,409)
  assert.equal((await room('/'+code,a)).turn,3)
})

test('a lost purchase reply can be recovered after restart without charging twice',async t=>{
  const {identify,create,room,request,restart}=await fixture(t)
  const owner=await identify()
  const {code,revision}=await create(owner,1)
  const start=await room('/start',owner,{code,revision})
  const founded=await room('/command',owner,{code,revision:start.revision,command:{type:'found',unit:1}})
  const city=founded.view!.cities[0].id
  const ordered=await room('/command',owner,{code,revision:founded.revision,command:{type:'build',city,choice:'warrior'}})
  const purchase={code,revision:ordered.revision,requestId:'b'.repeat(32),command:{type:'rush',city}}
  const paid=await room('/command',owner,purchase)
  assert.ok(paid.view!.self.gold<founded.view!.self.gold)
  await restart()
  const repeat=await room('/command',owner,purchase)
  assert.deepEqual(repeat,paid)
  assert.equal((await request('rooms/command',owner,{...purchase,command:{type:'end'}})).status,409)
  assert.equal((await request('rooms/command',owner,{...purchase,requestId:'c'.repeat(32)})).status,409)
  const advanced=await room('/command',owner,{code,revision:paid.revision,command:{type:'end'}})
  const latest=await room('/command',owner,purchase)
  assert.deepEqual(latest.view,advanced.view)
  assert.equal(latest.revision,advanced.revision)
  assert.equal(JSON.stringify(await room('/'+code,owner)).includes(purchase.requestId),false)
})

test('guest expiry is server-issued and never grants another guest an expired seat or checkpoint',async t=>{
  const {request,create,room,database,identify}=await fixture(t,{signup:false})
  const guest=await identify()
  const status=await (await request('session',guest)).json()
  assert.equal(status.registrationOpen,false)
  assert.ok(status.guestExpiresAt>Date.now()+13*86400000)
  assert.ok(status.guestExpiresAt<=Date.now()+14*86400000)
  const lobby=await create(guest,1)
  const live=await room('/start',guest,lobby)
  const {id}=await (await request('checkpoints',guest,{code:live.code,revision:live.revision,name:'Home'})).json()
  const db=new DatabaseSync(database)
  db.prepare('UPDATE sessions SET expires=? WHERE user=?').run(Date.now()-1,guest.user)
  db.close()
  const expired=await request('rooms/'+live.code,guest)
  assert.equal(expired.status,409)
  assert.match((await expired.json()).error,/Guest access ended/)
  const fresh=await identify()
  assert.notEqual(fresh.user,guest.user)
  assert.equal((await request('rooms/'+live.code,fresh)).status,404)
  assert.equal((await request('checkpoints/restore',fresh,{id})).status,404)
  assert.deepEqual((await (await request('checkpoints',fresh)).json()).saves,[])
  assert.deepEqual(await (await request('session')).json(),{user:null,registrationOpen:false})
})

test('registering a returning guest preserves both active seats and saved v1 rule sets on a second device',async t=>{
  const {request,identify,room,database,restart}=await fixture(t)
  const guest=await identify()
  const records=[]
  for(const frontier of [false,true]) {
    const lobby=await room('',guest,{civ:'finland',bots:1,mapSeed:17})
    const {code,revision}=await room('/start',guest,{...lobby,frontier})
    const legacy=createGame(['finland'],1,17,'normal',frontier,false)
    const db=new DatabaseSync(database)
    try { db.prepare('UPDATE rooms SET game=? WHERE code=?').run(JSON.stringify(legacy),code) }
    finally {db.close()}
    const {id}=await (await request('checkpoints',guest,{code,revision,name:legacy.rulesVersion})).json()
    assert.ok(id)
    records.push({code,id,frontier,view:JSON.parse(JSON.stringify(project(legacy,0)))})
  }
  await restart()
  const details={user:'Helsinki',password:'The quiet northern coast'}
  await identify('register',details,guest)
  const second=await identify('login',details)
  const {saves}=await (await request('checkpoints',second)).json()
  assert.equal(saves.length,2)
  for(const {id,code,frontier,view} of records) {
    assert.equal(!!saves.find(save=>save.id===id).frontier,frontier)
    assert.deepEqual((await room('/'+code,second)).view,view)
    const copy=await (await request('checkpoints/restore',second,{id})).json()
    assert.deepEqual(copy.view,view)
    assert.equal(!!copy.frontier,frontier)
    const continued=await room('/command',second,{code:copy.code,revision:copy.revision,command:{type:'end'}})
    assert.equal(continued.turn,2)
    assert.equal(continued.view!.modern,undefined)
    assert.equal(!!continued.view!.frontier,frontier)
  }
})

test('the three loopback previews preserve independent guest cookies on the same host',async t=>{
  const previous=await fixture(t,{cookiePath:'/api/'})
  const next=await fixture(t,{cookiePath:'/api/',previewOne:true})
  const living=await fixture(t,{cookiePath:'/api/',previewWorld:true})
  const old=await previous.identify(),current=await next.identify(),latest=await living.identify()
  assert.match(latest.cookie,/^od_preview_world=/)
  assert.match(old.cookie,/^opendynasty=/)
  assert.match(current.cookie,/^od_preview_one=/)
  const cookie=old.cookie+'; '+current.cookie+'; '+latest.cookie
  for(const [host,session] of [[previous,old],[next,current],[living,latest]] as const){
    const res=await host.request('session',{user:session.user,cookie})
    assert.equal((await res.json()).user,session.user)
  }
})

test('room display names survive registration, preserve seats and refresh peers without changing a turn',async t=>{
  const {request,room,identify,restart}=await fixture(t)
  const host=await identify(),guest=await identify(),other=await identify()
  const a=await room('',host,{civ:'spain',bots:0,displayName:'  Sol  '})
  const code=a.code
  const b=await room('/join',guest,{code,civ:'finland',displayName:'Tuuli'})
  assert.equal(b.players[0].displayName,'Sol')
  assert.equal(b.players[1].displayName,'Tuuli')
  const change={code,revision:b.revision,user:host.user,displayName:'Taivas'}
  assert.equal((await request('rooms/name',other,change)).status,404)
  assert.equal((await request('rooms/name',guest,{...change,displayName:'<b>'})).status,400)
  const next=await room('/name',guest,change)
  assert.equal(next.host,host.user)
  assert.equal(next.players[0].displayName,'Sol')
  assert.equal(next.players[1].displayName,'Taivas')
  assert.deepEqual(await room('/'+code+'?since='+b.revision,host),next)
  assert.equal((await request('rooms/name',guest,change)).status,409)
  const game=await room('/start',host,{code,revision:next.revision})
  const label=await room('/name',host,{code,revision:game.revision,displayName:"O'Neil"})
  assert.deepEqual(label.view,game.view)
  const account=await identify('register',{user:'Seafarer',password:'stars-under-water'},host)
  await restart()
  const loaded=await room('/'+code,account)
  assert.equal(loaded.players[0].user,account.user)
  assert.equal(loaded.players[0].displayName,"O'Neil")
  const cleared=await room('/name',account,{code,revision:loaded.revision,displayName:''})
  assert.equal(cleared.players[0].displayName,undefined)
  assert.equal(cleared.players[1].displayName,'Taivas')
})

test('a solo checkpoint keeps its player name independently of later edits to the source room',async t=>{
  const {request,room,identify}=await fixture(t)
  const owner=await identify()
  const fresh=await room('',owner,{civ:'spain',bots:1,displayName:'Cielo'})
  const game=await room('/start',owner,{code:fresh.code,revision:fresh.revision})
  const ref={code:game.code,revision:game.revision}
  const {id}=await (await request('checkpoints',owner,{...ref,name:'Autumn'})).json()
  await room('/name',owner,{...ref,displayName:'Invierno'})
  const restored=await (await request('checkpoints/restore',owner,{id})).json()
  assert.equal(restored.players[0].displayName,'Cielo')
  assert.deepEqual(restored.view,game.view)
  assert.equal((await room('/'+game.code,owner)).players[0].displayName,'Invierno')
})

test('private titles survive starting and rejoining without exposing a name or copying a shared turn',async t=>{
  const {create,room,request,identify,restart}=await fixture(t)
  const host=await identify(),guest=await identify(),stranger=await identify()
  const {code,revision}=await create(host,0)
  const title='Cádiz & Turku'
  const saved=await room('/title',host,{code,revision,title:' '+title+' '})
  assert.equal(saved.title,title)
  assert.equal(saved.revision,revision)
  assert.equal((await request('rooms/title',stranger,{code,revision,title})).status,404)
  const joined=await room('/join',guest,{code,civ:'finland'})
  assert.equal(JSON.stringify(joined).includes(title),false)
  assert.equal((await request('rooms/title',host,{code,revision,title})).status,409)
  const game=await room('/start',host,joined)
  assert.equal(game.title,title)
  const personal=await room('/title',guest,{code,revision:game.revision,title:'Home',user:host.user})
  assert.equal(personal.title,'Home')
  assert.deepEqual(personal.view,(await room('/'+code,guest)).view)
  assert.equal((await request('checkpoints',host,{...game,name:'Never'})).status,404)
  await restart()
  for(const [owner,mine,theirs] of [[host,title,'Home'],[guest,'Home',title]] as const) {
    const resume=await room('/'+code,owner)
    const list=await (await request('rooms',owner)).json()
    assert.equal(resume.title,mine)
    assert.equal(list.rooms[0].title,mine)
    assert.equal(JSON.stringify(resume.players).includes(theirs),false)
    assert.equal(JSON.stringify(list).includes(theirs),false)
    assert.deepEqual((await (await request('checkpoints',owner)).json()).saves,[])
  }
})
