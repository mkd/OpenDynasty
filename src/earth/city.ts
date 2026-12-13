// SPDX-License-Identifier: AGPL-3.0-only
import './city.css'
import { civs, production, year, YEARS_PER_TURN, type Style } from './content.ts'
import { icon } from './icons.ts'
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
// Estimate the alternatives in one pass. Population growth can change the number
// of worked mines and farms. External changes like future discoveries are unknown.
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

// Merchant Quay studies cover stone, tile and timber. These two original skyline
// studies sit over the same valley light, keeping the founder's style on conquest.
// Artwork CC BY-SA 4.0.
function skyline(style:Style) {
  if(style!=='step' && style!=='adobe') return ''
  const row = (n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('')
  const stairs = row(7,i=>{
    const w=65-i*7
    return `<g transform="translate(0 ${-i*11})">
      <path d="M-${w} 0l6 -11h${w*2-12}l6 11" fill="#c98e4c"/>
      <path d="M${w} 0l-6 -11 29 -6 8 10Z" fill="#774535"/>
      <path d="M-${w-4} -10H${w-4}l28 -6" stroke="#f8d08c" stroke-width="2" fill="none"/>
      <path d="M-${w} -7H${w}" stroke="#995632" stroke-width="3"/>
    </g>`
  })
  const temple = `${stairs}
    <path d="M-19 -77v-21h38v21z" fill="#f3bc75"/><path d="M19 -77v-21l14 -4v22Z" fill="#714331"/>
    <path d="M-23 -93v-7h46v7z" fill="#a64b34"/><path d="M-24 -100h47l13 -4" stroke="#ffdb9c" stroke-width="3"/>
    <path d="M-5 -77v-13h10v13M9 -81v-9h5v9M-14 -81v-9h5v9" fill="#3c2920"/>
    <path d="M-21 0l13 -77H8L21 0" fill="#714331" stroke="#ffda91" stroke-width="4"/>
    ${row(20,i=>`<path d="M-${18-i/2} -${i*3.8}h${36-i}" stroke="#d69452" stroke-width="1.7"/>`)}`
  const pylon = `<path d="M-60 0l6 -63h108l6 63Z" fill="#ebb573"/>
    <path d="M60 0l-6 -63 19 -8 7 63Z" fill="#784337"/>
    <path d="M-55 -56H55L74 -64M-56 -48H56" fill="none" stroke="#9c5535" stroke-width="4"/>
    <path d="M-58 -64H58l18 -8" fill="none" stroke="#ffdf97" stroke-width="4"/>
    <path d="M-10 0v-48h20V0" fill="#512e26" stroke="#edcd93" stroke-width="4"/>
    ${[-46,-27,27,46].map(x=>`<path d="M${x} -40v30" stroke="#af6c40" stroke-width="5"/>`).join('')}
    ${[-23,23].map(x=>`<g transform="translate(${x})"><path d="M-6 0l3 -93 3 -8 3 8L6 0" fill="#ffe1a0"/>
      <path d="M0 -101l3 8L6 0H0" fill="#915235"/></g>`).join('')}`
  return `<svg class="cs-skyline" viewBox="0 0 250 155" aria-hidden="true">
    <g transform="translate(125 132)">${style==='step'?temple:pylon}</g>
    ${row(15,i=>`<g transform="translate(${i*18-6} ${115+(i*19)%28})">
      <path d="M0 0h19v41H0" fill="#c78e54"/><path d="M19 0l10 -4v45H19" fill="#703c30"/>
      <path d="M0 0l10 -4h19L19 0" fill="#ffda94"/><path d="M4 5v6m8 -6v6" stroke="#5d3128" stroke-width="3"/>
    </g>`)}
  </svg>`
}

function cityPortrait(v:View,c:City) {
  const founder=civs[v.players[c.founder].civ]
  const y=v.yields[c.id]
  return `<div class="cs-portrait cs-${founder.style}">
      ${skyline(founder.style)}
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
  const focus=sheet.querySelector<HTMLElement>(':focus')?.dataset.cityUi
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
        ${population(v,c)}
        ${construction(v,c,eta)}
        ${c.buildings.length?`<div class="cs-built"><span class="kicker">Built</span> ${c.buildings.map(display).join(' · ')}</div>`:''}
      </div>
      ${catalogue(v,c,filter,eta)}
    </div>`
  sheet.querySelector('#city-name')!.textContent=c.name
  for(const [name,top] of positions) sheet.querySelector<HTMLElement>('.'+name)!.scrollTop=top
  if(focus) Array.from(sheet.querySelectorAll<HTMLButtonElement>('[data-city-ui]'))
    .find(button=>button.dataset.cityUi===focus)?.focus({preventScroll:true})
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
