// SPDX-License-Identifier: AGPL-3.0-only
import { expect, test, type Page } from '@playwright/test'

const button=(page:Page,name:string|RegExp)=>page.getByRole('button',{name,exact:typeof name==='string'})

async function begin(page:Page) {
  await page.goto('/')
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
