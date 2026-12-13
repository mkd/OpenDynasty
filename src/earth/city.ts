// SPDX-License-Identifier: AGPL-3.0-only
import './city.css'
import { cityIndex, cityTier } from './atlas.ts'
import { civs, production, year, YEARS_PER_TURN } from './content.ts'
import { neighbors, terrain } from './geography.ts'
import { icon } from './icons.ts'
import { district } from './resourceui.ts'
import { buildError, cityIncome, currentBuild, governor, growth } from './rules.ts'
import type { City, Command, View, Yield } from './types.ts'

const filters = { all:'All', unit:'Units', city:'Buildings', project:'Space' }
type Filter = keyof typeof filters
type Session = { view:View, id:number, filter:Filter, submit:(command:Command)=>void }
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
const display = (key:string)=>key==='research'?'Research':production[key].name
const unlocked = (v:View)=>v.winner===null && !v.self.ready && !v.self.eliminated
const disabled = (blocked:boolean)=>blocked?' disabled':''
const turns = (n:number)=>n===1?'1 turn':n+' turns'
const duration = (n:number)=>turns(n)+' · '+(n*YEARS_PER_TURN).toLocaleString('en-US')+' years'
const owned = (v:View)=>v.cities.filter(c=>c.owner===v.me)
const capacity = (v:View)=>v.self.techs.includes('biology')?20:12

function growthTime(c:City,y:Yield) {
  return Math.max(1,Math.ceil((growth(c)-c.food)/y.food))
}
// Estimate the alternatives in one pass. Population growth can change which
// resources and improvements are worked. Future discoveries are unknown.
function forecast(v:View,c:City) {
  const future={...c}, eta:Record<string,number>={}
  const cap=capacity(v)
  let income=v.yields[c.id], elapsed=0
  for(const [key,item] of Object.entries(production).sort(([,a],[,b])=>a.cost-b.cost)) {
    while(future.production<item.cost) {
      elapsed++
      future.production+=income.production
      future.food+=income.food
      if(future.population<cap && future.food>=growth(future)) {
        future.food=0
        future.population++
        income=cityIncome(future,v.self,v.improvements)
      }
    }
    // Growth resolves before training. Settlers leave at least one citizen behind.
    const earliest=key==='settler' && c.population===1?growthTime(c,v.yields[c.id]):1
    eta[key]=Math.max(earliest,elapsed)
  }
  return eta
}

function cityPortrait(v:View,c:City) {
  const founder=civs[v.players[c.founder].civ]
  const y=v.yields[c.id]
  const coastal=neighbors(c.tile).some(tile=>terrain[tile]==='coast')
  return `<div class="cs-portrait cs-${founder.style}${coastal?' cs-coast':''}">
      <div class="cs-skyline" aria-hidden="true" style="background-position:${cityIndex(founder.style)*25}% ${cityTier(c)*50}%"></div>
      <div class="cs-origin"><span>Founded ${year(c.founded)}</span><strong>${founder.name}</strong></div>
    </div>
    <div class="cs-yields" aria-label="City income per turn">
      ${resources.map(([key,glyph,label])=>`<div title="${label} per turn">
        <b>${icon(glyph)}+${y[key]}</b><small>${label}</small></div>`).join('')}
    </div>`
}
function meter(label:string,value:number,target:number) {
  return `<progress value="${Math.min(value,target)}" max="${target}" aria-label="${label}"></progress>
    <small>${value} / ${target} ${label}</small>`
}
function population(v:View,c:City) {
  const capped=c.population>=capacity(v)
  const n=growthTime(c,v.yields[c.id])
  const problem=capped?(c.population===12?'Discover Biology to grow beyond 12.':'Maximum population reached.')
    :c.food>=growth(c)?'Food stores are full.'
    :!v.self.religion?'Establish a religion to hold a festival.'
    :v.self.faith<40?'Save 40 faith to fill the food stores.':''
  return `<div class="cs-panel cs-population">
    <div class="cs-line"><h3>Population ${c.population}</h3>
      <span class="cs-time">${capped?'At capacity':duration(n)}</span></div>
    <small>${capped?problem:`Grows to ${c.population+1} in ${year(v.turn+n)}`}</small>
    ${meter('food',c.food,growth(c))}
    <div class="cs-line cs-control">
      <button data-city-ui="festival"${disabled(!!problem||!unlocked(v))}>Festival · 40 ${icon('sun')}<span class="cs-unit"> faith</span></button>
      <span><b>${v.self.faith} faith</b><small>${capped?'':problem||'Fill the food stores for next turn.'}</small></span>
    </div>
  </div>`
}
function construction(v:View,c:City,eta:Record<string,number>) {
  const key=currentBuild(c,v.self), item=production[key]
  const n=eta[key]
  const price=item?Math.max(0,item.cost-c.production)*3:0
  const rushable=item && item.category!=='project' && price>0
  const warning=key==='settler'&&c.population===1?'Needs size 2. Training uses one citizen.':''
  return `<div class="cs-panel cs-production">
    <div class="cs-line"><span class="kicker">${c.building==='governor'?'Governor’s choice':'In production'}</span>
      <span class="cs-time">${n?duration(n):'Ongoing'}</span></div>
    <h3 aria-live="polite">${display(key)}</h3>
    ${item?`<small>${warning||item.detail}</small>
      ${meter('production',c.production,item.cost)}`:`<small>Half of this city’s production goes to science each turn. ${c.production} production held in reserve.</small>`}
    <div class="cs-line cs-control">
      ${rushable?`<button data-city-ui="rush"${disabled(!unlocked(v)||v.self.gold<price)}>Rush · ${price} ${icon('coin')}<span class="cs-unit"> gold</span></button>`:''}
      <span><b>${v.self.gold} gold</b><small>${!item?'':item.category==='project'?'Space projects cannot be rushed.':
        !price?'Fully funded.':price>v.self.gold?'Need '+(price-v.self.gold)+' more gold to rush.':'Fund the remaining production.'}</small></span>
    </div>
  </div>`
}

function catalogue(v:View,c:City,filter:Filter,eta:Record<string,number>) {
  const choice=(key:string,label:string,detail:string,symbol:'crown'|'lore')=>
    `<button data-city-ui="choose:${key}" aria-pressed="${c.building===key}"${disabled(!unlocked(v))}>
      ${icon(symbol)}<span>${label}<small>${detail}</small></span></button>`
  const rows=Object.entries(production).filter(([,item])=>filter==='all'||item.category===filter)
    .map(([key,item])=> {
      const problem=buildError(c,key,v.self,v.cities)
      const selected=c.building===key
      const time=eta[key]
      return `<button class="cs-order" data-city-ui="choose:${key}" aria-pressed="${selected}"${disabled(!!problem||!unlocked(v))}>
        ${icon(symbols[key]??'city')}
        <span><b>${item.name}</b><small>${item.detail}</small>
          ${problem?`<small class="cs-lock">${problem}</small>`:''}</span>
        <span class="cs-cost">${problem==='Complete'?icon('check')+' Built':`${item.cost} ${icon('wood')}<span class="cs-unit"> production</span>`}
          ${!problem?`<small title="${duration(time)}">${selected?'Selected · ':''}${turns(time)}</small>`:''}</span>
      </button>`
    }).join('')
  return `<div class="cs-catalogue">
    <div class="cs-intro">
      <h3>Choose production</h3>
      <small>Switch freely. Stored production carries over. The governor takes over when an order finishes.</small>
      <div class="cs-modes">
        ${choice('governor','Governor','Auto · '+display(governor(c,v.self)),'crown')}
        ${choice('research','Research','Convert ½ to science','lore')}
      </div>
      <div class="cs-filters" role="group" aria-label="Production categories">
        ${Object.entries(filters).map(([id,label])=>`<button data-city-ui="filter:${id}" aria-pressed="${filter===id}">${label}</button>`).join('')}
      </div>
    </div>
    <div class="cs-orders">${rows}</div>
  </div>`
}

function render(reset=false) {
  if(!session||!sheet) return
  const {view:v,filter,id}=session
  const cities=owned(v), index=cities.findIndex(c=>c.id===id), c=cities[index]
  if(!c) return closeCity()
  const eta=forecast(v,c)
  const focus=sheet.querySelector<HTMLElement>(':focus')
  const expanded=!reset && sheet.querySelector<HTMLDetailsElement>('.district')?.open
  const positions=new Map<string,number>()
  if(!reset) for(const node of sheet.querySelectorAll<HTMLElement>('.cs-body,.cs-ledger,.cs-orders')) {
    positions.set(node.className,node.scrollTop)
  }
  sheet.innerHTML=`<div class="cs-title">
      <div class="cs-cycle">
        <button data-city-ui="prev" aria-label="Previous city"${disabled(cities.length<2)}>${icon('next')}</button>
        <span>${index+1} / ${cities.length}</span>
        <button data-city-ui="next" aria-label="Next city"${disabled(cities.length<2)}>${icon('next')}</button>
      </div>
      <h2 id="city-name"></h2>
      <button data-city-ui="close" aria-label="Close city" autofocus>×</button>
    </div>
    ${!unlocked(v)?'<div class="cs-readonly">City orders are closed for this turn.</div>':''}
    <div class="cs-body">
      <div class="cs-ledger">
        ${cityPortrait(v,c)}
        ${district(v,c,expanded)}
        ${population(v,c)}
        ${construction(v,c,eta)}
        ${c.buildings.length?`<div class="cs-built"><span class="kicker">Built</span> ${c.buildings.map(display).join(' · ')}</div>`:''}
      </div>
      ${catalogue(v,c,filter,eta)}
    </div>`
  sheet.querySelector('#city-name')!.textContent=c.name
  for(const [name,top] of positions) sheet.querySelector<HTMLElement>('.'+name)!.scrollTop=top
  if(focus?.dataset.cityUi) Array.from(sheet.querySelectorAll<HTMLButtonElement>('[data-city-ui]'))
    .find(button=>button.dataset.cityUi===focus.dataset.cityUi)?.focus({preventScroll:true})
  else if(focus?.tagName==='SUMMARY') sheet.querySelector<HTMLElement>('.district summary')?.focus({preventScroll:true})
}
function interact(event:MouseEvent) {
  if(!session||!sheet || !(event.target instanceof Element)) return
  event.stopPropagation()
  if(event.target===sheet) {
    const rect=sheet.getBoundingClientRect()
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) closeCity()
    return
  }
  const button=event.target.closest<HTMLButtonElement>('[data-city-ui]')
  if(!button||button.disabled) return
  const [action,value]=button.dataset.cityUi!.split(':')
  const {view:v,id,submit}=session
  if(action==='close') return closeCity()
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
  if(!unlocked(v)) return
  if(action==='choose' && button.getAttribute('aria-pressed')!=='true') submit({type:'build',city:id,choice:value})
  if(action==='rush'||action==='festival') submit({type:action,city:id})
}

export function openCity(view:View,cityId:number,submit:(command:Command)=>void):void {
  if(!owned(view).some(c=>c.id===cityId)) return
  if(!sheet) {
    sheet=document.createElement('dialog')
    sheet.className='city-sheet'
    sheet.setAttribute('aria-labelledby','city-name')
    sheet.addEventListener('click',interact)
    sheet.addEventListener('close',()=>{ if(!sheet?.open) session=undefined })
    document.body.append(sheet)
  }
  session={view,id:cityId,filter:'all',submit}
  render(true)
  if(!sheet.open) sheet.showModal()
}

export function refreshCity(view:View):void {
  if(!session||!sheet?.open) return
  if(session.view.me!==view.me) return closeCity()
  if(session.view===view) return
  session.view=view
  render()
}

export function closeCity():void {
  sheet?.close()
  session=undefined
}
