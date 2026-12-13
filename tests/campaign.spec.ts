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

async function foundCity(page: Page, city: string, trainWarrior = false) {
  await button(page, 'Select Settler').click()
  await button(page, /^Found city/).click()
  const sheet = page.getByRole('dialog', { name: city, exact: true })
  await expect(sheet.getByRole('heading', { name: 'Population 1', exact: true })).toBeVisible()
  await expect(sheet).toContainText('Grows to 2')
  if (trainWarrior) {
    const warrior = sheet.getByRole('button', { name: /^Warrior\b/ })
    await warrior.click()
    await expect(warrior).toHaveAttribute('aria-pressed', 'true')
    await expect(sheet.getByRole('heading', { name: 'Warrior' })).toBeVisible()
  }
  await sheet.getByRole('button', { name: 'Close city' }).click()
  await expect(button(page, city)).toContainText(/· 1\s*↑ \d+t/)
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
      await foundCity(page, 'Tikal', true)
      await expect(page.locator('#details .highlight')).toContainText('Your order')
      await button(page, 'Select Explorer').click()
      await button(page, /^Auto-explore/).click()
      await expect(button(page, /^Take control/)).toBeVisible()

      await button(page, 'Research').click()
      const tree = page.getByRole('dialog', { name: 'Research tree' })
      await tree.getByLabel('Jump to discovery').selectOption('writing')
      await expect(tree.getByRole('region', { name: 'Technology dependencies' })
        .getByRole('button', { name: /^Writing ·/ })).toHaveAttribute('aria-pressed', 'true')
      const discovery = tree.locator('.rt-detail')
      await expect(discovery).toContainText('years')
      await expect(discovery).toContainText('Library')
      await expect(discovery).toContainText('Pottery')
      await expect(discovery).toContainText('Oral traditions')
      await button(page, 'Set research goal').click()
      await expect(tree).toBeHidden()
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
      await expect(date).toContainText('9,900 BC')

      await page.reload()
      await expect(date).toContainText('Turn 2')
      await expect(date).toContainText('9,900 BC')
      await expect(date).toContainText('Maya')
      await button(page, 'Tikal').click()
      await expect(page.getByRole('dialog', { name: 'Tikal' })
        .getByRole('heading', { name: 'Warrior' })).toBeVisible()
      await button(page, 'Close city').click()
      await expect(page.locator('#details .highlight')).toContainText('Warrior')
      await button(page, 'Research').click()
      await expect(tree.getByLabel('Jump to discovery')).toHaveValue('pottery')
      await tree.getByRole('button', { name: 'Goal · Writing' }).click()
      await expect(tree.getByLabel('Jump to discovery')).toHaveValue('writing')
      await button(page, 'Close research tree').click()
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
    await expect(button(host, 'Copy invite link')).toBeVisible()
    const code = await host.locator('.code strong').innerText()

    const guest = await guestContext.newPage()
    await openLobby(guest)
    await button(guest, 'Join').click()
    await button(guest, /^China/).click()
    await guest.getByLabel('Invitation code').fill(new URL('#join=' + code, host.url()).href)
    await expect(guest.getByLabel('Invitation code')).toHaveValue(code)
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
    await expect(guest.locator('#date')).toContainText('9,900 BC')

    await host.bringToFront()
    await expect(host.locator('#date')).toContainText('Turn 2')
    await expect(host.locator('#date')).toContainText('Egypt')
    await expect(button(host, 'Memphis')).toBeVisible()
    await expect(button(host, 'End turn')).toBeEnabled()
  } finally {
    await guestContext.close()
  }
})

test('a guest can register, sign back in and restore a named solo save into a separate world', async ({ page }) => {
  const user = 'consul_' + crypto.randomUUID().slice(-12)
  const password = crypto.randomUUID()
  const date = page.locator('#date')
  await openLobby(page)
  await button(page, /^Rome/).click()
  await button(page, 'Begin civilization').click()
  await foundCity(page, 'Rome')
  const original = page.url()
  const code = new URL(original).hash.slice(1)

  // Both the named save and the newer live world must survive the guest upgrade.
  await button(page, 'Save game').click()
  const save = page.getByRole('dialog', { name: 'Save game' })
  await save.getByLabel('Save name').fill('Founding of Rome')
  await save.getByRole('button', { name: 'Save this turn' }).click()
  await expect(page.locator('#notice')).toContainText('Saved this turn')
  await button(page, 'End turn').click()
  await expect(date).toContainText('9,900 BC')
  await button(page, 'Game menu').click()
  await button(page, 'Keep my worlds · Register').click()
  await page.getByLabel('Username').fill(user)
  await page.getByLabel('Password').fill(password)
  const reread = page.waitForResponse('**/api/rooms/' + code)
  await button(page, 'Register').click()
  await (await reread).finished()
  await expect(page).toHaveURL(original)

  await button(page, 'Game menu').click()
  await button(page, 'Account · ' + user).click()
  await button(page, 'Sign out').click()
  await button(page, 'Sign in').click()
  const login = page.getByRole('dialog', { name: 'Sign in' })
  await login.getByLabel('Username').fill(user)
  await login.getByLabel('Password').fill(password)
  await login.getByRole('button', { name: 'Sign in' }).click()
  const live = page.locator('[data-resume="' + code + '"]')
  await expect(live).toContainText('9,900 BC')

  await button(page, 'Load a save').click()
  const checkpoint = button(page, /^Founding of Rome/)
  await expect(checkpoint).toContainText('Turn 1')
  await checkpoint.click()
  await expect(date).toContainText('10,000 BC')
  await expect(date).toContainText('Turn 1')
  await expect(button(page, 'Rome')).toBeVisible()
  await expect(page).not.toHaveURL(original)
  await button(page, 'Game menu').click()
  await button(page, 'Return to worlds').click()
  await expect(page.locator('[data-resume]')).toHaveCount(2)
  await expect(live).toContainText('9,900 BC')
})
