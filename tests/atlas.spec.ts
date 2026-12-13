// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test } from '@playwright/test'

for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
  test.describe(`${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport })

    test('compare artwork, explore the valley and change its history in place', async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      const active = page.locator('#paintings img.active')

      await page.addInitScript(() => localStorage.setItem('od-review-layout', '2'))
      await page.goto('/atlas.html')
      await expect(button('Living Antiquity')).toHaveAttribute('aria-pressed', 'true')
      await expect(active).toHaveAttribute('alt', /^Living Antiquity/)
      for (const study of ['Painted Atlas', 'Carved Kingdoms', 'Living Antiquity']) {
        await expect(button(study)).toBeInViewport({ ratio: .99 })
        await button(study).click()
        await expect(button(study)).toHaveAttribute('aria-pressed', 'true')
        await expect(active).toHaveAttribute('alt', new RegExp('^' + study))
      }
      await expect(button('Explore the valley')).toBeInViewport({ ratio: .99 })
      await button('Explore the valley').click()
      await expect(page.locator('#gallery')).toBeHidden()
      await expect(page.locator('#ground')).toBeVisible()
      await expect(button('Merchant Quay')).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('#error')).toBeHidden()
      for (const selector of ['#epochs', '.tools']) {
        await expect(page.locator(selector)).toBeInViewport({ ratio: .99 })
      }
      await expect.poll(() =>
        page.locator('#plates img').evaluateAll((images) =>
          images.filter((image) => image instanceof HTMLImageElement && image.naturalWidth > 0).length
        )
      ).toBe(4)

      await page.mouse.click(viewport.width / 2, viewport.height / 2)
      await expect(page.locator('#inspector')).toBeInViewport({ ratio: .99 })
      await expect(page.locator('#name')).not.toBeEmpty()
      await button('Close selection').click()
      await expect(page.locator('#inspector')).toBeHidden()

      await page.keyboard.press('1')
      await expect(page.locator('#name')).toHaveText('Reedhaven')
      await expect(page.locator('#inspector')).toBeVisible()
      await expect(button('Merchant Quay')).toHaveAttribute('aria-pressed', 'true')
      await button('Compare architecture').click()
      const comparison = page.getByRole('dialog', { name: 'One harbor, three traditions' })
      await expect(comparison).toBeVisible()
      await expect.poll(() =>
        comparison.locator('img').evaluate((img) => (img as HTMLImageElement).naturalWidth)
      )
        .toBeGreaterThan(0)
      await page.keyboard.press('Escape')
      await expect(comparison).toBeHidden()
      await expect(page.locator('#name')).toHaveText('Reedhaven')
      await page.keyboard.press('g')
      await expect(button('Hex grid')).toHaveAttribute('aria-pressed', 'true')

      const scale = page.locator('#scale')
      const previous = await scale.innerText()
      await button('Zoom in').click()
      await expect(scale).not.toHaveText(previous)
      const zoomed = await scale.innerText()
      expect(parseInt(zoomed, 10)).toBeGreaterThan(parseInt(previous, 10))

      // The label's anchor captures pan independently of the zoom indicator.
      const port = page.locator('#places .place').filter({ hasText: 'Reedhaven' })
      await expect(port).toBeVisible()
      const anchor = () =>
        port.evaluate((el) => {
          const { x, y, width, height } = el.getBoundingClientRect()
          return [Math.round(x + width / 2), Math.round(y + height)]
        })
      const position = await anchor()
      for (const stage of ['Before', 'Hill Keep', 'Garden Port', 'Merchant Quay']) {
        await button(stage).click()
        await expect(button(stage)).toHaveAttribute('aria-pressed', 'true')
        await expect(page.locator('#epochs [aria-pressed="true"]')).toHaveCount(1)
        await expect(page.locator('#trait')).toHaveText('Two grain per turn')
        await expect(page.locator('#type')).toHaveText('River mouth')
        await expect(page.locator('#compare')).toBeVisible({ visible: stage === 'Merchant Quay' })
        await expect(scale).toHaveText(zoomed)
        await expect.poll(anchor).toEqual(position)
      }

      await button('Art studies').click()
      await expect(page.locator('#map')).toBeHidden()
      await expect(button('Explore the valley')).toBeVisible()
      expect(errors).toEqual([])
    })
  })
}
