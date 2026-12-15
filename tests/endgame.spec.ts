// SPDX-License-Identifier: AGPL-3.0-only
import { expect,test,type Page } from '@playwright/test'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { projects,techs } from '../src/earth/content.ts'
import type { RoomSummary } from '../src/earth/types.ts'

async function completedWorld(page:Page) {
  // The actual engine projects each result. No test-only victory command,
  // session or data must be present in the production server.
  const game=applyCommand(createGame(['finland','egypt'],0,undefined,'easy',false,true),0,
    {type:'found',unit:1,name:'River & Home'})
  const mars:RoomSummary={
    code:'F0000001',host:'player',status:'finished',turn:211,revision:7,bots:0,
    players:[{user:'player',civ:'finland'},{user:'ally',civ:'egypt'}],result:{civ:'finland',route:'mars'}
  }
  const earth:RoomSummary={...mars,code:'F0000002',result:{civ:'egypt',route:'earth'}}
  game.turn=mars.turn
  game.winner=1
  game.reason='Last independent civilization on Earth.'
  const earthView=structuredClone(project(game,0))
  game.winner=0
  game.reason='Established a permanent colony on Mars.'
  game.players[0].projects=projects.slice()
  game.players[0].techs=Object.keys(techs)
  game.players[0].history!.push({turn:game.turn,key:'victory',audience:0,
    params:{civ:'Suomi',reason:game.reason},text:'Suomi wins. '+game.reason})
  const marsView=project(game,0)
  await page.route('**/api/**',route=>{
    const path=new URL(route.request().url()).pathname
    const json=path==='/api/session'?{user:'player'}:
      path==='/api/rooms'?{rooms:[mars,earth]}:
      path==='/api/rooms/'+mars.code?{...mars,view:marsView}:
      path==='/api/rooms/'+earth.code?{...earth,view:earthView}:null
    return json?route.fulfill({json}):route.abort()
  })
  await page.goto('/#'+mars.code)
}

test('revisit a Mars victory, step through scenes, review a loss and inspect the same Earth',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  const painting=page.waitForResponse(response=>new URL(response.url()).pathname==='/panoramas/mars.webp')
  await completedWorld(page)
  const victory=page.getByRole('dialog',{name:'Victory',exact:true})
  const action=(name:string)=>victory.getByRole('button',{name,exact:true}).click()
  const checkWidth=async()=>{
    expect(await victory.locator('.od-screen').evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await expect(victory.getByRole('heading',{name:'A home on Mars'})).toBeVisible()
  expect((await painting).ok()).toBe(true)
  await expect(victory.locator('.od-hero')).toHaveCSS('background-image',/\/panoramas\/mars\.webp/)
  await checkWidth()
  await action('Replay flight')
  for(const name of ['Leaving Earth','Orbital assembly','Touchdown on Mars']) {
    await expect(victory.getByRole('status')).toContainText(name)
    await action('Next scene')
  }
  await action('Campaign statistics')
  await expect(victory).toContainText('Final standings')
  await checkWidth()
  await action('Outcome')
  await action('Territory replay')
  await expect(victory).toContainText('River & Home')
  await action('Next')
  await expect(victory).toContainText('Suomi wins.')
  await checkWidth()
  await action('Outcome')
  await action('Hall of Fame')
  const hall=page.getByRole('dialog',{name:'Hall of Fame',exact:true})
  await hall.getByRole('button',{name:/Winner · Egypt/}).click()
  const archive=page.getByRole('dialog',{name:'The campaign ends',exact:true})
  await expect(archive.getByRole('heading',{name:'A world united'})).toBeVisible()
  await archive.getByRole('button',{name:'Hall of Fame'}).click()
  await hall.getByRole('button',{name:'Close',exact:true}).click()
  await action('Inspect Earth')
  await expect(page).toHaveURL(/#F0000001$/)
  await expect(page.locator('#earth')).toBeVisible()
})
