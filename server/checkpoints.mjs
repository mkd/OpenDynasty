// SPDX-License-Identifier: AGPL-3.0-only
import { gameTitle, saveNameError } from '../src/earth/game-title.ts'
import { RequestError } from './store.mjs'
import { recipeError, supportedRecipe } from '../src/earth/frontier.ts'
import { migrateGame } from '../src/earth/migration.ts'

// Called within the room transaction. Never accept game state from a browser.
// Snapshots outlive the source room and follow a guest's account upgrade.
export function openCheckpoints(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS checkpoints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT NOT NULL REFERENCES players(user) ON UPDATE CASCADE,
    name TEXT NOT NULL, civ TEXT NOT NULL, turn INTEGER NOT NULL,
    saved INTEGER NOT NULL, game TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS saved_worlds ON checkpoints(user, id DESC);`)
  if (!db.prepare('PRAGMA table_info(checkpoints)').all().some(column => column.name === 'display_name'))
    db.exec('ALTER TABLE checkpoints ADD COLUMN display_name TEXT')
  const list = db.prepare(`SELECT id,name,civ,turn,saved,json_extract(game,'$.mapSeed') AS mapSeed,
    json_type(game,'$.frontier') AS frontier, COALESCE(json_extract(game,'$.difficulty'), 'normal') AS difficulty
    FROM checkpoints WHERE user=? ORDER BY id DESC`)
  const count = db.prepare('SELECT count(*) AS n FROM checkpoints WHERE user=?')
  const insert = db.prepare('INSERT INTO checkpoints(user,name,civ,turn,saved,game,display_name) VALUES(?,?,?,?,?,?,?)')
  const saveTitle = db.prepare('UPDATE seats SET save_title=? WHERE code=? AND user=?')
  const fetch = db.prepare('SELECT name,civ,game,display_name AS displayName FROM checkpoints WHERE user=? AND id=?')
  const remove = db.prepare('DELETE FROM checkpoints WHERE user=? AND id=?')
  return (method, path, user, body, {create, readGame, write, response}) => {
    if (method === 'GET' && path === '/api/checkpoints') {
      const saves = list.all(user).map(({frontier, ...save}) => ({ ...save, ...(frontier ? {frontier: true} : {}), mapSeed: save.mapSeed ?? undefined }))
      return { saves }
    }
    if (method !== 'POST') throw new RequestError(404, 'Unknown save operation.')
    if (path === '/api/checkpoints') {
      const {code, revision} = body
      const name = gameTitle(body.name)
      if (!name) throw new RequestError(400, saveNameError)
      if (typeof code !== 'string' || !/^[0-9A-F]{8}$/.test(code))
        throw new RequestError(400, 'Invalid world code.')
      const room = db.prepare(`SELECT revision,status FROM rooms WHERE code=? AND host=?
        AND (SELECT count(*) FROM seats WHERE code=rooms.code)=1`).get(code,user)
      if (!room || room.status !== 'active')
        throw new RequestError(404, 'Choose an active solo game to save.')
      if (revision !== room.revision) throw new RequestError(409, 'This world changed. Save again.')
      if (count.get(user).n >= 40) throw new RequestError(409, 'Delete an older save to free a slot.')
      const game = readGame(code)
      if (game.players[0].bot || game.players.slice(1).some(p => !p.bot))
        throw new RequestError(409, 'Shared worlds save automatically.')
      const seat = db.prepare('SELECT display_name FROM seats WHERE code=? AND user=?').get(code,user)
      const result = insert.run(user, name, game.players[0].civ, game.turn, Date.now(), JSON.stringify(game),seat.display_name)
      saveTitle.run(name,code,user)
      return {id: result.lastInsertRowid}
    }
    const {id} = body
    if (!Number.isSafeInteger(id) || id < 1) throw new RequestError(400, 'Invalid save.')
    const row = fetch.get(user, id)
    if (!row) throw new RequestError(404, 'Save unavailable.')
    if (path === '/api/checkpoints/delete') {
      remove.run(user, id)
      return {deleted: true}
    }
    if (path === '/api/checkpoints/restore') {
      const saved = JSON.parse(row.game)
      if (!supportedRecipe(saved)) throw new RequestError(409, recipeError)
      const game = migrateGame(saved)
      const copy = create(user, {
        civ: row.civ, displayName: row.displayName ?? '', bots: game.players.length - 1, mapSeed: game.mapSeed, difficulty: game.difficulty
      })
      write(copy, game)
      saveTitle.run(row.name,copy.code,user)
      return response(copy.code, user, game)
    }
    throw new RequestError(404, 'Unknown save operation.')
  }
}
