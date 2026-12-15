// SPDX-License-Identifier: AGPL-3.0-only
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { restore } from '../src/game/engine.ts'
import { createHost } from './app.mjs'

const root = resolve(import.meta.dirname, '..')
const dist = realpathSync(join(root, 'dist'))
const port = Number(process.env.OD_PORT || 8080)
const origin = process.env.OD_ORIGIN
const bind = process.env.OD_BIND || '127.0.0.1'
if (!['127.0.0.1', '0.0.0.0'].includes(bind)) throw new Error('OD_BIND must be 127.0.0.1 or 0.0.0.0')
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid OD_PORT')
if (origin && (!origin.startsWith('https://') || new URL(origin).origin !== origin))
  throw new Error('OD_ORIGIN must be the exact HTTPS origin without a trailing slash.')

// Vite clears dist on build. A release assembled without Git includes this file in advance.
const archive = join(dist, 'source.zip')
if (!existsSync(archive)) {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  if (git('rev-parse', '--show-toplevel') !== root)
    throw new Error('Place the matching OpenDynasty source ZIP in dist/source.zip.')
  git('archive', '--format=zip', '--prefix=OpenDynasty/', '--output=' + archive, 'HEAD')
}

process.umask(0o077)
const data = resolve(process.env.OD_DATA_DIR || join(homedir(), '.local/share/opendynasty'))
mkdirSync(data, { recursive: true, mode: 0o700 })
const directory = realpathSync(data)
if (directory === dist || directory.startsWith(dist + sep))
  throw new Error('Set OD_DATA_DIR outside the public directory.')

const server = createHost({
  dist, database: join(directory, 'campaigns.sqlite'), origin, restore,
  cookiePath: process.env.OD_COOKIE_PATH,
  previewWorld: bind === '127.0.0.1' && process.env.OD_PREVIEW_WORLD === '1',
  previewOne: bind === '127.0.0.1' && process.env.OD_PREVIEW_ONE === '1',
  signup: process.env.OD_SIGNUP !== '0',
  guest: process.env.OD_GUEST !== '0',
})
server.listen(port, bind, () => {
  console.log('OpenDynasty listening on ' + bind + ':' + port)
  if (!origin) console.log('Open http://127.0.0.1:' + port)
  if (origin) console.log('Accepting proxied requests for ' + origin)
})
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close())
