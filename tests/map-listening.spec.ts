// SPDX-License-Identifier: AGPL-3.0-only
import { expect,test } from '@playwright/test'

test('Suomi hears the shore only after moving the pointer from the forest to the sea',async({page})=>{
  test.setTimeout(60_000)
  const button=(name:string|RegExp)=>page.getByRole('button',{name,exact:typeof name==='string'})
  const samples=new Set<string>()
  page.on('request',request=>samples.add(new URL(request.url()).pathname))
  const session=page.waitForResponse('**/api/session')
  await page.goto('/')
  await (await session).finished()
  await button(/^Suomi/).click()
  // Keep the pointer outside the board until the opening camera settles.
  await page.mouse.move(1,1)
  await button('Begin civilization').press('Enter')
  const board=page.getByLabel(/^Earth map,/)
  await expect(board).toBeVisible()
  const box=(await board.boundingBox())!
  const x=box.x+box.width/2,y=box.y+box.height/2
  await page.mouse.move(x,y)
  await expect.poll(()=>samples.has('/audio/forest.mp3'),{timeout:15_000}).toBe(true)
  expect(samples.has('/audio/shore.mp3')).toBe(false)
  // Two rows south of the first Settler, on the same column.
  const width=Math.min(box.width/6.7,box.height/4.55,198)
  await page.mouse.move(x,y+1.48*width)
  await expect.poll(()=>samples.has('/audio/shore.mp3'),{timeout:15_000}).toBe(true)
  await button('Game menu').click()
  await button('Music and sound settings').click()
  await expect(page.getByLabel('Ambient sounds')).toHaveValue('40')
  await expect(page.locator('#listening')).toContainText('pointer')
  await button('Pin selected hex').click()
  await expect(button('Pin selected hex')).toHaveAttribute('aria-pressed','true')
  await button('Follow map').click()
  await expect(button('Follow map')).toHaveAttribute('aria-pressed','true')
})
