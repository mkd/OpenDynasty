// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test, type Page } from '@playwright/test'

const button=(page:Page,name:string|RegExp)=>page.getByRole('button',{name,exact:typeof name==='string'})

async function begin(page:Page) {
  const session=page.waitForResponse('**/api/session')
  await page.goto('/')
  await (await session).finished()
  await button(page,/^Japan/).click()
  await button(page,'Begin civilization').click()
  await expect(page.locator('#earth')).toBeVisible()
}

for(const viewport of [{width:1920,height:1080},{width:1366,height:768},{width:390,height:844}]) {
  test.describe('Inspector at '+viewport.width+'px',()=>{
    test.use({viewport,hasTouch:viewport.width<600})
    test('map, orders and End turn share space in every inspector position',async({page})=>{
      await begin(page)
      const board=page.locator('#earth')
      const area=async()=>{
        const box=(await board.boundingBox())!
        return box.width*box.height/(viewport.width*viewport.height)
      }
      const end=button(page,'End turn'), found=button(page,/^Found city/)
      const check=async()=>{
        await expect(end).toBeInViewport({ratio:.99})
        await expect(end).toBeEnabled()
        await end.click({trial:true})
        await expect.poll(()=>board.evaluate(canvas=>{
          const box=canvas.getBoundingClientRect()
          return document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===canvas
        })).toBe(true)
      }
      const standard=await area()
      await check()
      await found.click({trial:true})
      if(viewport.width===390) {
        expect(standard).toBeGreaterThan(.46)
        await button(page,'Enlarge inspector').click()
        expect(await area()).toBeLessThan(standard)
        await check()
        await button(page,'Reduce inspector').click()
      } else {
        await button(page,'Pin inspector').click()
        expect(await area()).toBeGreaterThan(standard)
        await check()
        await button(page,'Pin inspector').click()
      }
      await button(page,'Hide inspector').click()
      expect(await area()).toBeGreaterThan(viewport.width===1920?.9:standard)
      await expect(found).toBeHidden()
      await check()
      await button(page,/^Units awaiting orders/).click()
      await button(page,/^Give orders to Settler/).click()
      await found.click()
      await expect(page.getByRole('dialog',{name:'Kyoto'})).toBeVisible()
    })
  })
}

test('a rival order preserves an active city edit, open garrison, list scroll and focus',async({page,request})=>{
  test.setTimeout(60_000)
  const session=page.waitForResponse('**/api/session')
  await page.goto('/')
  await (await session).finished()
  await button(page,'Host').click()
  await button(page,/^Japan/).click()
  const created=page.waitForRequest(req=>req.url().endsWith('/api/rooms') && req.method()==='POST')
  await button(page,'Create multiplayer room').click()
  const code=await page.locator('.code strong').innerText()
  const origin=new URL(page.url()).origin
  const guest=await request.post('/api/guest',{headers:{origin},data:{}})
  const headers={origin,'X-OpenDynasty-Map':(await created).headers()['x-opendynasty-map'],
    'X-OpenDynasty-User':(await guest.json()).user}
  const join=await request.post('/api/rooms/join',{headers,data:{code,civ:'egypt'}})
  expect(join.ok()).toBe(true)
  await button(page,'Start world').click()

  // Use real room requests from a separate session. The host sees the new
  // revision through the same HTTP polling path as a second player.
  async function rival(command:object) {
    const room=await request.get('/api/rooms/'+code,{headers})
    const {revision}=await room.json()
    const rendered=page.waitForResponse(async response=>{
      if(!response.url().includes('/api/rooms/'+code+'?since=')) return false
      return (await response.json()).revision>revision
    })
    const post=await request.post('/api/rooms/command',{headers,data:{code,revision,command}})
    expect(post.ok()).toBe(true)
    await rendered
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  }
  const founding=page.locator('#found-name')
  await page.locator('#details .district summary').click()
  await founding.fill('Harbor draft')
  await founding.press('ArrowLeft')
  await rival({type:'research',choice:'writing'})
  await expect(founding).toBeFocused()
  await expect(founding).toHaveValue('Harbor draft')
  await expect(founding).toHaveJSProperty('selectionStart',11)
  await expect(page.locator('#details .district')).toHaveJSProperty('open',true)
  await founding.press('Enter')
  const city=page.locator('dialog.city-sheet[open]')
  await city.locator('.cs-orders').getByRole('button',{name:/^Warrior /}).click()
  await city.getByRole('button',{name:/Fund now/}).click()
  await expect(city).toContainText('Fully funded')
  await button(page,'Close city').click()
  await button(page,'End turn').click()
  await expect(page.locator('#footer')).toContainText('Waiting for 1')
  await rival({type:'end'})
  await expect(page.locator('#date')).toContainText('Turn 2')
  await button(page,'Harbor draft').click()
  await city.locator('.district summary').click()
  await expect(city.locator('.cs-garrison details')).toHaveJSProperty('open',true)
  await button(page,'Rename city').click()
  const editor=city.getByLabel('City name',{exact:true})
  await editor.fill('Orchard Town')
  await editor.evaluate((input:HTMLInputElement)=>input.setSelectionRange(2,7))
  const orders=city.locator('.cs-orders')
  const y=await orders.evaluate(node=>{node.scrollTop=100;return node.scrollTop})
  expect(y).toBeGreaterThan(0)
  await rival({type:'research',choice:'stone'})
  await expect(editor).toBeFocused()
  await expect(editor).toHaveValue('Orchard Town')
  await expect(editor).toHaveJSProperty('selectionStart',2)
  await expect(editor).toHaveJSProperty('selectionEnd',7)
  await expect(city.locator('.district')).toHaveJSProperty('open',true)
  await expect(city.locator('.cs-garrison details')).toHaveJSProperty('open',true)
  await expect(orders).toHaveJSProperty('scrollTop',y)
})
