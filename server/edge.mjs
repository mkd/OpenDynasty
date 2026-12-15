// SPDX-License-Identifier: AGPL-3.0-only
// Private hosting only. The upstream identity gateway must replace any
// client-supplied identity header and reject anonymous traffic.
import { gameTitle, saveNameError } from '../src/earth/game-title.ts'
import { playerName, playerNameError } from '../src/earth/player-name.ts'
import { WIDTH, HEIGHT, MAP_VERSION, validMapSeed } from '../src/earth/geography.ts'
import { recipeError, supportedRecipe, frontierRequirement, validFrontier } from '../src/earth/frontier.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { civs } from '../src/earth/content.ts'
import { MAX_PLAYERS, validDifficulty } from '../src/earth/types.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'

import { publicResult, resultColumns, viewDelivery } from './views.mjs'
import { receiptFor, expired, waitForAbsent, timedOut, clockError, validClock, lobbyClock, nextClock, clockChange } from './turns.mjs'

const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
const encoder = new TextEncoder()
const conflict = 'The world changed. Refresh before sending another order.'

class Failure extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function check(ok, status, message) {
  if (!ok) throw new Failure(status, message)
}

// One old explored tile expands to sixteen. Keep large fog-of-war sets compact
// in the managed database while preserving the normal array on the wire.
function packWorld(state) {
  if (!state.game) return JSON.stringify(state)
  const players = state.game.players.map(p => {
    if (p.explored.length < 8192) return p
    const bits = new Uint8Array(Math.ceil(WIDTH * HEIGHT / 8))
    for (const tile of p.explored) bits[tile >> 3] |= 1 << (tile & 7)
    return { ...p, explored: btoa(String.fromCharCode(...bits)) }
  })
  return JSON.stringify({ ...state, game: { ...state.game, players } })
}

function readWorld(raw) {
  const state = JSON.parse(raw)
  check(state.format === 1 && (!state.game || [1, 2].includes(state.game.version)), 409, 'This world needs a rules migration.')
  if (!state.game) return state
  for (const p of state.game.players) {
    if (typeof p.explored !== 'string') continue
    const bits = atob(p.explored)
    p.explored = []
    for (let i = 0; i < bits.length; i++) {
      const flags = bits.charCodeAt(i)
      if (!flags) continue
      for (let b = 0; b < 8; b++) if (flags & (1 << b)) p.explored.push(8 * i + b)
    }
  }
  check(supportedRecipe(state.game), 409, recipeError)
  state.game = migrateGame(state.game)
  return state
}

async function identity(request) {
  const id = request.headers.get('oai-authenticated-user-id')
  check(id?.trim(), 401, 'Sign in to enter this world.')
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode('OpenDynasty:worlds:v1:' + id))
  return 'Ruler-' + hex(new Uint8Array(digest, 0, 8))
}

function alias(value) {
  const name = playerName(value)
  check(name !== null, 400, playerNameError)
  return name || undefined
}

function player(user, civ, seat, displayName = '') {
  check(typeof civ === 'string' && Object.hasOwn(civs, civ), 400, 'Choose an available civilization.')
  return { user, civ, seat, displayName: alias(displayName) }
}

function summary(code, revision, members, state, title) {
  const { host, bots, turn, status } = state
  return { code, revision, host, bots, turn, status, ...publicResult(state), mapSeed: state.mapSeed ?? undefined,
    ...(title ? {title} : {}),
    ...(state.clock ? {clock:state.clock} : {}),
    ...(state.game?.frontier || state.frontier ? { frontier: true } : {}),
    difficulty: state.difficulty ?? 'normal',
    players: members.map(({ user, civ, displayName }) => ({ user, civ, displayName })) }
}

function describe(code, revision, members, state, seat) {
  return { ...summary(code, revision, members, state, members.find(m=>m.seat===seat)?.title), view: state.game ? project(state.game, seat) : null }
}

const membership = `EXISTS (SELECT 1 FROM json_each(worlds.members) AS member
  WHERE json_extract(member.value, '$.user') = ?)`

async function list(db, user) {
  const rows = await db.prepare(`SELECT code, revision, members,
    json_extract(state, '$.host') AS host, json_extract(state, '$.bots') AS bots,
    json_extract(state, '$.turn') AS turn, json_extract(state, '$.status') AS status,
    json_type(state, '$.game.frontier') AS frontier, json_extract(state,'$.clock') AS timer, ${resultColumns(true)},
    json_extract(state, '$.mapSeed') AS mapSeed, json_extract(state, '$.difficulty') AS difficulty
    FROM worlds WHERE ${membership} ORDER BY updated DESC, code`).bind(user).all()
  return { rooms: rows.results.map(row => {
    const members=JSON.parse(row.members)
    return summary(row.code,row.revision,members,{...row,clock:row.timer && JSON.parse(row.timer)},
      members.find(m=>m.user===user)?.title)
  }) }
}

async function checkCapacity(db, user) {
  const row = await db.prepare(`SELECT COUNT(*) AS n FROM worlds
    WHERE ${membership} AND json_extract(state, '$.status') != 'finished'`).bind(user).first()
  check(row.n < 24, 409, 'Leave an unused room before creating or joining another.')
}

async function create(db, user, { civ, bots, mapSeed, difficulty = 'normal', clockMinutes, displayName }) {
  check(validClock(clockMinutes),400,clockError)
  check(Number.isInteger(bots) && bots >= 0 && bots < MAX_PLAYERS, 400, `Choose between 0 and ${MAX_PLAYERS - 1} bots.`)
  check(validDifficulty(difficulty), 400, 'Choose Easy, Normal or Hard difficulty.')
  check(mapSeed === undefined || validMapSeed(mapSeed), 400, 'Choose a map seed between 1 and 2147483647.')
  const members = [player(user, civ, 0, displayName)]
  const state = { format: 1, host: user, bots, mapSeed, difficulty, clock:lobbyClock(clockMinutes), turn: 0, status: 'lobby', game: null }
  await checkCapacity(db, user)
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = hex(crypto.getRandomValues(new Uint8Array(4))).toUpperCase()
    const result = await db.prepare(`INSERT OR IGNORE INTO worlds
      (code, revision, members, state, updated) VALUES (?, 0, ?, ?, ?)`)
      .bind(code, JSON.stringify(members), JSON.stringify(state), Date.now()).run()
    if (result.meta.changes === 1) return describe(code, 0, members, state, 0)
  }
  throw new Failure(503, 'Could not reserve a room code. Try again.')
}

async function dispatch(request, db) {
  const user = await identity(request)
  const url = new URL(request.url)
  const path = url.pathname
  const supplied = request.headers.get('x-opendynasty-user')
  if (supplied !== null) check(supplied === user, 409, 'Your signed-in account changed. Refresh first.')
  const read = request.method === 'GET'
  if (read && path === '/api/session') return { user, managed: true }
  if (path === '/api/rooms' || path.startsWith('/api/rooms/'))
    check(request.headers.get('x-opendynasty-map') === MAP_VERSION, 412, 'The game rules have changed. Reload this page before continuing.')
  if (read && path === '/api/rooms') return list(db, user)
  let body
  if (read) {
    check(/^\/api\/rooms\/[^/]+$/.test(path), 404, 'Unknown endpoint.')
  } else {
    check(request.method === 'POST' && /^\/api\/rooms(?:\/(join|start|leave|command|clock|name|title))?$/.test(path),
      404, 'Unknown endpoint.')
    check(request.headers.get('origin') === url.origin, 403, 'Use the same site to play.')
    check(supplied, 400, 'Specify the current player.')
    check(request.headers.get('content-type')?.split(';')[0].trim() === 'application/json', 415, 'Send JSON.')
    check(Number(request.headers.get('content-length')) <= 8192, 413, 'Order too large.')
    const raw = await request.text()
    check(encoder.encode(raw).length <= 8192, 413, 'Order too large.')
    try { body = JSON.parse(raw) } catch { throw new Failure(400, 'Send a valid JSON object.') }
    check(body && typeof body === 'object' && !Array.isArray(body), 400, 'Send a valid JSON object.')
    if (path === '/api/rooms') return create(db, user, body)
  }
  const rawCode = read ? path.split('/').pop() : body.code
  check(typeof rawCode === 'string' && /^[a-f0-9]{8}$/i.test(rawCode.trim()), 400, 'Enter the eight-character room code.')
  const code = rawCode.trim().toUpperCase()
  const since = read ? url.searchParams.get('since') : null
  const row = await db.prepare(`SELECT revision, members,
    CASE WHEN CAST(revision AS TEXT) = ? AND
      COALESCE(json_extract(state,'$.clock.deadline') + json_extract(state,'$.clock.graceMs') > ?,1)
      THEN NULL ELSE state END AS state
    FROM worlds WHERE code = ?`).bind(since, Date.now(), code).first()
  check(row, 404, 'Room unavailable.')
  const members = JSON.parse(row.members)
  let member = members.find(entry => entry.user === user)
  const joining = path === '/api/rooms/join'
  check(joining || member, 404, 'Room unavailable.')
  const revision = row.revision
  if (read && row.state === null) return { unchanged: true, revision }
  const state = readWorld(row.state)
  const receipt = !read && path === '/api/rooms/command'
    ? receiptFor(body,member.history??[],Failure) : null
  if (receipt?.replay) return {...describe(code,revision,members,state,member.seat),ack:receipt.ack}
  const overdue = member && expired(state.clock)
  if (!overdue && (read || (joining && member))) return describe(code, revision, members, state, member.seat)
  if (!overdue && !joining) check(body.revision === revision, 409, conflict)
  if (!overdue && (path === '/api/rooms/name' || path === '/api/rooms/title')) {
    if (path === '/api/rooms/title') {
      member.title=gameTitle(body.title)
      check(member.title,400,saveNameError)
    } else member.displayName = alias(body.displayName)
    const changed = await db.prepare('UPDATE worlds SET revision = revision + 1, members = ? WHERE code = ? AND revision = ?')
      .bind(JSON.stringify(members), code, revision).run()
    check(changed.meta.changes === 1, 409, conflict)
    return describe(code, revision + 1, members, state, member.seat)
  }
  const leaving = path === '/api/rooms/leave'
  if (overdue) {
    state.game = waitForAbsent(state.game)
  } else if (joining) {
    check(state.status === 'lobby', 409, 'This world has already started.')
    check(members.length + state.bots < MAX_PLAYERS, 409, 'All seats are taken.')
    check(!members.some(entry => entry.civ === body.civ), 409, 'Another player chose that civilization.')
    member = player(user, body.civ, members.length, body.displayName)
    await checkCapacity(db, user)
    members.push(member)
  } else if (leaving) {
    members.splice(members.indexOf(member), 1)
    if (!members.length) {
      const deleted = await db.prepare('DELETE FROM worlds WHERE code = ? AND revision = ?').bind(code, revision).run()
      check(deleted.meta.changes === 1, 409, conflict)
      return { left: true }
    }
    if (state.host === user) state.host = members[0].user
    if (!state.game) members.forEach((entry, index) => { entry.seat = index })
    else {
      if (state.status === 'active') state.game = applyCommand(state.game, member.seat, { type: 'retire' })
      state.bots++
    }
  } else if (path === '/api/rooms/clock') {
    check(state.host === user,403,'Only the host can pause the clock.')
    const changed = state.game && clockChange(state.clock,body.pause)
    check(changed,409,'No matching active turn clock.')
    state.clock = changed
  } else if (path === '/api/rooms/start') {
    check(!state.clock || members.length>=2,409,'Invite a second player to use the turn clock.')
    check(state.host === user, 403, 'Only the host can start the game.')
    check(!state.game, 409, 'This world has already started.')
    check(members.length + state.bots >= 2, 409, 'Invite another player to start this world.')
    check(validFrontier(body.frontier, members.length, state.bots, state.mapSeed), 400, frontierRequirement)
    state.game = createGame(members.map(entry => entry.civ), state.bots, state.mapSeed, state.difficulty, body.frontier, 'living')
  } else {
    check(state.status === 'active', 409, 'This world is not taking orders.')
    check(typeof body.command?.type === 'string' && body.command.type !== 'retire', 400, 'Choose a valid order.')
    try {
      state.game = applyCommand(state.game, member.seat, body.command)
    } catch (error) {
      if (error instanceof Error && error.constructor === Error) throw new Failure(400, error.message)
      throw error
    }
  }
  if (state.game) {
    state.clock = nextClock(state.clock,state.turn,state.game)
    state.turn = state.game.turn
    state.status = state.game.winner === null ? 'active' : 'finished'
  }
  if (receipt && !overdue) member.history = receipt.next
  // Commit membership, human orders and bot actions together. A concurrent
  // writer may have won since the read, in which case discard our simulation.
  const updated = await db.prepare(`UPDATE worlds SET revision = revision + 1,
    members = ?, state = ?, updated = ? WHERE code = ? AND revision = ?`)
    .bind(JSON.stringify(members), packWorld(state), Date.now(), code, revision).run()
  if (!updated.meta.changes && receipt && !overdue) {
    // A simultaneous retry can lose the CAS after another request succeeded.
    const current=await db.prepare('SELECT revision, members, state FROM worlds WHERE code=?').bind(code).first()
    const roster=JSON.parse(current?.members??'[]')
    const seat=roster.find(entry=>entry.user===user)
    if (seat && receiptFor(body,seat.history??[],Failure)?.replay)
      return {...describe(code,current.revision,roster,readWorld(current.state),seat.seat),ack:receipt.ack}
  }
  check(updated.meta.changes === 1, 409, conflict)
  if (overdue && !read) throw new Failure(409,timedOut)
  if (leaving) return { left:true }
  const result = describe(code, revision + 1, members, state, member.seat)
  return receipt ? {...result,ack:receipt.ack} : result
}

const deliver = viewDelivery()
export async function serve(request, env) {
  const options = { headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } }
  try {
    const room=await dispatch(request, env.DB)
    return Response.json(deliver(room,request.headers.get('x-opendynasty-user'),
      request.headers.get('x-opendynasty-view')), options)
  } catch (error) {
    const known = error instanceof Failure
    return Response.json({ error: known ? error.message : 'Unexpected server error.' },
      { ...options, status: known ? error.status : 500 })
  }
}
