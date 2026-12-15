// SPDX-License-Identifier: AGPL-3.0-only
import { completionTurn } from './forecast.ts'
import { displayDate, duration } from './calendar.ts'
import './city.css'
import { governorPanel, planner, queueHeading, selectedPlan, type Planner } from './cityplans.ts'
import { mandates, queueLimit } from './plans.ts'
import { tr, term, count } from './i18n.ts'
import { ageIndex, ageName } from './ages.ts'
import { localLandscape, panoramaUrl } from './panorama.ts'
import { openPanorama, closePanorama, refreshPanorama } from './panorama-ui.ts'
import { infrastructurePanel } from './infrastructure.ts'
import { portrait } from './atlas.ts'
import { civs, idleResearch, production, techs } from './content.ts'
import { restoreInput } from './continuity.ts'
import { capacity, forecast, growthTime } from './forecast.ts'
import { icon } from './icons.ts'
import { CITY_NAME_LIMIT, cityName } from './names.ts'
import { district } from './resourceui.ts'
import { roster, isUnit, unitIcon, usesCitizen } from './roster.ts'
import { buildError, cost, currentBuild, governor, growth, productionPrice, rushCost } from './rules.ts'
import { successor } from './upgrades.ts'
import { researchTarget } from './state.ts'
import { awaiting, unitRow } from './unitlist.ts'
import type { City, Command, Mandate, View } from './types.ts'

const filters = { all:'All', unit:'Units', city:'Buildings', project:'Space' }
type Filter = keyof typeof filters
type Session = Planner & {
  view:View, id:number, filter:Filter, search?:string, branch?:string,
  submit:(command:Command)=>void, pickUnit:(id:number)=>void
}
let session:Session|undefined
let sheet:HTMLDialogElement|undefined

const resources = [
  ['food','grain','Food'], ['production','wood','Production'], ['science','lore','Science'],
  ['gold','coin','Gold'], ['faith','sun','Faith']
] as const
const symbols:Record<string,Parameters<typeof icon>[0]> = {
  settler:'city', worker:'wood', explorer:'compass', warrior:'guard', granary:'grain',
  shrine:'sun', library:'lore', walls:'tower', market:'coin', university:'city',
  factory:'wood', institute:'log', orbit:'port', reactor:'sun', habitat:'home', colony:'route'
}
const display = (key:string)=>term(key==='research'?'Research':production[key].name)
const unlocked = (v:View)=>v.winner===null && !v.self.ready && !v.self.eliminated
const disabled = (blocked:boolean)=>blocked?' disabled':''
const turns = (n:number)=>count(n,'turn','turns','turno','turnos')
const owned = (v:View)=>v.cities.filter(c=>c.owner===v.me)

function cityPortrait(v:View,c:City) {
  const founder=civs[v.players[c.founder].civ]
  const y=v.yields[c.id]
  const scene=panoramaUrl(localLandscape(c),ageIndex(v.self))
  return `<button class="cs-portrait" data-city-ui="panorama" aria-label="${tr('City panorama','Panorámica de la ciudad')}" style="background-image:url('${scene}')">
      <span class="cs-peek">${icon('layers')} ${tr('Panorama','Panorámica')}</span>
      <span class="cs-origin"><span>${term(founder.name)} · ${tr('Founded ','Fundación ')}${displayDate(c.founded)}</span><strong>${ageName(v.self)}</strong></span>
    </button>
    <div class="cs-yields" aria-label="${tr('City income per turn','Ingresos por turno')}">
      ${resources.map(([key,glyph,label])=>`<div title="${term(label)} ${tr('per turn','por turno')}">
        <b>${icon(glyph)}+${y[key]}</b><small>${term(label)}</small></div>`).join('')}
    </div>`
}
function meter(label:string,value:number,target:number) {
  return `<progress value="${Math.min(value,target)}" max="${target}" aria-label="${term(label)}"></progress>
    <small>${value} / ${target} ${term(label)}</small>`
}
function garrison(v:View,c:City,expanded:boolean) {
  const here=v.units.filter(u=>u.owner===v.me && u.tile===c.tile)
  const title=`<b>${icon('guard')} ${tr('Garrison','Guarnición')}</b>`
  if(!here.length) return `<section class="cs-garrison" aria-label="${tr('Garrison','Guarnición')}">
    <div class="cs-post">${title}<small>${tr('No units stationed here','Sin unidades en este lugar')}</small></div></section>`
  // Match the global queue's priority for new recruits, then show all other duties.
  const ready=awaiting(v).filter(u=>u.tile===c.tile)
  const pending=new Set(ready)
  const units=[...ready,...here.filter(u=>!pending.has(u))]
  return `<section class="cs-garrison" aria-label="${tr('Garrison','Guarnición')}">
    <details${expanded?' open':''}>
      <summary class="cs-post">${title}<span class="cs-count">${units.length}</span>
        ${ready.length?`<small>${ready.length}${tr(' awaiting orders',' sin órdenes')}</small>`:''}
      </summary>
      <div class="unit-rows">${units.map(u=>unitRow(v,u)).join('')}</div>
    </details>
  </section>`
}
function population(v:View,c:City) {
  const capped=c.population>=capacity(v)
  const n=growthTime(c,v.yields[c.id])
  const problem=capped?(c.population===12?tr('Discover Genetics to grow beyond 12.','Descubre Genética para superar los 12 habitantes.'):tr('Maximum population reached.','Población máxima alcanzada.'))
    :c.food>=growth(c)?tr('Food stores are full.','Los graneros están llenos.')
    :!v.self.religion?tr('Establish a religion to hold a festival.','Funda una religión para celebrar fiestas.')
    :v.self.faith<40?tr('Save 40 faith to fill the food stores.','Reúne 40 de fe para llenar los graneros.'):''
  return `<div class="cs-panel cs-population">
    <div class="cs-line"><h3>${tr('Population ','Población ')}${c.population}</h3>
      <span class="cs-time">${capped?tr('At capacity','Al máximo'):duration(n,v.turn)}</span></div>
    <small>${capped?problem:`${tr('Grows to','Crece a')} ${c.population+1} ${tr('in','en')} ${displayDate(v.turn+n)}`}</small>
    ${meter('food',c.food,growth(c))}
    <div class="cs-line cs-control">
      <button data-city-ui="festival"${disabled(!!problem||!unlocked(v))}>Festival · 40 ${icon('sun')}<span class="cs-unit"> ${term('faith')}</span></button>
      <span><b>${v.self.faith} ${tr('faith','de fe')}</b><small>${capped?'':problem||tr('Fill the food stores for next turn.','Llena los graneros para el próximo turno.')}</small></span>
    </div>
  </div>`
}
function timeline(v:View,c:City,amount:number,total:number,rate:number,n:number,label:string,science=false) {
  const units=science?'science':'production'
  return `<div class="cs-timeline">
    <div class="cs-line"><span class="cs-time">${n?turns(n):tr('Paused','En pausa')}</span>
      <small>${term(label)}${n?' · '+displayDate(completionTurn(v.turn,n,science?'research':currentBuild(c,v.self))):''}</small></div>
    <progress value="${Math.min(amount,total)}" max="${total}" aria-label="${science?tr('Empire research','Investigación del imperio'):tr('Production progress','Progreso de producción')}"></progress>
    <div class="cs-line"><span>${Math.min(amount,total)} / ${total} ${term(units)}</span>
      <span>${amount>total?'+'+(amount-total)+tr(' stored',' en reserva'):'+'+rate+tr(' per turn',' por turno')}</span></div>
  </div>`
}

function funding(v:View,c:City,key:string,n:number) {
  const price=rushCost(c,key)
  if(price===null) return `<div class="cs-funded">${term('Space project')}<small>${tr('Only city production can finish this project.','Solo la producción de la ciudad puede terminar este proyecto.')}</small></div>`
  const shortfall=price-v.self.gold
  const waiting=usesCitizen(key)&&c.population===1
  const soonest=waiting?growthTime(c,v.yields[c.id]):1
  if(!price) return `<div class="cs-funded">${icon('check')} ${tr('Fully funded','Financiación completa')}
    <small>${waiting?tr('Training needs population 2.','Se requiere una población de 2.'):tr('Ready next turn.','Listo el próximo turno.')}</small></div>`
  const arrival=soonest===1?tr('next turn','el próximo turno'):tr('in ','en ')+turns(soonest)
  return `<div class="cs-funding">
    <button class="gold" data-city-ui="rush" aria-describedby="cs-budget"${disabled(!unlocked(v)||shortfall>0)}>
      ${icon('coin')} ${tr('Fund now · ','Financiar · ')}${price} ${tr('gold','de oro')}
    </button>
    <div id="cs-budget">
      <small>${v.self.gold}${tr(' gold available',' de oro disponible')}${shortfall>0?' · <b>'+tr('Need ','Faltan ')+shortfall+tr(' more gold',' de oro')+'</b>':''}</small>
      <small>${n>soonest?tr('If funded, ready ','Con financiación, listo '):tr('Ready ','Listo ')}${arrival}${waiting?tr(' at size 2',' con 2 habitantes'):''}${n===soonest?tr(' either way',' en cualquier caso'):''}.</small>
    </div>
  </div>`
}

function construction(v:View,c:City,eta:Record<string,number>) {
  const key=currentBuild(c,v.self), item=production[key], y=v.yields[c.id]
  const glyph=isUnit(key)?unitIcon(key):symbols[key]??'lore'
  let progress:string, action:string
  if(item) {
    const outcome=usesCitizen(key)?'Uses 1 citizen':'Due'
    progress=timeline(v,c,c.production,item.cost,y.production,eta[key],outcome)
    action=funding(v,c,key,eta[key])
  } else {
    // Research has no build cost. Show the empire discovery this city contributes to.
    const goal=researchTarget(v.self), rate=v.income.science
    const total=goal?cost(goal):0
    const n=rate?Math.max(1,Math.ceil((total-v.self.science)/rate)):0
    progress=goal?timeline(v,c,v.self.science,total,rate,n,techs[goal].name,true):'<b>'+idleResearch(v.self.techs)+'</b>'
    action=`<div class="cs-conversion"><b>${y.production} ${term('production')} → +${Math.ceil(y.production/2)}${tr(' base science',' de ciencia básica')}</b>
      <small>${tr('Each turn · ','Cada turno · ')}${c.production}${tr(' production in reserve',' de producción en reserva')}</small></div>`
  }
  return `<section class="cs-panel cs-production" aria-label="${tr('Current production','Producción actual')}">
    <div class="cs-job">
      <span class="cs-emblem">${isUnit(key)?portrait(key):icon(glyph)}</span>
      <div><div class="kicker">${term(c.building==='governor'?'Production · Auto':'In production')}</div>
        <h3 aria-live="polite">${display(key)}</h3></div>
      <button data-city-ui="pick" aria-label="${tr('Change production','Cambiar producción')}"${disabled(!unlocked(v))}>${tr('Change','Cambiar')} ${icon('next')}</button>
    </div>
    ${progress}${action}
  </section>`
}

export function catalogue(v:View,c:City,filter:Filter,eta:Record<string,number>,queueing:boolean) {
  const choice=(key:string,label:string,detail:string,symbol:'crown'|'lore')=>
    `<button data-city-ui="choose:${key}" aria-pressed="${c.building===key}"${disabled(!unlocked(v))}>
      ${icon(symbol)}<span>${term(label)}<small>${term(detail)}</small></span></button>`
  let archived=false
  const rows=Object.entries(production).filter(([,item])=>filter==='all'||item.category===filter)
    .map(([key,item])=>({key,item,problem:buildError(c,key,v.self,v.cities)||
      (queueing&&!isUnit(key)&&(currentBuild(c,v.self)===key||c.queue?.includes(key))?tr('Already scheduled','Ya programado'):'')}))
    .map(row=>({...row,next:!row.problem&&isUnit(row.key)?successor(v,c,row.key):undefined}))
    .filter(({key,problem,next})=>{
      if(filter!=='all'||!isUnit(key)||c.building===key||c.queue?.includes(key)) return true
      if(next) archived=true
      return !problem&&!next
    })
    .sort((a,b)=>Number(!!a.problem)-Number(!!b.problem)||a.item.cost-b.item.cost)
    .map(({key,item,problem,next})=> {
      const selected=!queueing&&c.building===key
      const unit=isUnit(key)?roster[key]:undefined
      const branch=unit?(unit.domain==='land'&&!unit.combat?'civil':unit.domain):''
      const time=eta[key]
      return `<button class="cs-order" data-branch="${branch}" data-city-ui="choose:${key}" aria-pressed="${selected}"${disabled(!!problem||!unlocked(v))}>
        ${isUnit(key)?portrait(key):icon(symbols[key]??'city')}
        <span><b>${term(item.name)}</b><small>${term(item.detail)}</small>
          ${next?`<small class="cs-successor">${tr('Newer model','Modelo más reciente')} · ${term(roster[next].name)}</small>`:''}
          ${problem?`<small class="cs-lock">${term(problem)}</small>`:''}</span>
        <span class="cs-cost">${problem==='Complete'?icon('check')+tr(' Built',' Construido'):`${item.cost} ${icon('wood')}<span class="cs-unit"> ${term('production')}</span>`}
          ${!problem&&queueing?'<small>'+tr('Add to queue','Añadir a la cola')+'</small>':!problem?`<small title="${duration(time,v.turn)}">${selected?tr('Selected · ','Selección · '):''}${turns(time)}</small>`:''}</span>
      </button>`
    }).join('')
  return `<div class="cs-catalogue">
    <div class="cs-intro">
      ${queueHeading(v,c,queueing)}
      <small>${queueing?tr('Select a building, unit or project to add after the current order.','Elige un edificio, una unidad o un proyecto para añadir a la cola.'):
        c.purchased?tr('Changing orders refunds ','Si cambias de orden, recuperarás ')+c.purchased*productionPrice+tr(' gold. Earned production carries over.',' de oro. La producción se conserva.'):filter==='all'?tr('Stored production carries over. Open Units to see future recruits.','La producción se conserva. Abre Unidades para ver futuros reclutas.'):tr('Stored production carries over when you switch.','La producción se conserva al cambiar.')}</small>
      ${archived?'<small>'+tr('Earlier models remain available under Units.','Los modelos anteriores siguen disponibles en Unidades.')+'</small>':''}
      <div class="cs-modes"${queueing?' hidden':''}>
        ${choice('governor','Governor','Auto · '+display(governor(c,v.self)),'crown')}
        ${choice('research','Research','Convert ½ to science','lore')}
        ${c.queue?.length?'<small class="cs-clear-note">'+tr('Governor or Research clears the queue.','Gobernador o Investigación vacía la cola.')+'</small>':''}
      </div>
      <div class="cs-filters" role="group" aria-label="${tr('Production categories','Categorías de producción')}">
        ${Object.entries(filters).map(([id,label])=>`<button data-city-ui="filter:${id}" aria-pressed="${filter===id}">${term(label)}</button>`).join('')}
      </div>
    </div>
    ${filter==='unit'?`<div class="cs-search">
      <input type="search" aria-label="${tr('Find a unit','Buscar unidad')}" placeholder="${tr('Find a unit','Buscar unidad')}" maxlength="60">
      <select aria-label="${tr('Unit group','Grupo de unidades')}"><option value="">${tr('All roles','Todas las funciones')}</option>
       <option value="ready">${tr('Available now','Disponibles')}</option><option value="land">${tr('Land','Tierra')}</option>
       <option value="sea">Naval</option><option value="air">${tr('Air','Aire')}</option><option value="civil">${tr('Civilian','Civil')}</option></select></div>`:''}
    <div class="cs-orders">${rows}<small class="cs-empty" hidden>${tr('No matching units. Try another name or group.','Sin resultados. Prueba otro nombre o grupo.')}</small></div>
  </div>`
}

function toggleRename(open:boolean) {
  const form=sheet?.querySelector<HTMLFormElement>('#cs-rename')
  const button=sheet?.querySelector<HTMLButtonElement>('[data-city-ui="rename"]')
  if(!form||!button) return
  button.setAttribute('aria-expanded',String(open))
  form.hidden=!open
  if(!open) return button.focus()
  const field=form.querySelector('input')!
  field.value=sheet!.querySelector('#city-name')!.textContent!
  field.setCustomValidity('')
  field.focus()
  field.select()
}

function rename(event:SubmitEvent) {
  event.preventDefault()
  event.stopPropagation()
  if(!session||!unlocked(session.view)) return
  const field=sheet?.querySelector<HTMLInputElement>('#cs-rename:not([hidden]) input')
  if(!field) return
  const {view,id,submit}=session
  let name:string
  try { name=cityName(field.value,owned(view),id) }
  catch(error) {
    field.setCustomValidity(term((error as Error).message))
    field.reportValidity()
    return
  }
  if(name===sheet!.querySelector('#city-name')!.textContent) return toggleRename(false)
  submit({type:'rename',city:id,name})
}

function filterUnits(restore=false) {
  if(!session||!sheet||session.filter!=='unit') return
  const find=sheet.querySelector<HTMLInputElement>('.cs-search input')!
  const group=sheet.querySelector<HTMLSelectElement>('.cs-search select')!
  if(restore) {
    find.value=session.search??''
    group.value=session.branch??''
  }
  session.search=find.value
  session.branch=group.value
  const query=find.value.trim().toLowerCase()
  let shown=0
  for(const row of sheet.querySelectorAll<HTMLButtonElement>('.cs-order')) {
    const key=row.dataset.cityUi!.split(':')[1]
    const matchGroup=!group.value || group.value===row.dataset.branch || (group.value==='ready' && !row.querySelector('.cs-lock'))
    const words=[production[key].name,key,techs[production[key].requires]?.name??''].flatMap(x=>[x,term(x)]).join(' ')
    row.hidden=!matchGroup || !words.toLowerCase().includes(query)
    if(!row.hidden) shown++
  }
  sheet.querySelector<HTMLElement>('.cs-empty')!.hidden=shown>0
  if(!restore) sheet.querySelector('.cs-orders')!.scrollTop=0
}

function render(reset=false) {
  if(!session||!sheet) return
  const {view:v,filter,id}=session
  const cities=owned(v), index=cities.findIndex(c=>c.id===id), c=cities[index]
  if(!c) return closeCity()
  const eta=forecast(v,c)
  const focus=sheet.querySelector<HTMLElement>(':focus')
  const caret=focus?.tagName==='INPUT'?restoreInput(focus as HTMLInputElement):undefined
  const search=!reset && filter==='unit' && sheet.querySelector('.cs-search')
  // Keep the draft and caret during polling. Close only when the server
  // confirms the new name, the player switches cities or orders close.
  const draft=!reset && sheet.querySelector<HTMLFormElement>('#cs-rename:not([hidden])')
  const editing=draft && unlocked(v) && c.name===sheet.querySelector('#city-name')!.textContent
  const expanded=!reset && sheet.querySelector<HTMLDetailsElement>('.district')?.open
  const plansOpen=!reset && !!sheet.querySelector<HTMLDetailsElement>('.cs-plans')?.open
  if(reset) {session.queueing=false;session.batch=false;session.planName=''}
  if((c.queue?.length??0)>=queueLimit||currentBuild(c,v.self)==='research') session.queueing=false
  const showGarrison=reset || (sheet.querySelector<HTMLDetailsElement>('.cs-garrison details')?.open??true)
  const positions=new Map<string,number>()
  const top=reset?0:sheet.scrollTop
  if(!reset) for(const selector of ['.cs-body','.cs-ledger','.cs-orders','.cs-garrison .unit-rows','.cs-plan-review']) {
    const pane=sheet.querySelector<HTMLElement>(selector)
    if(pane) positions.set(selector,pane.scrollTop)
  }
  sheet.innerHTML=`<div class="cs-title">
      <div class="cs-cycle">
        <button data-city-ui="prev" aria-label="${tr('Previous city','Ciudad anterior')}"${disabled(cities.length<2)}>${icon('next')}</button>
        <span>${index+1} / ${cities.length}</span>
        <button data-city-ui="next" aria-label="${tr('Next city','Ciudad siguiente')}"${disabled(cities.length<2)}>${icon('next')}</button>
      </div>
      <h2 id="city-name" dir="auto"></h2>
      <button data-city-ui="rename" aria-label="${tr('Rename city','Renombrar ciudad')}" aria-controls="cs-rename" aria-expanded="${!!editing}"${disabled(!unlocked(v))}>${tr('Rename','Renombrar')}</button>
      <button data-city-ui="close" aria-label="${tr('Close city','Cerrar ciudad')}" autofocus>×</button>
    </div>
    <form id="cs-rename" hidden>
      <input aria-label="${tr('City name','Nombre de la ciudad')}" dir="auto" maxlength="${CITY_NAME_LIMIT}" autocomplete="off" spellcheck="false" required>
      <button type="submit" class="gold">${tr('Save name','Guardar nombre')}</button>
      <button type="button" data-city-ui="cancel">${tr('Cancel','Cancelar')}</button>
    </form>
    ${!unlocked(v)?`<div class="cs-readonly">${tr('City orders are closed for this turn.','Ya no se admiten órdenes en este turno.')}</div>`:''}
    ${construction(v,c,eta)}
    <div class="cs-body">
      <div class="cs-ledger">
        ${cityPortrait(v,c)}
        ${governorPanel(v,c)}
        ${planner(v,c,session,plansOpen)}
        ${infrastructurePanel(v,c)}
        ${district(v,c,expanded,true)}
        ${garrison(v,c,showGarrison)}
        ${population(v,c)}
        ${c.buildings.length?`<div class="cs-built"><span class="kicker">${tr('Built','Construcciones')}</span> ${c.buildings.map(display).join(' · ')}</div>`:''}
      </div>
      ${catalogue(v,c,filter,eta,!!session.queueing)}
    </div>`
  sheet.querySelector('#city-name')!.textContent=c.name
  // Keep the search caret and group selection through multiplayer updates.
  if(search) sheet.querySelector('.cs-search')!.replaceWith(search)
  filterUnits(true)
  if(draft && editing) sheet.querySelector('#cs-rename')!.replaceWith(draft)
  sheet.scrollTop=top
  for(const [selector,top] of positions) {
    const pane=sheet.querySelector<HTMLElement>(selector)
    if(pane) pane.scrollTop=top
  }
  if(draft && !editing) sheet.querySelector<HTMLButtonElement>('[data-city-ui="rename"]')!.focus({preventScroll:true})
  else if(focus && ((draft && draft.contains(focus)) || (search && search.contains(focus)))) {
    if(caret) caret()
    else focus.focus({preventScroll:true})
  }
  else if(focus?.id==='cs-plan-name') {
    const field=sheet.querySelector<HTMLInputElement>('#cs-plan-name')
    if(field) {
      field.focus({preventScroll:true})
      const prior=focus as HTMLInputElement
      field.setSelectionRange(prior.selectionStart,prior.selectionEnd)
    }
  } else if(focus?.id==='cs-plan') sheet.querySelector<HTMLElement>('#cs-plan')?.focus({preventScroll:true})
  else if(focus?.dataset.cityUi) Array.from(sheet.querySelectorAll<HTMLButtonElement>('[data-city-ui]'))
    .find(button=>button.dataset.cityUi===focus.dataset.cityUi)?.focus({preventScroll:true})
  else if(focus?.dataset.pickUnit) {
    const row=sheet.querySelector<HTMLElement>(`[data-pick-unit="${focus.dataset.pickUnit}"]`)
    const target=row??sheet.querySelector<HTMLElement>('.cs-garrison summary')
    target?.focus({preventScroll:true})
  } else if(focus?.tagName==='SUMMARY') {
    const section=focus.classList.contains('cs-post')?'.cs-garrison':focus.closest('.cs-plans')?'.cs-plans':'.district'
    sheet.querySelector<HTMLElement>(section+' summary')?.focus({preventScroll:true})
  }
}
function interact(event:MouseEvent) {
  if(!session||!sheet || !(event.target instanceof Element)) return
  event.stopPropagation()
  if(event.target===sheet) {
    const rect=sheet.getBoundingClientRect()
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) closeCity()
    return
  }
  const row=event.target.closest<HTMLButtonElement>('[data-pick-unit]')
  if(row) {
    const {view,id,pickUnit}=session
    const city=owned(view).find(c=>c.id===id)
    const unit=view.units.find(u=>u.id===Number(row.dataset.pickUnit))
    if(!city||!unit||unit.owner!==view.me||unit.tile!==city.tile) return
    closeCity()
    return pickUnit(unit.id)
  }
  const button=event.target.closest<HTMLButtonElement>('[data-city-ui]')
  if(!button||button.disabled) return
  const [action,value]=button.dataset.cityUi!.split(':')
  const {view:v,id,submit}=session
  if(action==='close') return closeCity()
  if(action==='panorama') return openPanorama(v,id,target=>{
    const jump=sheet?.querySelector<HTMLElement>(target==='district'?'.district':'.cs-'+target)
    if(!jump) return
    const details=jump instanceof HTMLDetailsElement?jump:jump.querySelector('details')
    if(details) details.open=true
    const focus=jump.querySelector<HTMLElement>('summary,button:enabled,input:enabled')??jump
    if(focus===jump) jump.tabIndex=-1
    jump.scrollIntoView({block:'nearest'})
    focus.focus({preventScroll:true})
  })
  if(action==='prev'||action==='next') {
    const cities=owned(v)
    const index=cities.findIndex(c=>c.id===id)
    session.id=cities[(index+(action==='next'?1:-1)+cities.length)%cities.length].id
    return render(true)
  }
  if(action==='filter'&&Object.hasOwn(filters,value)) {
    session.filter=value as Filter
    render()
    sheet.querySelector('.cs-orders')!.scrollTop=0
    return
  }
  if(action==='scope') {
    session.batch=value==='all'
    return render()
  }
  if(!unlocked(v)) return
  if(v.modern) {
    if(action==='mandate'&&Object.hasOwn(mandates,value))
      return submit({type:'mandate',city:id,choice:value as Mandate})
    if(action==='pin') return submit({type:'pin',city:id,tile:value==='auto'?null:Number(value)})
    if(action==='remove') return submit({type:'dequeue',city:id,index:Number(value)})
    if(action==='queue-mode') {
      session.queueing=!session.queueing
      return render()
    }
    if(action==='choose'&&session.queueing) return submit({type:'queue',city:id,choice:value})
    if(action==='save-plan') {
      const field=sheet.querySelector<HTMLInputElement>('#cs-plan-name')!
      if(!field.value.trim()) {
        field.setCustomValidity(tr('Name the plan first.','Escribe un nombre para el plan.'))
        field.reportValidity()
        return
      }
      return submit({type:'savePlan',city:id,name:field.value})
    }
    if(action==='apply-plan'||action==='forget-plan') {
      const city=owned(v).find(x=>x.id===id)!
      const {selected,ids}=selectedPlan(v,city,session)
      if(action==='forget-plan') {
        session.plan=0
        return submit({type:'forgetPlan',name:selected.name})
      }
      session.queueing=false
      return submit({type:'applyPlan',cities:ids,items:selected.items})
    }
  }
  if(action==='pick') {
    const choices=sheet.querySelector<HTMLElement>('.cs-catalogue')!
    choices.scrollIntoView({block:'start'})
    choices.querySelector<HTMLButtonElement>(session.queueing?'.cs-order:enabled':'.cs-modes button:enabled')?.focus({preventScroll:true})
    return
  }
  if(action==='rename'||action==='cancel') return toggleRename(action==='rename'&&button.getAttribute('aria-expanded')!=='true')
  if(action==='choose' && button.getAttribute('aria-pressed')!=='true') submit({type:'build',city:id,choice:value})
  if(action==='rush'||action==='festival') submit({type:action,city:id})
}

export function openCity(view:View,cityId:number,submit:Session['submit'],pickUnit:Session['pickUnit']):void {
  if(!owned(view).some(c=>c.id===cityId)) return
  if(!sheet) {
    sheet=document.createElement('dialog')
    sheet.className='city-sheet'
    sheet.setAttribute('aria-labelledby','city-name')
    sheet.addEventListener('click',interact)
    sheet.addEventListener('submit',rename)
    sheet.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&e.target instanceof HTMLInputElement&&e.target.id==='cs-plan-name') {
        e.preventDefault()
        sheet?.querySelector<HTMLButtonElement>('[data-city-ui="save-plan"]')?.click()
      }
    })
    sheet.addEventListener('change',e=>{
      if(session&&e.target instanceof HTMLSelectElement&&e.target.id==='cs-plan') {
        session.plan=Number(e.target.value)
        render()
      }
    })
    sheet.addEventListener('input',e=>{
      if(session&&e.target instanceof HTMLInputElement&&e.target.id==='cs-plan-name') session.planName=e.target.value
      if(e.target instanceof Element && e.target.closest('.cs-search')) filterUnits()
      if(e.target instanceof HTMLInputElement) e.target.setCustomValidity('')
    })
    sheet.addEventListener('cancel',e=>{
      if(sheet?.querySelector('#cs-rename:not([hidden])')) {
        e.preventDefault()
        toggleRename(false)
      }
    })
    sheet.addEventListener('close',()=>{ if(!sheet?.open) session=undefined })
    document.body.append(sheet)
  }
  session={view,id:cityId,filter:'all',submit,pickUnit}
  render(true)
  if(!sheet.open) sheet.showModal()
}

export function refreshCity(view:View) {
  if(!session||!sheet?.open) return
  if(session.view.me!==view.me) return closeCity()
  if(session.view===view) return
  const {id}=session
  if(!owned(view).some(c=>c.id===id)) {
    const name=owned(session.view).find(c=>c.id===id)?.name
    closeCity()
    return name
  }
  if((view.self.plans?.length??0)>(session.view.self.plans?.length??0)) {
    session.planName=''
    session.plan=selectedPlan(view,owned(view).find(c=>c.id===id)!,session).choices.length-1
  }
  session.view=view
  render()
  refreshPanorama(view)
}

export function closeCity():void {
  closePanorama()
  sheet?.close()
  session=undefined
}
