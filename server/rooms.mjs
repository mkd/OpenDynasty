// SPDX-License-Identifier: AGPL-3.0-only
import { gameTitle, saveNameError } from '../src/earth/game-title.ts'
import { playerName, playerNameError } from '../src/earth/player-name.ts'
import { publicResult, resultColumns } from './views.mjs'
import { randomBytes } from 'node:crypto'
import { civs } from '../src/earth/content.ts'
import { MAX_PLAYERS, validDifficulty } from '../src/earth/types.ts'
import { validMapSeed } from '../src/earth/geography.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { recipeError, supportedRecipe, frontierRequirement, validFrontier } from '../src/earth/frontier.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { openCheckpoints } from './checkpoints.mjs'
import { RequestError } from './store.mjs'

import { receiptFor, expired, waitForAbsent, timedOut, clockError, validClock, lobbyClock, nextClock, clockChange } from './turns.mjs'

const roomFormat = 1 // Independent of the tile grid version inside each game.

function codeOf(code) {
  if (typeof code !== 'string' || !/^[0-9a-f]{8}$/i.test(code.trim()))
    throw new RequestError(400, 'Enter the eight-character room code.')
  return code.trim().toUpperCase()
}

function alias(value) {
  const name = playerName(value)
  if (name === null) throw new RequestError(400, playerNameError)
  return name || null
}

function civilization(civ) {
  if (typeof civ !== 'string' || !Object.hasOwn(civs, civ))
    throw new RequestError(400, 'Choose an available civilization.')
  return civ
}

// One SQLite snapshot per world. No background simulation and no client-supplied
// saves. Seat numbers are fixed when the game starts, even if a human retires.
export function openRooms(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      code TEXT PRIMARY KEY,
      host TEXT NOT NULL REFERENCES players(user) ON UPDATE CASCADE,
      bots INTEGER NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'lobby',
      turn INTEGER NOT NULL DEFAULT 0,
      format INTEGER NOT NULL,
      game TEXT,
      updated INTEGER NOT NULL
    ) STRICT;
    -- Store the immutable lobby choice even before a game exists.
    -- Existing worlds and Earth rooms have no row and need no migration.
    CREATE TABLE IF NOT EXISTS room_maps (
      code TEXT PRIMARY KEY REFERENCES rooms(code) ON DELETE CASCADE,
      mapSeed INTEGER NOT NULL CHECK (mapSeed BETWEEN 1 AND 2147483647)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS seats (
      code TEXT REFERENCES rooms(code) ON DELETE CASCADE,
      user TEXT REFERENCES players(user) ON UPDATE CASCADE,
      civ TEXT NOT NULL,
      seat INTEGER NOT NULL,
      PRIMARY KEY (code, user),
      UNIQUE (code, civ),
      UNIQUE (code, seat)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS memberships ON seats(user, code);
    -- Guest registration renames the seat via the cascading player key.
    -- Wake conditional readers so they see the new name and host.
    CREATE TRIGGER IF NOT EXISTS refresh_member_name AFTER UPDATE OF user ON seats
    BEGIN
      UPDATE rooms SET revision = revision + 1 WHERE code = NEW.code;
    END;
  `)

  // Lobby settings must be available before a game exists. A constant default
  // upgrades old lobbies and saves without rewriting any campaign snapshots.
  if (!db.prepare('PRAGMA table_info(rooms)').all().some(column => column.name === 'difficulty'))
    db.exec(`ALTER TABLE rooms ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'normal'
      CHECK (difficulty IN ('easy', 'normal', 'hard'))`)

  if (!db.prepare('PRAGMA table_info(rooms)').all().some(column => column.name === 'turn_clock'))
    db.exec('ALTER TABLE rooms ADD COLUMN turn_clock TEXT')
  if (!db.prepare('PRAGMA table_info(seats)').all().some(column => column.name === 'order_history'))
    db.exec("ALTER TABLE seats ADD COLUMN order_history TEXT NOT NULL DEFAULT '[]'")
  if (!db.prepare('PRAGMA table_info(seats)').all().some(column => column.name === 'display_name'))
    db.exec('ALTER TABLE seats ADD COLUMN display_name TEXT')
  // Only the owning seat reads its save title. The shared roster deliberately
  // projects display names but no private labels, even for the host.
  if (!db.prepare('PRAGMA table_info(seats)').all().some(column => column.name === 'save_title'))
    db.exec('ALTER TABLE seats ADD COLUMN save_title TEXT')
  const history = db.prepare('SELECT order_history FROM seats WHERE code=? AND user=?')
  const remember = db.prepare('UPDATE seats SET order_history=? WHERE code=? AND user=?')
  const checkpoints = openCheckpoints(db)
  const summary = 'SELECT rooms.code, host, bots, difficulty, revision, status, turn, mapSeed, turn_clock AS timer'
  const tables = 'FROM rooms LEFT JOIN room_maps USING (code)'
  const list = db.prepare(`${summary}, seats.save_title AS title, json_type(rooms.game, '$.frontier') AS frontier, ${resultColumns(false)}
    ${tables} JOIN seats USING (code) WHERE user = ? ORDER BY updated DESC, rooms.code`)
  const find = db.prepare(`${summary} ${tables} WHERE rooms.code = ?`)
  const forRoom = db.prepare('SELECT user, civ, display_name AS displayName FROM seats WHERE code = ? ORDER BY seat')
  const members = code => forRoom.all(code).map(({displayName, ...seat}) => displayName ? {...seat, displayName} : seat)
  const rename = db.prepare('UPDATE seats SET display_name = ? WHERE code = ? AND user = ?')
  const findSeat = db.prepare('SELECT seat, save_title AS title FROM seats WHERE code = ? AND user = ?')
  const addSeat = db.prepare('INSERT INTO seats (code, user, civ, seat, display_name) VALUES (?, ?, ?, ?, ?)')
  const load = db.prepare('SELECT game, format FROM rooms WHERE code = ?')
  const active = db.prepare("SELECT COUNT(*) AS n FROM rooms JOIN seats USING (code) WHERE user = ? AND status != 'finished'")
  const commit = db.prepare(`UPDATE rooms SET host = ?, bots = ?, status = ?, turn = ?,
    revision = revision + 1, game = ?, updated = ?, turn_clock = ? WHERE code = ? AND revision = ?`)

  function summarize({ frontier, timer, victor, lastProject, title, ...meta }) {
    return { ...meta, ...(title ? {title} : {}), ...publicResult({victor,lastProject}), ...(timer ? {clock:JSON.parse(timer)} : {}), ...(frontier ? { frontier: true } : {}), mapSeed: meta.mapSeed ?? undefined, players: members(meta.code) }
  }
  function checkCapacity(user) {
    if (active.get(user).n >= 24) throw new RequestError(409, 'Leave an unused room before creating or joining another.')
  }
  function readGame(code) {
    const row = load.get(code)
    if (row.format !== roomFormat) throw new RequestError(409, 'This world needs a rules migration.')
    if (row.game === null) return null
    const game = JSON.parse(row.game)
    if (game.version !== 1 && game.version !== 2) throw new RequestError(409, 'This world needs a rules migration.')
    if (!supportedRecipe(game)) throw new RequestError(409, recipeError)
    return migrateGame(game)
  }
  function write(meta, game) {
    const status = !game ? 'lobby' : game.winner === null ? 'active' : 'finished'
    const clock = nextClock(meta.timer ? JSON.parse(meta.timer) : undefined,meta.turn,game)
    const result = commit.run(meta.host, meta.bots, status, game?.turn ?? 0,
      game ? JSON.stringify(game) : null, Date.now(), clock ? JSON.stringify(clock) : null, meta.code, meta.revision)
    if (result.changes !== 1) throw new RequestError(409, 'The world changed. Refresh before sending another order.')
  }
  function response(code, user, game) {
    const { seat, title } = findSeat.get(code, user)
    return { ...summarize({...find.get(code),title}), ...(game?.frontier ? { frontier: true } : {}), view: game ? project(game, seat) : null }
  }
  function create(user, { civ, bots, mapSeed, difficulty = 'normal', clockMinutes, displayName = '' }) {
    if (!validClock(clockMinutes)) throw new RequestError(400,clockError)
    if (!Number.isInteger(bots) || bots < 0 || bots >= MAX_PLAYERS)
      throw new RequestError(400, `Choose between 0 and ${MAX_PLAYERS - 1} bots.`)
    if (!validDifficulty(difficulty)) throw new RequestError(400, 'Choose Easy, Normal or Hard difficulty.')
    if (mapSeed !== undefined && !validMapSeed(mapSeed))
      throw new RequestError(400, 'Choose a map seed between 1 and 2147483647.')
    checkCapacity(user)
    let code
    do { code = randomBytes(4).toString('hex').toUpperCase() } while (find.get(code))
    db.prepare('INSERT INTO rooms (code, host, bots, difficulty, format, updated, turn_clock) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(code, user, bots, difficulty, roomFormat, Date.now(), clockMinutes ? JSON.stringify(lobbyClock(clockMinutes)) : null)
    if (mapSeed !== undefined)
      db.prepare('INSERT INTO room_maps (code, mapSeed) VALUES (?, ?)').run(code, mapSeed)
    addSeat.run(code, user, civilization(civ), 0, alias(displayName))
    return response(code, user, null)
  }

  function join(room, user, civ, displayName = '') {
    if (findSeat.get(room.code, user)) return response(room.code, user, readGame(room.code))
    if (room.status !== 'lobby') throw new RequestError(409, 'This world has already started.')
    const players = members(room.code)
    if (players.length + room.bots >= MAX_PLAYERS) throw new RequestError(409, 'All seats are taken.')
    if (players.some(p => p.civ === civ)) throw new RequestError(409, 'Another player chose that civilization.')
    checkCapacity(user)
    addSeat.run(room.code, user, civilization(civ), players.length, alias(displayName))
    write(room, null)
    return response(room.code, user, null)
  }

  function leave(room, user, seat, game) {
    const { code } = room
    db.prepare('DELETE FROM seats WHERE code = ? AND user = ?').run(code, user)
    const remaining = members(code)
    if (!remaining.length) {
      // Only a deliberate departure of the final participant releases the save.
      db.prepare('DELETE FROM rooms WHERE code = ?').run(code)
      return
    }
    if (room.host === user) room.host = remaining[0].user
    if (!game) {
      // Fill the gap in order before start. In a running world seats never move.
      const reindex = db.prepare('UPDATE seats SET seat = ? WHERE code = ? AND user = ?')
      remaining.forEach((p, index) => reindex.run(index, code, p.user))
    } else {
      if (room.status === 'active') game = applyCommand(game, seat, { type: 'retire' })
      room.bots++
    }
    write(room, game)
  }

  function dispatch(method, path, user, body, since) {
    if (path.startsWith('/api/checkpoints')) return checkpoints(method, path, user, body, { create, readGame, write, response })
    if (method === 'GET' && path === '/api/rooms') return { rooms: list.all(user).map(summarize) }
    if (method === 'POST' && path === '/api/rooms') return create(user, body)
    const read = method === 'GET' && /^\/api\/rooms\/[^/]+$/.test(path)
    if (!read && (method !== 'POST' || !/^\/api\/rooms\/(join|start|leave|command|clock|name|title)$/.test(path)))
      throw new RequestError(404, 'Unknown room operation.')
    const code = codeOf(read ? path.split('/').pop() : body.code)
    const room = find.get(code)
    const membership = findSeat.get(code, user)
    if (!room || (!membership && path !== '/api/rooms/join'))
      throw new RequestError(404, 'Room unavailable.')
    // Checks above run even for conditional reads, so a departed member
    // cannot tell whether the room has advanced.
    const receipt = !read && path === '/api/rooms/command' && body.requestId !== undefined
      ? receiptFor(body,JSON.parse(history.get(code,user).order_history),RequestError) : null
    if (receipt?.replay) return {...response(code,user,readGame(code)),ack:receipt.ack}
    const clock = room.timer && JSON.parse(room.timer)
    if (membership && expired(clock)) {
      const game = waitForAbsent(readGame(code))
      write(room,game)
      // Commit the timeout even when the request contained a stale order.
      return read ? response(code,user,game) : new RequestError(409,timedOut)
    }
    if (read) {
      if (since === String(room.revision)) return { unchanged: true, revision: room.revision }
      return response(code, user, readGame(code))
    }
    if (path === '/api/rooms/join') return join(room, user, body.civ, body.displayName)
    if (body.revision !== room.revision)
      throw new RequestError(409, 'The world changed. Refresh before sending another order.')

    let game = readGame(code)
    if (path === '/api/rooms/title') {
      const title=gameTitle(body.title)
      if (!title) throw new RequestError(400, saveNameError)
      db.prepare('UPDATE seats SET save_title=? WHERE code=? AND user=?').run(title,code,user)
      return response(code,user,game)
    }
    if (path === '/api/rooms/name') {
      rename.run(alias(body.displayName), code, user)
      // Notify polling peers without changing the saved simulation or timer.
      db.prepare('UPDATE rooms SET revision = revision + 1 WHERE code = ?').run(code)
      return response(code, user, game)
    }
    if (path === '/api/rooms/leave') {
      leave(room, user, membership.seat, game)
      return { left: true }
    }
    if (path === '/api/rooms/clock') {
      if (room.host !== user) throw new RequestError(403, 'Only the host can pause the clock.')
      const changed = game && clockChange(clock,body.pause)
      if (!changed) throw new RequestError(409, 'No matching active turn clock.')
      room.timer = JSON.stringify(changed)
    } else if (path === '/api/rooms/start') {
      if (room.host !== user) throw new RequestError(403, 'Only the host can start the game.')
      if (game) throw new RequestError(409, 'This world has already started.')
      const humans = members(code).map(p => p.civ)
      if (clock && humans.length<2) throw new RequestError(409, 'Invite a second player to use the turn clock.')
      if (humans.length + room.bots < 2)
        throw new RequestError(409, 'Invite another player to start this world.')
      if (!validFrontier(body.frontier, humans.length, room.bots, room.mapSeed))
        throw new RequestError(400, frontierRequirement)
      game = createGame(humans, room.bots, room.mapSeed ?? undefined, room.difficulty, body.frontier, 'living')
    } else {
      if (room.status !== 'active') throw new RequestError(409, 'This world is not taking orders.')
      if (typeof body.command?.type !== 'string' || body.command.type === 'retire')
        throw new RequestError(400, 'Choose a valid order.')
      try {
        game = applyCommand(game, membership.seat, body.command)
      } catch (error) {
        if (error instanceof Error && error.constructor === Error)
          throw new RequestError(400, error.message)
        throw error // unexpected failures are reported generically by the HTTP handler
      }
    }
    write(room, game)
    if (receipt) {
      remember.run(JSON.stringify(receipt.next),code,user)
      return {...response(code,user,game),ack:receipt.ack}
    }
    return response(code, user, game)
  }

  // Dispatch is deliberately synchronous. Validate the revision, resolve all
  // bot actions and persist the next state in the same transaction.
  return (method, path, user, body, since) => {
    db.exec(method === 'GET' ? 'BEGIN' : 'BEGIN IMMEDIATE')
    let result
    try {
      result = dispatch(method, path, user, body, since)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    if (result instanceof RequestError) throw result
    return result
  }
}
