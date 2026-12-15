// SPDX-License-Identifier: AGPL-3.0-only
import { report } from './messages.ts'
import { production } from './content.ts'
import { withWorld } from './geography.ts'
import { buildError, currentBuild, productionPrice } from './rules.ts'
import { check, news, project } from './state.ts'
import type { City, Command, Game, Plan, View } from './types.ts'

export const mandates={growth:'Growth',learning:'Learning',industry:'Industry'}
export const queueLimit=3
const presets:Plan[]=[
  {name:'New settlement',items:['granary','library','worker','walls']},
  {name:'University town',items:['library','university','institute']},
  {name:'Industrial center',items:['factory','market','worker']},
  {name:'Orbital program',items:['orbit','reactor','habitat','colony']}
]
export const plans=(v:View)=>[...presets,...v.self.plans??[]]

export function planPreview(v:View,ids:number[],items:string[]) {
  check(v.modern,'Production plans require a new campaign.')
  const owned=new Map(v.cities.filter(c=>c.owner===v.me).map(c=>[c.id,c]))
  check(Array.isArray(ids)&&ids.length&&ids.length<=owned.size&&new Set(ids).size===ids.length,'Choose distinct cities.')
  check(Array.isArray(items)&&items.length&&items.length<=queueLimit+1&&
    items.every(k=>typeof k==='string'&&Object.hasOwn(production,k)),'Choose up to four production items.')
  // Simulate in the same order used to commit. A project can be reserved by
  // only one city, including reservations already in an unselected queue.
  const scheduled=new Map(owned)
  return withWorld(v.mapSeed,()=>ids.map(id=>{
    const city=owned.get(id)
    check(city,'Choose your own cities.')
    const work:string[]=[],skips:{item:string,reason:string}[]=[]
    for(const item of items) {
      const reason=buildError(city,item,v.self,[...scheduled.values()])||
        (work.includes(item)&&production[item].category!=='unit'?'Already scheduled':'')
      if(reason) skips.push({item,reason})
      else work.push(item)
    }
    if(work.length) scheduled.set(id,{...city,building:work[0],queue:work.slice(1)})
    return {city,items:work,skips}
  }),v.players.length)
}

// Only paid production is refundable. Switching an order in a batch follows
// exactly the same treasury rules as switching it directly in a single city.
export function setBuild(g:Game,city:City,key:string) {
  if(city.purchased&&key!==city.building) {
    const refund=city.purchased*productionPrice
    city.production-=city.purchased
    delete city.purchased
    g.players[city.owner].gold+=refund
    news(g,city.owner,report('refund',{city:city.name,amount:refund}),city.tile)
  }
  city.building=key
  if(!g.modern||!city.queue) return
  if(key==='research'||key==='governor') delete city.queue
  else if(production[key].category!=='unit') city.queue=city.queue.filter(k=>k!==key)
}

export function nextOrder(g:Game,city:City) {
  city.building='governor'
  if(!g.modern||!city.queue) return
  while(city.queue.length) {
    const key=city.queue.shift()!
    const reason=buildError(city,key,g.players[city.owner],g.cities)
    if(!reason) {city.building=key;break}
    news(g,city.owner,report('queueSkip',{city:city.name,item:production[key].name,reason}),city.tile,'blocked')
  }
  if(!city.queue.length) delete city.queue
}

type PlanOrder=Extract<Command,{type:'mandate'|'queue'|'dequeue'|'savePlan'|'forgetPlan'|'applyPlan'}>
export function planOrder(g:Game,me:number,c:PlanOrder) {
  check(g.modern,'City plans require a new campaign.')
  const p=g.players[me]
  if(c.type==='applyPlan') {
    const rows=planPreview(project(g,me),c.cities,c.items)
    check(rows.some(r=>r.items.length),'None of these orders are available.')
    for(const {city:quoted,items,skips} of rows) {
      const city=g.cities.find(c=>c.id===quoted.id)!
      if(items.length) {
        setBuild(g,city,items[0])
        if(items.length>1) city.queue=items.slice(1)
        else delete city.queue
      }
      if(skips.length) news(g,me,report('queueBatch',{city:city.name,items:skips.map(s=>production[s.item].name+' ('+s.reason+')').join(', ')}),city.tile)
    }
    return
  }
  if(c.type==='forgetPlan') {
    check(p.plans?.some(plan=>plan.name===c.name),'Choose one of your saved plans.')
    p.plans=p.plans!.filter(plan=>plan.name!==c.name)
    return
  }
  const city=g.cities.find(x=>x.owner===me&&x.id===c.city)
  check(city,'Choose your city.')
  const current=currentBuild(city,p)
  switch(c.type) {
    case 'mandate':
      check(typeof c.choice==='string'&&Object.hasOwn(mandates,c.choice),'Choose a governor priority.')
      city.mandate=c.choice
      return
    case 'queue': {
      check(typeof c.choice==='string'&&Object.hasOwn(production,c.choice),'Choose a finite build.')
      const reason=buildError(city,c.choice,p,g.cities)
      check(!reason,reason)
      if(current==='research') return setBuild(g,city,c.choice)
      check((city.queue?.length??0)<queueLimit,'The queue is full.')
      check(production[c.choice].category==='unit'||(current!==c.choice&&!city.queue?.includes(c.choice)),'Already scheduled.')
      // Hold the current automatic choice fixed while the ordered work runs.
      city.building=current
      city.queue=[...city.queue??[],c.choice]
      return
    }
    case 'dequeue':
      check(Number.isInteger(c.index)&&c.index>=0&&city.queue&&c.index<city.queue.length,'Choose a queued item.')
      city.queue.splice(c.index,1)
      if(!city.queue.length) delete city.queue
      return
    case 'savePlan': {
      check(typeof c.name==='string'&&c.name.length<=30&&/^[\p{L}\p{M}\p{N} .&’'-]+$/u.test(c.name)&&c.name.trim(),'Enter a plan name of up to 30 characters.')
      const name=c.name.trim().normalize('NFC')
      check(current!=='research','Choose a finite build to save.')
      check((p.plans?.length??0)<8,'Remove a saved plan to make room.')
      check(![...presets,...p.plans??[]].some(plan=>plan.name.toLowerCase()===name.toLowerCase()),'Choose another plan name.')
      p.plans=[...p.plans??[],{name,items:[current,...city.queue??[]]}]
    }
  }
}
