// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const map = (page: Page) => page.getByLabel(/^Living Frontiers map,/)
const trade = (page: Page) => page.locator('#details section.trade-panel')

async function chooseFrontier(page: Page) {
  const session = page.waitForResponse('**/api/session')
  await page.goto('/')
  await (await session).finished()
  await page.getByLabel('Find a civilization').pressSequentially('Finland')
  await button(page, /^Suomi/).press('Enter')
  await button(page, 'Living Frontiers').press('Enter')
  await expect(button(page, 'Living Frontiers')).toBeFocused()
  await expect(page.getByLabel('AI civilizations')).toBeDisabled()
  await expect(page.getByLabel('AI civilizations')).toHaveValue('1')
  await expect(page.locator('#homeland')).toContainText('Seed 17')
}

async function endTurn(page: Page, next: number) {
  await page.keyboard.press('e')
  await expect(page.locator('#date')).toContainText('Turn ' + next)
}

async function capture(page: Page, scene: string) {
  await test.info().attach(scene, { body: await page.screenshot({ scale: 'device' }), contentType: 'image/png' })
}

// Sample browser frame intervals during a real out-and-back drag. Device
// and driver scheduling affect these numbers, so keep the raw series for
// comparison on the same hardware rather than imposing a CI time limit.
async function pan(page: Page) {
  const box = (await map(page).boundingBox())!
  const x = box.x + box.width / 2, y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.evaluate(() => {
    document.addEventListener('pointerdown', () => {
      let released = false
      document.addEventListener('pointerup', () => { released = true }, { once: true })
      const tick = () => {
        performance.mark(released ? 'pan-finish' : 'pan-frame')
        if (!released) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }, { once: true })
  })
  await page.mouse.down()
  await page.mouse.move(x - box.width * .35, y, { steps: 24 })
  await page.mouse.move(x, y, { steps: 24 })
  await page.mouse.up()
  await page.waitForFunction(() => performance.getEntriesByName('pan-finish').length > 0)
  return page.evaluate(() => {
    const times = performance.getEntriesByName('pan-frame').map(e => e.startTime)
    const frameMs = times.slice(1).map((t, i) => t - times[i])
    const sorted = [...frameMs].sort((a, b) => a - b)
    return { frameMs, p95Ms: sorted[Math.ceil(sorted.length * .95) - 1] ?? null }
  })
}

for (const [width, height, dpr] of [[1920, 1080, 1], [1920, 1080, 2], [1366, 768, 1], [390, 844, 2]]) {
  test.describe(`Living Frontiers · ${width} × ${height} at ${dpr}×`, () => {
    const phone = width === 390
    test.use({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: phone, isMobile: phone,
      reducedMotion: 'no-preference' })

    test('preview the harbor, seek a neighbor and reconnect after a paid crossing', async ({ page, browser }) => {
      test.setTimeout(90_000)
      const errors: string[] = []
      const banks: string[] = []
      page.on('pageerror', e => errors.push(e.message))
      page.on('request', r => {
        const path = new URL(r.url()).pathname
        if (path.startsWith('/audio/')) banks.push(path)
      })
      await chooseFrontier(page)
      expect(banks).toEqual([])
      const opening = button(page, 'Begin civilization')
      const audio = page.waitForResponse(r => new URL(r.url()).pathname === '/audio/tides.mp3')
      if (phone) await opening.tap()
      else await opening.click()
      const canvas = map(page)
      await expect(canvas).toBeInViewport()
      await expect(button(page, 'Music and sounds')).toHaveAttribute('aria-pressed', 'true')
      const score = await audio
      expect(score.ok()).toBe(true)
      expect(score.headers()['content-type']).toContain('audio/mpeg')
      expect(new URL(score.url()).searchParams.get('v')).toMatch(/^[a-f0-9]{64}$/)
      expect(await score.finished()).toBeNull()
      await expect.poll(() => banks).toContain('/audio/foley.mp3')
      const tip = page.getByRole('region', { name: 'Frontier tip' })
      await expect(tip).toContainText('Harbor or inland?')
      await expect(button(page,'Found city')).toBeInViewport({ ratio:.99 })
      await expect(button(page,'Walk inland')).toBeInViewport({ ratio:.99 })
      await button(page,'Game menu').click()
      await button(page,'Music and sound settings').click()
      await expect(page.locator('#ready-samples')).toContainText(/Orchestra.*Actions/,{timeout:15000})
      for(const name of ['Shore','Battle','Trade']) await expect(button(page,name)).toBeEnabled()
      await button(page,'Close').click()
      await expect(button(page, 'End turn')).toBeInViewport({ ratio: .99 })
      const surface = await canvas.evaluate((el: HTMLCanvasElement) => ({
        pixels: [el.width, el.height], size: [el.clientWidth, el.clientHeight],
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
      }))
      expect(surface.reduced).toBe(false)
      // Auto preserves device scale until it reaches its 4.5 MP ceiling.
      const ceiling=Math.sqrt(4_500_000/(surface.size[0]*surface.size[1]))
      expect(surface.pixels).toEqual(surface.size.map(n=>Math.round(n*Math.min(ceiling,dpr))))
      if(ceiling<dpr) {
        // The largest desktop case must also render at 2× on demand.
        await button(page,'Game menu').click()
        await button(page,'Language and accessibility').click()
        const quality=page.getByRole('combobox',{name:'Graphics',exact:true})
        await expect(quality).toHaveValue('auto')
        await quality.selectOption('ultra')
        await expect.poll(()=>canvas.evaluate((el:HTMLCanvasElement)=>[el.width,el.height]))
          .toEqual(surface.size.map(n=>n*dpr))
        await quality.selectOption('auto')
        await button(page,'Close').click()
        await expect.poll(()=>canvas.evaluate((el:HTMLCanvasElement)=>[el.width,el.height])).toEqual(surface.pixels)
      }
      await capture(page, 'harbor')
      const drag = await pan(page)
      await button(page, 'Select Settler').click()
      await page.evaluate(() => {
        document.addEventListener('keydown', () => {
          performance.mark('route-key')
          requestAnimationFrame(() => performance.measure('route-frame', 'route-key'))
        }, { capture: true, once: true })
      })
      await page.keyboard.press('g')
      const preview = page.getByRole('status', { name: 'Route preview' })
      const box = (await canvas.boundingBox())!
      const x = box.x + box.width * .78, y = box.y + box.height / 2
      if (phone) await page.touchscreen.tap(x, y)
      else await page.mouse.move(x, y)
      await expect(preview).toContainText(phone ? 'Tap again' : /turns?/)
      await page.keyboard.press('Escape')
      await expect(preview).toBeHidden()

      await page.keyboard.press('f')
      await expect(page.getByRole('dialog', { name: 'Turku' })).toBeVisible()
      await button(page, 'Close city').click()
      await expect(page.getByRole('dialog',{name:'Turku'})).toBeHidden()
      await expect(button(page,'Delegate to worker')).toBeVisible()
      await button(page, 'Delegate to worker').click()
      await expect(tip).toContainText('Meet at the River Fair')
      await tip.getByRole('button', { name: 'Select explorer' }).click()
      const seek = page.waitForResponse('**/api/rooms/command')
      await button(page, /^Seek neighbors/).click()
      await expect(button(page, /^Take control/)).toContainText('Looking for neighbors')
      const response = await seek
      expect(response.ok()).toBe(true)
      await response.finished()
      const timing = response.request().timing()
      await capture(page, 'seeking')
      await endTurn(page, 2)
      await endTurn(page, 3)
      await endTurn(page, 4)
      await button(page, 'Review agreements').click()
      const offer = trade(page)
      await expect(offer).toContainText('You +2 gold · Rival +1 per turn')
      await button(page, 'Accept passage').click()
      await expect(offer).toContainText('10 harvests left')
      await endTurn(page, 5)
      const receipt = 'Earned 2 gold · Rival 1 gold'
      await expect(offer).toContainText(receipt)
      await expect(button(page, /^Gold 106,/)).toBeVisible()
      await capture(page, 'first-payment')
      // Chromium may expose approximate heap statistics. Report a null
      // value on other engines and keep the canvas allocation separate.
      const device = await page.evaluate(() => {
        const heap = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
        const canvas = document.querySelector<HTMLCanvasElement>('#earth')!
        return {
          userAgent: navigator.userAgent, hardwareConcurrency: navigator.hardwareConcurrency,
          jsHeapBytes: heap?.usedJSHeapSize ?? null, visibleCanvasRGBABytes: canvas.width * canvas.height * 4,
          routeKeyToFrameMs: performance.getEntriesByName('route-frame')[0].duration
        }
      })
      await test.info().attach('frontier-timings.json', {
        contentType: 'application/json',
        body: JSON.stringify({ seed: 17, width, height, dpr, surface, device, browser: browser.version(),
          pan: drag, seekRequestMs: timing.responseEnd, banks }, null, 2)
      })

      await page.reload()
      await expect(canvas).toBeInViewport()
      await expect(page.locator('#date')).toContainText('Turn 5')
      await button(page, 'World').click()
      await expect(offer).toContainText(receipt)
      await expect(offer).toContainText('9 harvests left')
      await expect(button(page, /^Gold 106,/)).toBeVisible()
      await button(page, 'Game menu').click()
      await page.getByRole('dialog').getByRole('button', { name: 'Chronicle' }).click()
      const log = page.getByRole('dialog', { name: 'Chronicle' })
      for (const text of ['First contact', 'River Fair proposal', 'Passage agreed']) {
        await expect(log.locator('p').filter({ hasText: text })).toHaveCount(1)
      }
      expect(errors).toEqual([])
    })
  })
}

test('muted keyboard play reaches the inland site and preserves a refused agreement', async ({ page }) => {
  test.setTimeout(60_000)
  await chooseFrontier(page)
  const press = (name: string | RegExp) => button(page, name).press('Enter')
  // Set a genuine mute preference in the lobby before opening the map.
  await press('Music and sounds')
  await press('Music and sounds')
  await expect(button(page, 'Music and sounds')).toHaveAttribute('aria-pressed', 'false')
  const banks: string[] = []
  page.on('request', r => { if (r.url().includes('/audio/')) banks.push(r.url()) })
  await press('Begin civilization')
  await expect(map(page)).toBeVisible()
  await press('Game menu')
  await press(/^High-contrast crests/)
  await press(/^Reduce map motion/)
  await expect(button(page, /^Reduce map motion/)).toBeFocused()
  await press('Close')
  await press('Walk inland')
  await expect(button(page, /^Take control/)).toBeVisible()
  await endTurn(page, 2)
  await endTurn(page, 3)
  await page.keyboard.press('u')
  const arrivals = page.getByRole('region', { name: 'Arrivals' })
  await arrivals.getByRole('button', { name: /^Give orders to Settler/ }).press('Enter')
  await page.keyboard.press('f')
  await expect(page.getByRole('dialog', { name: 'Turku' })).toBeVisible()
  await press('Close city')
  await press('Delegate to worker')
  // An order must be acknowledged before another hotkey can be sent.
  await expect(button(page,'Delegate to worker')).toHaveCount(0)
  await endTurn(page, 4)
  await endTurn(page, 5)
  await press('Review agreements')
  await endTurn(page, 6)
  await expect(trade(page)).toContainText('You +1 gold · Rival +2 per turn')
  await press(/^Decline/)
  await expect(trade(page)).toContainText('Negotiate again on turn 9')
  await page.reload()
  await expect(map(page)).toBeVisible()
  await press('World')
  await expect(trade(page)).toContainText('Passage declined')
  await expect(trade(page)).toContainText('Negotiate again on turn 9')
  await expect(button(page, 'Music and sounds')).toHaveAttribute('aria-pressed', 'false')
  await press('Game menu')
  for (const option of [/^High-contrast crests/, /^Reduce map motion/]) {
    await expect(button(page, option)).toHaveAttribute('aria-pressed', 'true')
  }
  expect(banks).toEqual([])
})
