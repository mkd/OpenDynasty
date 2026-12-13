// SPDX-License-Identifier: AGPL-3.0-only
// One explicit backup slot. Opening the menu never changes the active campaign.
type Session = { user: string | null }
type Slot = { revision: number, save: unknown }

async function request<T>(path: string, method = 'GET', body?: unknown, user?: string): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (user) headers['X-OpenDynasty-User'] = user
  const response = await fetch('/api/' + path, {
    method, headers, body: JSON.stringify(body), mode: 'same-origin', cache: 'no-store',
    redirect: 'error', signal: AbortSignal.timeout(15000),
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('This edition supports local saves. Accounts require the OpenDynasty server.')
  }
  const data = await response.json()
  if (response.status === 409 && user) {
    throw new Error('Your session or backup changed elsewhere. Refresh before trying again.')
  }
  if (!response.ok) throw new Error(data.error || 'The server could not complete this request.')
  return data
}

export function mountAccount(root: HTMLElement, getSave: () => unknown, replace: (value: unknown) => void) {
  root.innerHTML = '<h3>Server backup</h3><div class="stack"></div><p class="muted" role="status"></p>'
  const panel = root.querySelector('div')!
  const status = root.querySelector('p')!
  if (!/^https?:$/.test(location.protocol)) {
    status.textContent = 'Playing offline. Open a self-hosted game to sign in and share saves across devices.'
    return
  }

  async function run(work: () => Promise<void>) {
    if (panel.ariaBusy === 'true') return
    panel.ariaBusy = 'true'
    status.textContent = 'Connecting…'
    panel.querySelectorAll('button').forEach(button => button.disabled = true)
    try {
      await work()
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'Connection failed.'
    } finally {
      panel.ariaBusy = 'false'
      panel.querySelectorAll('button').forEach(button => button.disabled = false)
    }
  }

  function signedOut(register = false) {
    status.textContent = ''
    panel.innerHTML = `
      <form class="stack" method="post">
        <label>Username
          <input required name="user" autocomplete="username" minlength="3" maxlength="24"
            pattern="[a-zA-Z0-9_\\-]{3,24}" title="3–24 letters, numbers, underscores or hyphens">
        </label>
        <label>Password
          <input required name="password" type="password" minlength="12" maxlength="128"
            autocomplete="${register ? 'new-password' : 'current-password'}">
        </label>
        ${register ? '<p class="muted">Use 3–24 letters, digits, hyphens or underscores for your name and at least 12 characters for your password.</p>' : ''}
        <div class="row">
          <button type="submit" class="primary">${register ? 'Create account' : 'Sign in'}</button>
          <button type="button">${register ? 'Back to sign in' : 'New account'}</button>
        </div>
      </form>`
    const form = panel.querySelector('form')!
    form.querySelector('button[type="button"]')!.addEventListener('click', () => signedOut(!register))
    form.onsubmit = event => {
      event.preventDefault()
      const fields = new FormData(form)
      void run(async () => {
        const session = await request<Session>(register ? 'register' : 'login', 'POST', {
          user: fields.get('user'), password: fields.get('password'),
        })
        if (session.user) await signedIn(session.user)
      })
    }
  }

  async function signedIn(user: string) {
    panel.innerHTML = `
      <p>Signed in as <strong></strong>. Local saves stay on this device after sign-out.</p>
      <div class="row">
        <button type="button">Refresh</button>
        <button type="button">Sign out</button>
      </div>`
    panel.querySelector('strong')!.textContent = user
    const [refresh, logout] = panel.querySelectorAll('button')
    refresh.onclick = () => void run(connect)
    logout.onclick = () => void run(async () => {
      await request('logout', 'POST', {}, user)
      signedOut()
    })
    const readBackup = () => request<Slot>('campaign', 'GET', undefined, user)
    const slot = await readBackup()
    const actions = document.createElement('div')
    actions.className = 'row'
    actions.innerHTML = '<button type="button" class="primary">Back up game</button><button type="button">Restore backup</button>'
    const [upload, restore] = actions.querySelectorAll('button')
    panel.querySelector('p')!.after(actions)
    const showSlot = () => {
      restore.hidden = slot.save == null
      status.textContent = restore.hidden ? 'No server backup yet.' : 'Server backup · revision ' + slot.revision
    }
    showSlot()
    upload.onclick = () => {
      if (slot.save != null && !confirm('Overwrite your server backup with the game on this device?')) return
      void run(async () => {
        const save = getSave()
        const result = await request<{ revision: number }>('campaign', 'PUT', {
          revision: slot.revision, save,
        }, user)
        slot.revision = result.revision
        slot.save = save
        showSlot()
        status.textContent = 'Backup saved · revision ' + slot.revision
      })
    }
    restore.onclick = () => void run(async () => {
      // Another tab may have switched accounts or replaced this revision.
      const current = await readBackup()
      if (current.revision !== slot.revision || current.save == null) {
        throw new Error('Your backup changed elsewhere. Refresh before trying again.')
      }
      if (!panel.isConnected || panel.closest('dialog:not([open])')) return
      showSlot()
      if (confirm('Replace the current game on this device with backup ' + current.revision + '?')) {
        replace(current.save)
      }
    })
  }

  async function connect() {
    const { user } = await request<Session>('session')
    if (!root.querySelector('a') && panel.parentNode === root) {
      const source = document.createElement('a')
      source.href = '/source.zip'
      source.textContent = 'Download server and game source'
      root.append(source)
    }
    if (user) await signedIn(user)
    else signedOut()
  }
  void run(connect)
}
