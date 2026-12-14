// SPDX-License-Identifier: AGPL-3.0-only
import { portrait } from './atlas.ts'
import { tilePosition } from './grid.ts'
import { readyForOrders } from './duty.ts'
import { icon } from './icons.ts'
import { escapeHtml } from './names.ts'
import { roster } from './roster.ts'
import { movement } from './rules.ts'
import { status } from './status.ts'
import type { Unit, View } from './types.ts'

export function awaiting(v:View) {
  if(v.winner!==null || v.self.eliminated || v.self.ready) return []
  return v.units.filter(u=>u.owner===v.me && readyForOrders(u))
    .sort((a,b)=>Number(b.trained===v.turn)-Number(a.trained===v.turn))
}

export function unitRow(v:View,u:Unit,selected=false,detail='') {
  if(u.owner!==v.me) return ''
  const active=readyForOrders(u) && !v.self.ready && !v.self.eliminated && v.winner===null
  const fresh=u.trained===v.turn && active
  const name=roster[u.kind].name, duty=status(u), max=movement(u.kind,v.self)
  const task=active?'Awaiting orders':duty.label
  const location=escapeHtml(detail)
  const label=[(active?'Give orders to ':'Review ')+name,task,u.moves+' of '+max+' moves',
    fresh?'New unit':'',location,'Health '+u.hp].filter(Boolean).join(' · ')
  return `<button type="button" class="unit-row" data-pick-unit="${u.id}" aria-label="${label}" aria-pressed="${selected}">
    <span class="unit-medallion">${portrait(u.kind)}</span>
    <span class="unit-info"><b>${name}${fresh?'<em>New</em>':''}</b>
      <span class="unit-duty ${active?'available':''}">${duty.glyph} ${task}</span>
      ${location?'<small><bdi>'+location+'</bdi></small>':''}</span>
    <span class="unit-moves">${u.moves} / ${max}<small>Moves</small>${u.hp<100?'<small class="injured">'+u.hp+' HP</small>':''}</span>
    ${icon('next')}</button>`
}

function position(v:View,u:Unit) {
  return v.cities.find(c=>c.tile===u.tile)?.name??tilePosition(u.tile)
}

export function orderList(v:View,selected:number|null) {
  const list=awaiting(v)
  const rows=list.map(u=>unitRow(v,u,selected===u.id,position(v,u))).join('')
  const count=list.length
  return `<div class="order-summary"><b>${count} ${count===1?'unit':'units'} ready</b> <small>Turn ${v.turn}</small></div>
    ${count?'<div class="unit-rows">'+rows+'</div>':'<p>All units have orders or have used their moves.</p>'}
    <small>Choose a unit to give orders. Use Wait to skip this turn or Sentry to keep watch.</small>`
}

export function stackList(v:View,tile:number,selected:number|null) {
  const group=v.units.filter(u=>u.tile===tile && u.owner===v.me)
  const city=v.cities.find(c=>c.tile===tile && c.owner===v.me)
  const title=city?escapeHtml(city.name):tilePosition(tile)
  return `<div class="order-summary"><bdi>${title}</bdi> <small>${group.filter(readyForOrders).length} awaiting orders</small></div>
    <div class="unit-rows">${group.map((u,i)=>unitRow(v,u,selected===u.id,'Unit '+(i+1)+' of '+group.length)).join('')}</div>
    ${city?`<button data-city="${city.id}">${icon('city')} Open city</button>`:''}`
}

// A marker lasts until the first order or the following turn. Multiple
// completions share one alert, even when research pushes them out of the log.
export function report(v:View,queue:Unit[]) {
  const recruits=queue.filter(u=>u.trained===v.turn)
  if(!recruits.length) {
    const story=v.self.news.at(-1)
    return story?`<button data-do="log">${icon('log')}<span>${escapeHtml(story.text)}</span></button>`:''
  }
  const first=recruits[0], single=recruits.length===1
  const action=single?'data-pick-unit="'+first.id+'"':'data-do="orders"'
  const text=single?roster[first.kind].name+' ready in '+escapeHtml(position(v,first)):recruits.length+' new units awaiting orders'
  return `<div class="recruit-alert"><button ${action}>${portrait(first.kind)}<span>${text}</span>${icon('next')}</button>
    <button data-do="log" title="Chronicle" aria-label="Chronicle">${icon('log')}</button></div>`
}
