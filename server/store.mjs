// SPDX-License-Identifier: AGPL-3.0-only
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const digest = token => createHash('sha256').update(token).digest()
export const lifetime = 60 * 60 * 24 * 14

export class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function openStore(filename) {
  const db = new DatabaseSync(filename)
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      user TEXT PRIMARY KEY COLLATE NOCASE,
      salt BLOB NOT NULL,
      hash BLOB NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0,
      campaign TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      digest BLOB PRIMARY KEY,
      user TEXT NOT NULL REFERENCES players(user),
      expires INTEGER NOT NULL
    ) STRICT;
  `)

  // Keep the work and memory bound even behind a local reverse proxy.
  let busy = 0
  const attempts = []
  async function signIn(user, password, register) {
    if (typeof user !== 'string' || !/^[a-zA-Z0-9_-]{3,24}$/.test(user))
      throw new RequestError(400, 'Use 3–24 letters, numbers, underscores or dashes.')
    if (typeof password !== 'string' || [...password].length < 12 || [...password].length > 128)
      throw new RequestError(400, 'Use a password of 12–128 characters.')

    while (attempts[0] < Date.now() - 60000) attempts.shift()
    if (busy >= 3 || attempts.length >= 30)
      throw new RequestError(429, 'Too many sign-in requests. Try again in a minute.')
    attempts.push(Date.now())
    const player = db.prepare('SELECT user, salt, hash FROM players WHERE user = ?').get(user)
    const salt = player?.salt ?? randomBytes(16)
    let hash
    busy++
    try {
      hash = await derive(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
    } finally {
      busy--
    }

    if (register) {
      const insert = db.prepare('INSERT OR IGNORE INTO players (user, salt, hash) VALUES (?, ?, ?)')
      if (!insert.run(user, salt, hash).changes)
        throw new RequestError(409, 'That account name is taken.')
    } else {
      if (!player || !timingSafeEqual(hash, player.hash))
        throw new RequestError(401, 'Incorrect account name or password.')
      user = player.user
    }
    return user
  }

  return {
    signIn,
    close: () => db.close(),
    identify(token) {
      return db.prepare('SELECT user FROM sessions WHERE digest = ? AND expires > ?')
        .get(digest(token), Date.now())?.user ?? null
    },
    issue(user, previous) {
      const token = randomBytes(32).toString('base64url')
      db.prepare('DELETE FROM sessions WHERE digest = ? OR expires <= ?').run(digest(previous), Date.now())
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').run(digest(token), user, Date.now() + lifetime * 1000)
      return token
    },
    revoke(token) {
      db.prepare('DELETE FROM sessions WHERE digest = ?').run(digest(token))
    },
    read(user) {
      const { revision, campaign } = db.prepare('SELECT revision, campaign FROM players WHERE user = ?').get(user)
      return { revision, save: campaign === null ? null : JSON.parse(campaign) }
    },
    write(user, revision, save) {
      const updated = db.prepare(`UPDATE players SET campaign = ?, revision = revision + 1
        WHERE user = ? AND revision = ? RETURNING revision`).get(JSON.stringify(save), user, revision)
      if (!updated) throw new RequestError(409, 'Another device updated this campaign. Reload the server copy.')
      return updated
    },
  }
}
