// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { forecast } from '../src/earth/forecast.ts'
import { setLanguage } from '../src/earth/i18n.ts'
import { purchasePanel } from '../src/earth/purchase.ts'
import { production } from '../src/earth/content.ts'

function city() {
  const g=applyCommand(createGame(['japan','egypt'],0),0,{type:'found',unit:1})
  return applyCommand(g,0,{type:'build',city:g.cities[0].id,choice:'warrior'})
}
test('Buy shows the current price, delivery and budget, then a receipt instead of a second purchase',t=>{
  t.after(()=>setLanguage('en'))
  const g=city(), v=project(g,0), c=v.cities[0]
  const show=(enabled=true)=>purchasePanel(v,c,'warrior',forecast(v,c).warrior,enabled)
  assert.match(show(),/Buy · 48 gold/)
  assert.match(show(),/aria-describedby="cs-budget"/)
  assert.match(show(),/id="cs-budget"/)
  assert.match(show(),/next turn/)
  assert.doesNotMatch(show(),/disabled|Fund now/)
  assert.match(show(false),/disabled/)
  v.self.gold=10
  assert.match(show(),/disabled/)
  assert.match(show(),/Need 38 more gold/)
  setLanguage('es')
  assert.match(show(),/Comprar · 48 de oro/)
  assert.match(show(),/Faltan 38 de oro/)
  assert.match(show(),/próximo turno/)
  const after=project(applyCommand(g,0,{type:'rush',city:c.id}),0)
  const receipt=()=>purchasePanel(after,after.cities[0],'warrior',1,true)
  assert.match(receipt(),/Pagado/)
  assert.doesNotMatch(receipt(),/<button/)
  setLanguage('en')
  assert.match(receipt(),/Paid/)
  assert.match(receipt(),/Ready next turn/)
})

test('the quote distinguishes stored work, population limits, no time saved and space projects',()=>{
  const v=project(city(),0), c=v.cities[0]
  assert.match(purchasePanel(v,c,'settler',20,true),/Needs population 2/)
  assert.doesNotMatch(purchasePanel(v,c,'colony',7,true),/Buy|<button/)
  c.production=production.warrior.cost-1
  assert.match(purchasePanel(v,c,'warrior',1,true),/Buying saves no turns/)
  c.production++
  assert.match(purchasePanel(v,c,'warrior',1,true),/Production complete/)
  assert.doesNotMatch(purchasePanel(v,c,'warrior',1,true),/Paid|<button/)
})
