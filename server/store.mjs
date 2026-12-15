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
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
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
    CREATE TABLE IF NOT EXISTS guests (
      user TEXT PRIMARY KEY REFERENCES players(user) ON UPDATE CASCADE
    ) STRICT;
  `)

  const guestSession = db.prepare(`SELECT user, expires FROM sessions JOIN guests USING (user)
    WHERE digest = ? AND expires > ?`)
  // Registering while playing as a guest upgrades the same row. The foreign
  // keys in rooms and seats follow the new username in this transaction.
  function upgrade(guest, token, user, salt, hash) {
    db.exec('BEGIN IMMEDIATE')
    try {
      if (guestSession.get(digest(token), Date.now())?.user !== guest)
        throw new RequestError(409, 'Your guest session changed. Refresh first.')
      db.prepare('DELETE FROM sessions WHERE user = ?').run(guest)
      const result = db.prepare(`UPDATE OR IGNORE players SET user = ?, salt = ?, hash = ?
        WHERE user = ?`).run(user, salt, hash, guest)
      if (!result.changes) throw new RequestError(409, 'That account name is taken.')
      db.prepare('DELETE FROM guests WHERE user = ?').run(user)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  // Bound account creation and password work on a small community server.
  let busy = 0
  const attempts = []
  function limitAttempts() {
    while (attempts[0] < Date.now() - 60000) attempts.shift()
    if (busy >= 3 || attempts.length >= 30)
      throw new RequestError(429, 'Too many sign-in requests. Try again in a minute.')
    attempts.push(Date.now())
  }

  function guest() {
    limitAttempts()
    const user = 'Guest-' + randomBytes(6).toString('hex')
    db.exec('BEGIN IMMEDIATE')
    try {
      // Guest access uses only the hashed, expiring session token.
      db.prepare('INSERT INTO players (user, salt, hash) VALUES (?, ?, ?)')
        .run(user, randomBytes(16), randomBytes(32))
      db.prepare('INSERT INTO guests VALUES (?)').run(user)
      db.exec('COMMIT')
      return user
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  async function signIn(user, password, register, token = '') {
    if (typeof user !== 'string' || !/^[a-zA-Z0-9_-]{3,24}$/.test(user))
      throw new RequestError(400, 'Use 3–24 letters, numbers, underscores or dashes.')
    if (register && /^guest-[a-f0-9]{12}$/i.test(user))
      throw new RequestError(400, 'Please choose a name outside the guest namespace.')
    if (typeof password !== 'string' || [...password].length < 12 || [...password].length > 128)
      throw new RequestError(400, 'Use a password of 12–128 characters.')

    limitAttempts()
    const visitor = register && guestSession.get(digest(token), Date.now())?.user
    const player = db.prepare('SELECT user, salt, hash FROM players WHERE user = ?').get(user)
    const salt = player?.salt ?? randomBytes(16)
    let hash
    busy++
    try {
      hash = await derive(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
    } finally {
      busy--
    }

    if (visitor) {
      upgrade(visitor, token, user, salt, hash)
    } else if (register) {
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
    db, signIn, guest,
    close: () => db.close(),
    guestExpiry(token) {
      return guestSession.get(digest(token), Date.now())?.expires
    },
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
