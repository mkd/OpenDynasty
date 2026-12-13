// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createHost } from '../server/app.mjs'
import { restore } from '../src/game/engine.ts'

const credentials = { user: 'River', password: 'testing with a long passphrase' }
const save = { version: 1, seed: 42, mode: 'winter', commands: [{ type: 'found', site: 0 }] }

async function fixture(t: TestContext, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'od-host-'))
  const database = join(dir, 'campaigns.sqlite')
  const dist = join(dir, 'dist')
  mkdirSync(dist)
  writeFileSync(join(dist, 'index.html'), 'valley')
  symlinkSync(database, join(dist, 'hidden.zip'))
  let server, base = ''
  async function restart() {
    if (server) await close()
    server = createHost({ dist, database, restore, ...options })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    base = 'http://127.0.0.1:' + server.address().port
  }
  async function close() {
    server.close()
    await once(server, 'close')
  }
  t.after(async () => {
    if (server?.listening) await close()
    rmSync(dir, { recursive: true, force: true })
  })
  await restart()
  function call(path: string, method = 'GET', body?: unknown, cookie = '', headers = {}) {
    return fetch(base + '/api/' + path, {
      method, body: JSON.stringify(body),
      headers: { origin: base, 'content-type': 'application/json', cookie, ...headers },
    })
  }
  return { call, base, restart }
}

function session(res: Response) {
  const cookie = res.headers.get('set-cookie')!
  assert.match(cookie, /HttpOnly; SameSite=Strict/)
  return cookie.split(';')[0]
}

test('a session survives restart, rejects other players and expires on logout', async t => {
  const { call, restart } = await fixture(t)
  assert.deepEqual(await (await call('session')).json(), { user: null })
  assert.equal((await call('campaign')).status, 401)
  const first = session(await call('register', 'POST', credentials))
  const account = { 'X-OpenDynasty-User': credentials.user }
  assert.deepEqual(await (await call('campaign', 'GET', undefined, first)).json(), { revision: 0, save: null })
  const second = session(await call('register', 'POST', { ...credentials, user: 'Other' }))
  const attempt = { revision: 0, save }
  assert.equal((await call('campaign', 'PUT', attempt, second, account)).status, 409)
  assert.equal((await call('campaign', 'GET', undefined, second, account)).status, 409)
  assert.equal((await call('campaign', 'PUT', attempt, first)).status, 400)
  assert.deepEqual(await (await call('campaign', 'PUT', attempt, first, account)).json(), { revision: 1 })
  await restart()
  assert.deepEqual(await (await call('campaign', 'GET', undefined, second)).json(), { revision: 0, save: null })
  assert.equal((await call('logout', 'POST', {}, first, account)).status, 200)
  assert.equal((await call('campaign', 'GET', undefined, first)).status, 401)
  const login = await call('login', 'POST', { ...credentials, user: 'river' })
  assert.deepEqual(await login.json(), { user: credentials.user })
  const fresh = session(login)
  assert.notEqual(fresh, first)
  assert.deepEqual(await (await call('campaign', 'GET', undefined, fresh)).json(), { revision: 1, save })
})

test('command validation and an atomic revision check protect the last good save', async t => {
  const { call } = await fixture(t)
  const token = session(await call('register', 'POST', credentials))
  const put = (revision: number, data: unknown) =>
    call('campaign', 'PUT', { revision, save: data }, token, { 'x-opendynasty-user': credentials.user })
  const races = await Promise.all([put(0, save), put(0, save)])
  assert.deepEqual(races.map(r => r.status).sort(), [200, 409])
  assert.equal((await put(1, { ...save, version: 99 })).status, 400)
  assert.equal((await put(1, { ...save, commands: [...save.commands, ...save.commands] })).status, 400)
  assert.equal((await put(1, { padding: 'x'.repeat(262144) })).status, 413)
  assert.deepEqual(await (await call('campaign', 'GET', undefined, token)).json(), { revision: 1, save })
})

test('public files stay separate from the database, and writes require local JSON requests', async t => {
  const { base, call } = await fixture(t)
  assert.equal(await (await fetch(base + '/')).text(), 'valley')
  for (const path of ['/hidden.zip', '/campaigns.sqlite', '/..%2fcampaigns.sqlite']) {
    assert.equal((await fetch(base + path)).status, 404)
  }
  const register = (data: unknown, headers = {}) => call('register', 'POST', data, '', headers)
  assert.equal((await register(credentials, { origin: 'https://other.invalid' })).status, 403)
  assert.equal((await register(credentials, { 'content-type': 'text/plain' })).status, 415)
  assert.equal((await register({ ...credentials, password: 'tiny' })).status, 400)
  assert.equal((await register({ ...credentials, user: 'bad space' })).status, 400)
  assert.equal((await register(credentials)).status, 200)
  assert.equal((await register({ ...credentials, user: 'RIVER' })).status, 409)
  assert.equal((await call('login', 'POST', { ...credentials, password: 'different passphrase' })).status, 401)
})

test('HTTPS proxy mode checks the host and sets a secure origin-bound cookie', async t => {
  const origin = 'https://dynasty.example'
  const { base, call } = await fixture(t, { origin })
  assert.equal((await call('session')).status, 403)
  const req = request(base + '/api/register', {
    method: 'POST', headers: { origin, host: 'dynasty.example', 'Content-Type': 'application/json' },
  })
  req.end(JSON.stringify(credentials))
  const [res] = await once(req, 'response')
  res.resume()
  assert.equal(res.statusCode, 200)
  assert.match(res.headers['set-cookie'][0], /^__Host-od=.*; Secure$/)
})

test('a shared HTTPS host scopes the game session and clears it on the same path', async t => {
  const origin = 'https://dynasty.example'
  const { base } = await fixture(t, { origin, cookiePath: '/opendynasty/' })
  async function proxy(path: string, method: string, cookie = '', name = '') {
    const req = request(base + '/api/' + path, {
      method, headers: {
        origin, host: 'dynasty.example', cookie, 'Content-Type': 'application/json',
        ...(name ? { 'x-opendynasty-user': name } : {}),
      },
    })
    req.end(method === 'POST' ? '{}' : undefined)
    const [res] = await once(req, 'response')
    let data = ''
    for await (const chunk of res) data += chunk
    assert.equal(res.statusCode, 200, data)
    return { cookie: res.headers['set-cookie']?.[0], body: JSON.parse(data) }
  }
  const guest = await proxy('guest', 'POST')
  assert.match(guest.cookie, /^__Secure-opendynasty=[^;]+; Path=\/opendynasty\/; HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/)
  const token = guest.cookie.split(';')[0]
  assert.deepEqual((await proxy('session', 'GET', 'other=abc; ' + token)).body, guest.body)
  const logout = await proxy('logout', 'POST', token, guest.body.user)
  assert.equal(logout.cookie, '__Secure-opendynasty=; Path=/opendynasty/; HttpOnly; SameSite=Strict; Max-Age=0; Secure')
  assert.equal((await proxy('session', 'GET', token)).body.user, null)
})

test('cookie paths cannot contain header attributes or relative segments', () => {
  for (const cookiePath of ['opendynasty/', '//', '/../', '/game; Domain=example.com/', '/game']) {
    assert.throws(() => createHost({ cookiePath }), /OD_COOKIE_PATH/)
  }
})
