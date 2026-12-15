// SPDX-License-Identifier: AGPL-3.0-only
import { newsText, term, tr } from './i18n.ts'
import { portrait } from './atlas.ts'
import { tilePosition } from './grid.ts'
import { readyForOrders } from './duty.ts'
import { icon } from './icons.ts'
import { escapeHtml } from './names.ts'
import { currentRatings, ratingBadge, readRatings } from './ratings.ts'
import { roster } from './roster.ts'
import { alternatives } from './upgrades.ts'
import { movement } from './rules.ts'
import { status } from './status.ts'
import type { News, Unit, View } from './types.ts'

const groups=['New recruits','Blocked routes','Decisions','Arrivals'] as const
type Entry={unit:Unit,group:typeof groups[number],reason?:string}

// Use unit state to decide who needs orders. A recent private event can
// explain *why* but never brings a departed or busy unit into the queue.
function entries(v:View):Entry[] {
  if(v.winner!==null || v.self.eliminated || v.self.ready) return []
  const recent=new Map<number,News>()
  for(const note of v.self.news) {
    // Movement during the harvest is stamped with the turn just resolved.
    if(note.audience!==v.me || !note.unit || note.turn<v.turn-1 || note.turn>v.turn) continue
    if(note.kind==='arrival' || note.kind==='blocked') recent.set(note.unit,note)
  }
  const list:Entry[]=[]
  for(const unit of v.units) {
    if(unit.owner!==v.me || !readyForOrders(unit)) continue
    const event=recent.get(unit.id)
    if(unit.trained===v.turn) list.push({unit,group:'New recruits'})
    else if(event?.tile===unit.tile && event.kind==='blocked')
      list.push({unit,group:'Blocked routes',reason:newsText(event)})
    else if(event?.tile===unit.tile && event.kind==='arrival') list.push({unit,group:'Arrivals'})
    else list.push({unit,group:'Decisions'})
  }
  return list.sort((a,b)=>groups.indexOf(a.group)-groups.indexOf(b.group))
}

export function awaiting(v:View) {
  return entries(v).map(row=>row.unit)
}

export function unitRow(v:View,u:Unit,selected=false,detail='') {
  if(u.owner!==v.me) return ''
  const active=readyForOrders(u) && !v.self.ready && !v.self.eliminated && v.winner===null
  const fresh=u.trained===v.turn && active
  const name=term(roster[u.kind].name), duty=status(u), max=movement(u.kind,v.self)
  const stats=currentRatings(v,u)
  const task=term(active?'Awaiting orders':duty.label)
  const option=v.modern&&v.cities.some(c=>c.owner===v.me&&c.tile===u.tile)?alternatives(v,u)[0]:undefined
  const available=option&&!option.problem?tr('Upgrade from ','Mejora desde ')+option.price+tr(' gold',' de oro'):''
  const location=escapeHtml([detail,available].filter(Boolean).join(' · '))
  const label=[(active?tr('Give orders to ','Dar órdenes a '):tr('Review ','Revisar '))+name,task,u.moves+tr(' of ',' de ')+max+tr(' moves',' movimientos'),
    fresh?tr('New unit','Unidad nueva'):'',location,tr('Health ','Salud ')+u.hp,readRatings(stats)].filter(Boolean).join(' · ')
  return `<button type="button" class="unit-row" data-pick-unit="${u.id}" aria-label="${label}" aria-pressed="${selected}">
    <span class="unit-medallion">${portrait(u.kind)}</span>
    <span class="unit-info"><b>${name}${fresh?'<em>'+tr('New','Nueva')+'</em>':''}</b> ${ratingBadge(stats)}
      <span class="unit-duty ${active?'available':''}">${duty.glyph} ${task}</span>
      ${location?'<small><bdi>'+location+'</bdi></small>':''}</span>
    <span class="unit-moves">${u.moves} / ${max}<small>${tr('Moves','Mov.')}</small>${u.hp<100?'<small class="injured">'+u.hp+tr(' HP',' PS')+'</small>':''}</span>
    ${icon('next')}</button>`
}

function position(v:View,u:Unit) {
  return v.cities.find(c=>c.tile===u.tile)?.name??tilePosition(u.tile)
}

export function orderList(v:View,selected:number|null) {
  const list=entries(v)
  const rows=groups.map(group=>{
    const members=list.filter(row=>row.group===group)
    if(!members.length) return ''
    return `<section class="queue-group" data-queue="${groups.indexOf(group)}" aria-label="${term(group)}">
      <h3>${term(group)} <span>${members.length}</span></h3>
      <div class="unit-rows">${members.map(({unit,reason})=>
        unitRow(v,unit,selected===unit.id,position(v,unit)+(reason?' · '+reason:''))).join('')}</div>
    </section>`
  }).join('')
  const count=list.length
  return `<div class="order-summary"><b>${count===1?tr('1 unit ready','1 unidad lista'):count+tr(' units ready',' unidades listas')}</b> <small>${term('Turn')} ${v.turn}</small></div>
    ${count?rows:'<p>'+tr('All units have orders or have used their moves.','Todas las unidades tienen órdenes o han agotado sus movimientos.')+'</p>'}
    <small>${tr('Choose a unit to locate it on the map. You can end the turn with orders still waiting.','Selecciona una unidad para ubicarla en el mapa. Puedes terminar el turno aunque queden órdenes pendientes.')}</small>`
}

export function stackList(v:View,tile:number,selected:number|null) {
  const group=v.units.filter(u=>u.tile===tile && u.owner===v.me)
  const city=v.cities.find(c=>c.tile===tile && c.owner===v.me)
  const title=city?escapeHtml(city.name):tilePosition(tile)
  return `<div class="order-summary"><bdi>${title}</bdi> <small>${group.filter(readyForOrders).length} ${tr('awaiting orders','sin órdenes')}</small></div>
    <div class="unit-rows">${group.map((u,i)=>unitRow(v,u,selected===u.id,tr('Unit ','Unidad ')+(i+1)+tr(' of ',' de ')+group.length)).join('')}</div>
    ${city?`<button data-city="${city.id}">${icon('city')} ${tr('Open city','Abrir ciudad')}</button>`:''}`
}

// A marker lasts until the first order or the following turn. Multiple
// completions share one alert, even when research pushes them out of the log.
export function report(v:View,queue:Unit[],dismissed='') {
  const recruits=queue.filter(u=>u.trained===v.turn)
  const blocked=recruits.length?[]:entries(v).filter(row=>row.group==='Blocked routes').map(row=>row.unit)
  const units=recruits.length?recruits:blocked
  const key=v.turn+'-'+(recruits.length?'new':'blocked')+'-'+units.map(u=>u.id).join('-')
  if(!units.length || dismissed===key) {
    const story=v.self.news.at(-1)
    if(dismissed===key) return `<button data-do="log">${icon('log')}<span>${tr('Chronicle','Crónica')}</span></button>`
    return story?`<button data-do="log">${icon('log')}<span>${escapeHtml(newsText(story))}</span></button>`:''
  }
  const first=units[0], single=units.length===1
  const action=single?'data-pick-unit="'+first.id+'"':'data-do="orders"'
  const name=term(roster[first.kind].name)
  const text=blocked.length?(single?name+tr(' needs a new route',' necesita una nueva ruta'):blocked.length+tr(' blocked routes',' rutas bloqueadas')):
    single?name+tr(' ready in ',' disponible en ')+escapeHtml(position(v,first)):recruits.length+tr(' new units awaiting orders',' unidades nuevas sin órdenes')
  return `<div class="recruit-alert" data-alert="${key}"><button ${action}>${portrait(first.kind)}<span>${text}</span>${icon('next')}</button>
    <button data-do="log" title="${tr('Chronicle','Crónica')}" aria-label="${tr('Chronicle','Crónica')}">${icon('log')}</button>
    <button data-do="dismiss-orders" title="${tr('Dismiss alert','Cerrar aviso')}" aria-label="${tr('Dismiss alert','Cerrar aviso')}">×</button></div>`
}
