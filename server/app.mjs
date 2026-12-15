// SPDX-License-Identifier: AGPL-3.0-only
import { createReadStream, readdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { lifetime, openStore, RequestError } from './store.mjs'
import { MAP_VERSION } from '../src/earth/geography.ts'
import { viewDelivery } from './views.mjs'
import { openRooms } from './rooms.mjs'
import { mediaResponse, mediaTypes } from './media.mjs'

const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  ...mediaTypes, '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.zip': 'application/zip',
}

// Only serve known build files. Client paths are lookup keys, never filesystem paths.
function publicFiles(root, prefix = '', files = new Map()) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const url = prefix + '/' + entry.name
    const path = join(root, entry.name)
    if (entry.isDirectory()) publicFiles(path, url, files)
    const type = url === '/media.json' ? 'application/json; charset=utf-8' : types[extname(path)]
    if (entry.isFile() && type) files.set(url, { path, type })
  }
  return files
}

async function payload(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw new RequestError(415, 'Send JSON.')
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > 256 * 1024) throw new RequestError(413, 'The upload exceeds 256 KiB.')
    chunks.push(chunk)
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString())
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch { /* malformed input */ }
  throw new RequestError(400, 'Send a valid JSON object.')
}

export function createHost({ dist, database, restore, origin, previewOne = false, previewWorld = false, previewMars = false, cookiePath = '/', signup = true, guest = true }) {
  if (!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(cookiePath))
    throw new Error('OD_COOKIE_PATH must be a path such as / or /opendynasty/.')
  const files = publicFiles(dist)
  const manifest = files.get('/media.json')
  const media = manifest ? JSON.parse(readFileSync(manifest.path, 'utf8')).assets : {}
  for (const [url, file] of files) {
    if (!mediaTypes[extname(file.path)] && url !== '/source.zip') continue
    const bytes = statSync(file.path).size
    const entry = media[url.slice(1)]
    file.media = {type:file.type, bytes, sha256:entry?.bytes === bytes ? entry.sha256 : undefined}
  }
  const store = openStore(database)
  const rooms = openRooms(store.db)
  const deliver = viewDelivery()
  // The __Host- prefix requires Path=/. Use a separate cookie on shared hosts.
  // Local HTTP cookies are shared across ports. Keep earlier previews signed in.
  const cookie = previewMars && !origin ? 'od_preview_mars' : previewWorld && !origin ? 'od_preview_world' : previewOne && !origin ? 'od_preview_one' : cookiePath === '/' ? (origin ? '__Host-od' : 'od')
    : (origin ? '__Secure-opendynasty' : 'opendynasty')
  function setCookie(res, token) {
    res.setHeader('Set-Cookie', `${cookie}=${token}; Path=${cookiePath}; HttpOnly; SameSite=Strict; Max-Age=${token ? lifetime : 0}`
      + (origin ? '; Secure' : ''))
  }

  async function api(req, res, path, expected) {
    const write = req.method !== 'GET'
    if (write && req.headers.origin !== expected)
      throw new RequestError(403, 'Use the same site to play and save.')
    const body = write ? await payload(req) : null
    const token = (req.headers.cookie ?? '').split(/;\s*/).find(pair => pair.startsWith(cookie + '='))?.slice(cookie.length + 1) ?? ''
    const user = store.identify(token)
    const account = req.headers['x-opendynasty-user']
    if (account !== undefined && account !== user)
      throw new RequestError(409, !user && /^Guest-[a-f0-9]{12}$/.test(account)
        ? 'Guest access ended. Reload to start a new guest or sign in. An expired guest cannot recover a seat.'
        : 'Your signed-in account changed. Refresh before continuing.')
    const session = (name, value) => {
      const guestExpiresAt = name && store.guestExpiry(value)
      return { user:name, ...(guestExpiresAt ? {guestExpiresAt} : {}), ...(!signup ? {registrationOpen:false} : {}) }
    }

    if (/^\/api\/(rooms|checkpoints)(\/|$)/.test(path)) {
      if (!user) throw new RequestError(401, 'Please sign in or start a guest session.')
      if (write && !account) throw new RequestError(400, 'Specify the current player.')
      // Reject older clients before reading a world or restoring a save.
      if (req.headers['x-opendynasty-map'] !== MAP_VERSION)
        throw new RequestError(412, 'The game rules have changed. Reload this page before continuing.')
      const since = new URLSearchParams(req.url.split('?')[1]).get('since')
      return deliver(rooms(req.method, path, user, body, since),user,req.headers['x-opendynasty-view'])
    }

    switch (req.method + ' ' + path) {
      case 'GET /api/session':
        return session(user,token)
      case 'POST /api/guest': {
        if (user) return session(user,token)
        if (!guest) throw new RequestError(403, 'Guest sessions are closed on this server.')
        const name = store.guest()
        const guestToken = store.issue(name, token)
        setCookie(res, guestToken)
        return session(name,guestToken)
      }
      case 'POST /api/register':
      case 'POST /api/login': {
        const register = path.endsWith('register')
        if (register && !signup) throw new RequestError(403, 'Registration is closed on this server.')
        const name = await store.signIn(body.user, body.password, register, token)
        setCookie(res, store.issue(name, token))
        return { user: name }
      }
      case 'POST /api/logout':
        if (user && !account) throw new RequestError(400, 'Specify the current player.')
        store.revoke(token)
        setCookie(res, '')
        return {}
      case 'GET /api/campaign':
      case 'PUT /api/campaign': {
        if (!user) throw new RequestError(401, 'Please sign in again.')
        if (!write) return store.read(user)
        if (!account) throw new RequestError(400, 'Specify the current account.')
        if (!Number.isSafeInteger(body.revision) || body.revision < 0)
          throw new RequestError(400, 'Invalid campaign revision.')
        try {
          // Rebuild every state transition before allowing the backup to replace a known good one.
          restore(body.save)
        } catch {
          throw new RequestError(400, 'Invalid or unsupported campaign.')
        }
        return store.write(user, body.revision, body.save)
      }
      default:
        throw new RequestError(404, 'Unknown endpoint.')
    }
  }

  const server = createServer({ requestTimeout: 30000, headersTimeout: 10000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    try {
      const expected = origin || 'http://127.0.0.1:' + req.socket.localPort
      if (req.headers.host !== new URL(expected).host)
        throw new RequestError(403, 'Incorrect server address.')
      const path = req.url.split('?')[0]
      if (path.startsWith('/api/')) {
        res.end(JSON.stringify(await api(req, res, path, expected)))
        return
      }
      const file = files.get(path === '/' ? '/index.html' : path)
      if (!file || !['GET', 'HEAD'].includes(req.method)) throw new RequestError(404, 'File not found.')
      if (file.media) {
        const {status, headers, start, end} = mediaResponse(file.media, {
          method:req.method, version:new URLSearchParams(req.url.split('?')[1]).get('v'),
          range:req.headers.range, ifRange:req.headers['if-range'], ifNoneMatch:req.headers['if-none-match'],
        })
        res.statusCode = status
        for (const [key,value] of Object.entries(headers)) res.setHeader(key,value)
        if (req.method==='HEAD' || !end) return res.end()
        const stream = createReadStream(file.path, {start, end:end-1})
        res.on('close', () => stream.destroy())
        return stream.on('error', () => res.destroy()).pipe(res)
      }
      res.setHeader('Content-Type', file.type)
      if (req.method === 'HEAD') res.end()
      else createReadStream(file.path).on('error', () => res.destroy()).pipe(res)
    } catch (error) {
      req.resume()
      if (!(error instanceof RequestError))
        console.error('Host error', error instanceof Error ? error.code ?? error.name : 'Unexpected failure')
      res.statusCode = error instanceof RequestError ? error.status : 500
      res.end(JSON.stringify({ error: res.statusCode === 500 ? 'Unexpected server error.' : error.message }))
    }
  })
  server.once('close', store.close)
  return server
}
