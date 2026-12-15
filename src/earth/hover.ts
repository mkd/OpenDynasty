// SPDX-License-Identifier: AGPL-3.0-only
import { buyLabel } from './purchase.ts'
import { term, tr, count } from './i18n.ts'
import { cityIndex, cityTier, portrait } from './atlas.ts'
import { civs, idleResearch, production, techs } from './content.ts'
import { onWatch } from './duty.ts'
import { battleForecast } from './battle.ts'
import { capacity, forecast, growthTime } from './forecast.ts'
import { icon } from './icons.ts'
import { ratingLine } from './ratings.ts'
import { escapeHtml } from './names.ts'
import { roster } from './roster.ts'
import { atWar, canFortify, cost, currentBuild, movement, rushCost } from './rules.ts'
import { researchTarget } from './state.ts'
import { status } from './status.ts'
import type { City, Unit, View } from './types.ts'

export type HoverAction =
  | {type:'select',unit:number} | {type:'route',unit:number} | {type:'city',city:number}
  | {type:'sentry'|'fortify'|'wake',unit:number}

type Point={x:number,y:number}
type Size={width:number,height:number}
type Anchor={tile:number,center:Point,width:number}
type Card=NonNullable<ReturnType<typeof hoverDetails>>
const turns=(n:number)=>count(n,'turn','turns','turno','turnos')

function meter(label:string,value:number,total:number,detail:string) {
  return `<div class="hc-stats"><span>${label}</span><b>${detail}</b></div>
    <progress aria-label="${label}" max="${total}" value="${Math.min(value,total)}"></progress>`
}

function work(v:View,c:City) {
  const key=currentBuild(c,v.self)
  if(key==='research') {
    const goal=researchTarget(v.self)
    if(!goal) return '<div class="hc-stats">'+idleResearch(v.self.techs)+'</div>'
    const total=cost(goal), rate=v.income.science
    const eta=rate?turns(Math.max(1,Math.ceil((total-v.self.science)/rate))):term('On hold')
    return meter(term('Research')+' · '+term(techs[goal].name),v.self.science,total,eta)
  }
  const item=production[key], price=rushCost(c,key)
  const progress=meter(term(item.name),c.production,item.cost,turns(forecast(v,c)[key]))
  const fee=price===null?term('Space project'):buyLabel(c,price)
  return progress+`<div class="hc-stats"><span>${c.production} / ${item.cost} ${term('production')}</span><span>${fee}</span></div>`
}

function pages(city:City|undefined,units:Unit[],active:City|Unit) {
  if(!units.length || !city && units.length===1) return ''
  const i=units.findIndex(u=>u===active), n=units.length
  const tabs=city?`
    <button data-show="${city.id}" aria-pressed="${i===-1}">${tr('City','Ciudad')}</button>
    <button data-show="${active===city?units[0].id:active.id}" aria-pressed="${i>=0}">${n===1?tr('Unit','Unidad'):n+tr(' units',' unidades')}</button>`
    :`<span>${tr('On this hex','En este hexágono')}</span>`
  const cycle=n>1?`<button data-show="${units[i<=0?n-1:i-1].id}" aria-label="${tr('Previous unit on this hex','Unidad anterior de este hexágono')}">‹</button>
    <span>${i<0?'–':i+1} / ${n}</span>
    <button data-show="${units[(i+1)%n].id}" aria-label="${tr('Next unit on this hex','Unidad siguiente de este hexágono')}">›</button>`:''
  return `<div class="hc-pages">${tabs}<div>${cycle}</div></div>`
}

/** Build only from the current player's projection. A foreign unit's redacted
 * orders look like an idle unit, so never interpret them as a real status. */
export function hoverDetails(v:View,tile:number,id:number|null,selected:number|null=null) {
  if(!v.visible.includes(tile)) return
  const city=v.cities.find(c=>c.tile===tile), units=v.units.filter(u=>u.tile===tile)
  const active=units.find(u=>u.id===id)??city??units[0]
  if(!active) return
  const mine=active.owner===v.me, nation=civs[v.players[active.owner].civ]
  const orders=mine&&!v.self.ready&&!v.self.eliminated&&v.winner===null
  const actions:HoverAction[]=[]
  const action=(item:HoverAction,text:string,hint:string)=>
    `<button data-quick="${actions.push(item)-1}" title="${term(hint)}">${term(text)}</button>`
  let title:string, image:string, line:string, detail='', buttons=''
  if('population' in active) {
    const style=civs[v.players[active.founder].civ].style
    title=escapeHtml(active.name)
    image=`<span class="hc-city" style="background-position:${cityIndex(style)*25}% ${cityTier(active)*50}%"></span>`
    line=tr('Population ','Población ')+active.population
    if(mine) {
      const income=v.yields[active.id]
      line+=' · '+(active.population>=capacity(v)?tr('Full','Al máximo'):income.food?tr('Grows in ','Crece en ')+turns(growthTime(active,income)):tr('No growth','Sin crecimiento'))
      detail=work(v,active)
      buttons=action({type:'city',city:active.id},tr('Open city ','Abrir ciudad ')+icon('next'),'View production and growth')
    }
  } else {
    const u=active, unit=u.id
    title=term(roster[u.kind].name)
    image=portrait(u.kind)
    if(mine) {
      const duty=status(u)
      const target=u.target===null?null:v.cities.find(c=>c.tile===u.target)
      line=duty.glyph+ ' '+term(duty.label)+(target?' <bdi>'+escapeHtml(target.name)+'</bdi>':'')
      buttons=action({type:'select',unit},'Select','Show all orders')
      if(orders) {
        if(u.stance || u.asleep || u.auto || u.target!==null)
          buttons+=action({type:'wake',unit},'Wake','Cancel orders and take control')
        else {
          buttons+=action({type:'route',unit},'Go to…','Choose a destination')
          if(!onWatch(u,v.units,v.relations))
            buttons+=action({type:'sentry',unit},'Sentry','Wake when an enemy is within two hexes')
          if(canFortify(u)&&u.moves===movement(u.kind,v.self))
            buttons+=action({type:'fortify',unit},'Fortify','Gain extra defense next turn')
        }
      }
    } else {
      const relation=v.relations[u.owner]
      line=term(atWar(relation)?'At war':relation==='allied'?'Allied':'At peace')
    }
    const moves=mine?u.moves+' / '+movement(u.kind,v.self)+tr(' moves',' movimientos'):''
    detail=ratingLine(v,u)+meter(tr('Health ','Salud ')+u.hp,u.hp,100,moves)
  }
  const forecast=!mine&&battleForecast(v,selected,tile)
  if(forecast) detail+='<small>'+escapeHtml(forecast.text)+'</small>'
  const html=`<div class="hc-header" style="--team:${nation.color}">
    <span class="hc-portrait">${image}</span>
    <div><small>${term(nation.name)}</small><strong dir="auto">${title}</strong><span>${line}</span></div>
    <button data-close aria-label="${tr('Dismiss map details','Cerrar detalles del mapa')}">×</button></div>
    <div class="hc-info ${'kind' in active?'hc-unit':''}">${detail}</div>
    ${buttons?`<div class="hc-actions">${buttons}</div>`:''}
    ${pages(city,units,active)}`
  return {html,actions,id:active.id,city:!!city}
}

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))

/** Prefer a free side of the hex, flipping near the viewport edges. Include
 * the wider city banner when computing the anchor at strategic zoom. */
export function cardPosition(center:Point,size:number,city:boolean,card:Size,board:Size) {
  const gap=10
  const left=center.x-(city?Math.min(size*1.35,Math.max(size*.635,50)):size/2)-gap
  const right=2*center.x-left
  const above=center.y-size/2-gap
  const below=center.y+Math.max(size/2,city?size*.22+38:0)+gap
  const x=center.x-card.width/2, y=center.y-card.height/2
  const choices=[
    {x:right,y,space:board.width-right-card.width,edge:'left'},
    {x:left-card.width,y,space:left-card.width,edge:'right'},
    {x,y:above-card.height,space:above-card.height,edge:'bottom'},
    {x,y:below,space:board.height-below-card.height,edge:'top'}
  ]
  const best=choices.find(c=>c.space>=gap)??choices.sort((a,b)=>b.space-a.space)[0]
  const px=clamp(best.x,gap,board.width-card.width-gap)
  const py=clamp(best.y,gap,board.height-card.height-gap)
  const horizontal=best.edge==='left'||best.edge==='right'
  const tip=horizontal?clamp(center.y-py,16,card.height-16):clamp(center.x-px,16,card.width-16)
  const fits=best.space>=gap && board.width>=card.width+2*gap && board.height>=card.height+2*gap
  return {x:px,y:py,edge:best.edge,tip,fits}
}

export class HoverCard {
  private canvas:HTMLCanvasElement
  private box=document.createElement('section')
  private stop=new AbortController()
  private timeout=0
  private pointed=-1
  private active?:Anchor
  private pending?:Anchor
  private view?:View
  private selected:number|null=null
  private card?:Card
  private bounds?:DOMRect
  private distance=Infinity

  constructor(canvas:HTMLCanvasElement,invoke:(action:HoverAction)=>void) {
    this.canvas=canvas
    const box=this.box, signal=this.stop.signal
    box.className='hex-card'
    box.hidden=true
    document.body.append(box)
    box.addEventListener('pointerenter',()=>this.cancel(),{signal})
    box.addEventListener('pointerleave',()=>this.leave(),{signal})
    // The line from a hex to a button can cross a neighbor. Keep the
    // original card open while the pointer is still moving towards it.
    canvas.addEventListener('pointermove',e=>{
      if(!this.timeout || !this.bounds || e.pointerType!=='mouse') return
      const {top,right,bottom,left}=this.bounds
      const d=Math.hypot(Math.max(0,left-e.clientX,e.clientX-right),Math.max(0,top-e.clientY,e.clientY-bottom))
      if(d<this.distance && d<80) this.schedule(260)
      this.distance=d
    },{signal})
    box.addEventListener('click',e=>{
      e.stopPropagation()
      const b=(e.target as Element).closest('button')
      if(!b || !this.card) return
      if(b.dataset.show) return this.show(+b.dataset.show)
      const cmd=this.card.actions[Number(b.dataset.quick)]
      this.hide()
      if(cmd) invoke(cmd)
    },{signal})
    document.addEventListener('pointerdown',e=>{
      if(!box.contains(e.target as Node)) this.hide()
    },{capture:true,signal})
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape' || document.querySelector('dialog[open]')) return
      const pointed=this.pointed
      if(!box.hidden) {
        e.preventDefault()
        e.stopPropagation()
      }
      this.hide()
      // Dismissing a card should survive small movements on the same hex.
      this.pointed=pointed
    },{capture:true,signal})
    window.addEventListener('blur',()=>this.hide(),{signal})
  }

  point(v:View,tile:number,center:Point,width:number,selected:number|null=null) {
    this.view=v
    this.selected=selected
    if(this.pointed===tile) return
    this.pointed=tile
    this.cancel()
    if(this.active?.tile===tile) return
    if(v.units.some(u=>u.tile===tile) || v.cities.some(c=>c.tile===tile)) {
      this.pending={tile,center,width}
      this.schedule(240)
    } else if(this.active) this.schedule(260)
  }
  update(v:View,selected:number|null=null) {
    this.view=v
    this.selected=selected
    if(this.card) this.show(this.card.id,true)
  }
  private show(id:number|null,refresh=false) {
    if(!this.active || !this.view || document.querySelector('dialog[open]')) return this.hide()
    const {tile,center,width}=this.active, box=this.box
    const next=hoverDetails(this.view,tile,id,this.selected)
    // A multiplayer refresh must not redirect a click to a different unit.
    if(!next || refresh && next.id!==id) return this.hide()
    box.setAttribute('aria-label',tr('Map details','Detalles del mapa'))
    if(next.html!==this.card?.html) box.innerHTML=next.html
    this.card=next
    box.hidden=false
    const board=this.canvas.getBoundingClientRect()
    const dimensions={width:box.offsetWidth,height:box.offsetHeight}
    // On a very small board let the card extend over the side panel
    // rather than placing an action directly under the resting pointer.
    const local=cardPosition(center,width,next.city,dimensions,board)
    const p=local.fits?{...local,x:local.x+board.left,y:local.y+board.top}:
      cardPosition({x:center.x+board.left,y:center.y+board.top},width,next.city,dimensions,
        {width:window.innerWidth,height:window.innerHeight})
    box.style.left=p.x+'px'
    box.style.top=p.y+'px'
    box.dataset.edge=p.edge
    box.style.setProperty('--tip',p.tip+'px')
    this.bounds=box.getBoundingClientRect()
  }
  private schedule(ms:number) {
    clearTimeout(this.timeout)
    this.timeout=window.setTimeout(()=>{
      this.timeout=0
      if(!this.pending) return this.hide()
      this.active=this.pending
      this.pending=undefined
      this.show(this.selected)
    },ms)
  }
  private cancel() {
    clearTimeout(this.timeout)
    this.timeout=0
    this.pending=undefined
    this.distance=Infinity
  }
  leave() {
    this.pointed=-1
    this.cancel()
    // Let the pointer cross the gap or an adjacent sliver of hex before
    // dismissing. Entering the card cancels this timeout.
    if(this.active) this.schedule(260)
  }
  hide() {
    this.pointed=-1
    this.cancel()
    this.active=undefined
    this.card=undefined
    this.bounds=undefined
    this.box.hidden=true
  }
  destroy() {
    this.hide()
    this.stop.abort()
    this.box.remove()
  }
}
