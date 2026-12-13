// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function openLobby(page: Page) {
  // The initial lobby renders before the server identifies the player.
  const session = page.waitForResponse('**/api/session')
  await page.goto('/')
  await (await session).finished()
  await expect(page.getByRole('heading', { name: 'Choose a civilization' })).toBeVisible()
}

async function foundCity(page: Page, city: string) {
  await button(page, 'Select Settler').click()
  await button(page, /^Found city/).click()
  await expect(page.getByRole('heading', { name: city, exact: true })).toBeVisible()
  await expect(button(page, 'Select Settler')).toHaveCount(0)
}

for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
  test.describe(`Earth at ${viewport.width}px`, () => {
    test.use({ viewport, hasTouch: viewport.width < 600 })

    test('found a capital, direct production and research, then resume after a harvest', async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(error.message))
      await openLobby(page)
      await button(page, /^Maya/).click()
      await expect(page.getByRole('heading', { name: 'Maya' })).toBeVisible()
      await page.getByLabel('AI civilizations').selectOption('2')
      await button(page, 'Begin civilization').click()

      await expect(page.getByLabel(/^Earth map/)).toBeInViewport()
      const date = page.locator('#date')
      await expect(date).toContainText('10,000 BC')
      await expect(date).toContainText('Turn 1')
      for (const role of ['Settler', 'Explorer', 'Warrior', 'Worker']) {
        await expect(button(page, 'Select ' + role)).toBeVisible()
      }
      await foundCity(page, 'Tikal')
      await button(page, /^Warrior ·/).click()
      await expect(page.locator('#details .highlight')).toContainText('Your order')
      await button(page, 'Select Explorer').click()
      await button(page, /^Auto-explore/).click()
      await expect(button(page, /^Take control/)).toBeVisible()

      await button(page, 'Research').click()
      await button(page, /^Writing ·/).click()
      await expect(page.locator('#details')).toContainText('Working toward Writing')
      await expect(date).toContainText('Pottery')
      await button(page, 'Society').click()
      await expect(button(page, /^Monarchy/)).toBeDisabled()
      await expect(page.getByRole('heading', { name: /^Religion/ })).toBeVisible()
      await button(page, 'World').click()
      await expect(page.getByRole('heading', { name: 'Road to Mars' })).toBeVisible()
      await expect(page.locator('.civil').filter({ hasText: 'AI ·' })).toHaveCount(2)
      await button(page, 'End turn').click()
      await expect(date).toContainText('Turn 2')
      await expect(date).not.toContainText('10,000 BC')

      await page.reload()
      await expect(date).toContainText('Turn 2')
      await expect(date).toContainText('Maya')
      await button(page, 'Tikal').click()
      await expect(page.locator('#details .highlight')).toContainText('Warrior')
      await button(page, 'Research').click()
      await expect(page.locator('#details')).toContainText('Working toward Writing')
      expect(errors).toEqual([])
    })
  })
}

test('two independent players share a world and both must end the turn', async ({ page: host, browser, baseURL }) => {
  const guestContext = await browser.newContext({ baseURL, reducedMotion: 'reduce' })
  try {
    await openLobby(host)
    await button(host, 'Host').click()
    await button(host, /^Egypt/).click()
    await button(host, 'Create multiplayer room').click()
    await expect(button(host, 'Waiting for a rival')).toBeDisabled()
    const code = await host.locator('.code strong').innerText()

    const guest = await guestContext.newPage()
    await openLobby(guest)
    await button(guest, 'Join').click()
    await button(guest, /^China/).click()
    await guest.getByLabel('Invitation code').fill(code)
    await button(guest, 'Join world').click()
    await expect(guest.locator('.code strong')).toHaveText(code)
    await host.bringToFront()
    await expect(host.locator('#roster')).toContainText('China')
    await button(host, 'Start world').click()
    await foundCity(host, 'Memphis')
    await button(host, 'End turn').click()
    await expect(host.locator('#footer')).toContainText('Waiting for 1')
    await expect(host.locator('#date')).toContainText('Turn 1')

    // Reconnect as the second player while the host's orders are locked.
    await guest.bringToFront()
    await guest.reload()
    await expect(guest.locator('#date')).toContainText('China')
    await expect(guest.locator('#date')).toContainText('Turn 1')
    await foundCity(guest, 'Luoyang')
    await button(guest, 'End turn').click()
    await expect(guest.locator('#date')).toContainText('Turn 2')

    await host.bringToFront()
    await expect(host.locator('#date')).toContainText('Turn 2')
    await expect(host.locator('#date')).toContainText('Egypt')
    await expect(button(host, 'Memphis')).toBeVisible()
    await expect(button(host, 'End turn')).toBeEnabled()
  } finally {
    await guestContext.close()
  }
})
