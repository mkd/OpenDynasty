// SPDX-License-Identifier: AGPL-3.0-only
import { completionTurn } from './forecast.ts'
import { displayDate } from './calendar.ts'
import { production } from './content.ts'
import { districtForecast } from './forecast.ts'
import { tr, term } from './i18n.ts'
import { escapeHtml } from './names.ts'
import { mandates, planPreview, plans, queueLimit } from './plans.ts'
import { currentBuild, productionPrice } from './rules.ts'
import type { City, Mandate, View } from './types.ts'

export type Planner={plan?:number,batch?:boolean,queueing?:boolean,planName?:string}
const name=(id:string)=>id==='research'?tr('Research','Investigación'):term(production[id].name)
const disabled=(yes:boolean)=>yes?' disabled':''
const locked=(v:View)=>v.self.ready||v.self.eliminated||v.winner!==null
const work=(items:string[])=>items.map(name).join(' → ')

export function districtDates(v:View,c:City,change:Pick<City,'mandate'|'pin'>) {
  const {income,key,grow,build}=districtForecast(v,c,change)
  const finish=build?name(key)+' · '+displayDate(completionTurn(v.turn,build,key)):tr('Research','Investigación')
  const next=grow?tr('Growth','Crecimiento')+' · '+displayDate(v.turn+grow):tr('At capacity','Población máxima')
  return `+${income.food} ${tr('food','alimentos')} · +${income.production} ${tr('production','producción')}<br>${next} · ${finish}`
}

export function governorPanel(v:View,c:City) {
  if(!v.modern) return ''
  const active=c.mandate??'learning'
  const why={
    growth:tr('Food first. Prefers a granary, then a shrine or market.','Primero los alimentos. Prefiere un granero, luego un santuario o mercado.'),
    learning:tr('Libraries, universities and institutes first. Favors food for a larger research base.','Prioriza bibliotecas, universidades e institutos. Favorece alimentos para crecer.'),
    industry:tr('Works production deposits first. Prefers a factory, market or walls.','Prioriza recursos industriales. Prefiere una fábrica, mercado o murallas.')
  }
  const es={growth:'Crecimiento',learning:'Ciencia',industry:'Industria'}
  return `<section class="cs-governor">
    <div class="cs-line"><b>${tr('Governor priority','Prioridad del gobernador')}</b>
      <small>${c.building==='governor'?tr('Automatic','Automática'):tr('After orders','Tras las órdenes')}</small></div>
    <div class="cs-priorities" role="group" aria-label="${tr('Governor priority','Prioridad del gobernador')}">
    ${(Object.keys(mandates) as Mandate[]).map(id=>`<button data-city-ui="mandate:${id}" aria-pressed="${id===active}"
      ${disabled(locked(v))}>${tr(mandates[id],es[id])}</button>`).join('')}</div>
    <small>${why[active]}</small>
    <small class="cs-preview">${districtDates(v,c,{})}</small>
  </section>`
}

export function queueHeading(v:View,c:City,queueing:boolean) {
  if(!v.modern) return '<h3>Choose production</h3>'
  const items=c.queue??[]
  const continuous=currentBuild(c,v.self)==='research'
  return `<div class="cs-now">
    <div class="cs-line"><h3>${queueing?tr('Queue next','Añadir a la cola'):tr('Choose production','Elegir producción')}</h3>
      <button data-city-ui="queue-mode" aria-pressed="${queueing}"${disabled(locked(v)||(!queueing&&(continuous||items.length>=queueLimit)))}>
        ${queueing?tr('Build now','Construir ahora'):tr('+ Queue','+ Cola')} · ${items.length}/${queueLimit}
      </button></div>
    ${items.length?`<div class="cs-queue">${items.map((id,i)=>`<button data-city-ui="remove:${i}"
       aria-label="${tr('Remove','Quitar')} ${name(id)} ${i+1}"${disabled(locked(v))}>${i+1}. ${name(id)} ×</button>`).join('')}</div>`:''}
    ${continuous?'<small>'+tr('Choose a finite order to start a queue.','Elige un trabajo finito para iniciar la cola.')+'</small>':''}
  </div>`
}
export function selectedPlan(v:View,c:City,s:Planner) {
  const choices=plans(v)
  const index=s.plan!==undefined&&choices[s.plan]?s.plan:0
  const ids=s.batch?v.cities.filter(x=>x.owner===v.me).map(x=>x.id):[c.id]
  return {choices,index,selected:choices[index],ids}
}
export function planner(v:View,c:City,s:Planner,expanded:boolean) {
  if(!v.modern) return ''
  const {choices,index,selected,ids}=selectedPlan(v,c,s)
  const custom=v.self.plans??[]
  const rows=planPreview(v,ids,selected.items)
  const available=rows.filter(row=>row.items.length).length
  const current=currentBuild(c,v.self)
  const readonly=locked(v)
  const planNames=['Nuevo asentamiento','Ciudad universitaria','Centro industrial','Programa orbital']
  return `<details class="cs-plans"${expanded?' open':''}>
    <summary>${tr('Production plans','Planes de producción')}<span>${tr('Preview & apply','Revisar y aplicar')}</span></summary>
    <div class="cs-plan-content">
      <label>${tr('Choose a plan','Elige un plan')}
        <select id="cs-plan">${choices.map((plan,i)=>`<option value="${i}"${index===i?' selected':''}>${escapeHtml(planNames[i]?tr(plan.name,planNames[i]):plan.name)}</option>`).join('')}</select>
      </label>
      <small>${work(selected.items)}</small>
      <div class="cs-scope" role="group" aria-label="${tr('Plan scope','Ciudades del plan')}">
        <button data-city-ui="scope:one" aria-pressed="${!s.batch}">${tr('This city','Esta ciudad')}</button>
        <button data-city-ui="scope:all" aria-pressed="${!!s.batch}">${tr('All cities','Todas las ciudades')}</button>
      </div>
      <div class="cs-plan-review" aria-live="polite"${rows.length>2?' tabindex="0"':''}>${rows.map(({city,items,skips})=>`
        <div><bdi>${escapeHtml(city.name)}</bdi>
        <small>${items.length?work(items):tr('No change','Sin cambios')}</small>
        ${skips.map(skip=>`<small class="reason">${tr('Skip','Omitir')} ${name(skip.item)} · ${escapeHtml(skip.reason)}</small>`).join('')}
        ${items.length&&city.purchased&&city.building!==items[0]?`<small>${tr('Gold refunded','Oro devuelto')} · ${city.purchased*productionPrice}</small>`:''}
        </div>`).join('')}</div>
      <small>${tr('Replaces current work and queue only where an item is available. Earned production carries over.','Solo sustituye el trabajo y la cola si se puede completar algún pedido. Conservas la producción acumulada.')}</small>
      <button class="gold" data-city-ui="apply-plan"${disabled(readonly||!available)}>${tr('Apply plan','Aplicar plan')} · ${available}/${ids.length}</button>
      ${custom.includes(selected)?`<button data-city-ui="forget-plan"${disabled(readonly)}>${tr('Remove saved plan','Eliminar plan guardado')}</button>`:''}
      <b>${tr('Save this production line','Guardar esta secuencia')}</b>
      <small>${current==='research'?tr('Choose a finite order first.','Primero elige un trabajo finito.'):work([current,...c.queue??[]])}</small>
      <div class="cs-plan-save">
        <input id="cs-plan-name" aria-label="${tr('Plan name','Nombre del plan')}" placeholder="${tr('Plan name','Nombre del plan')}" maxlength="30"
          value="${escapeHtml(s.planName??'')}"${disabled(readonly||current==='research'||custom.length>=8)}>
        <button data-city-ui="save-plan"${disabled(readonly||current==='research'||custom.length>=8)}>${tr('Save','Guardar')} · ${custom.length}/8</button>
      </div>
    </div>
  </details>`
}
