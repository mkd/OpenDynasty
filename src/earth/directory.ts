// SPDX-License-Identifier: AGPL-3.0-only
// Everything in the directory comes from one signed-in player's projection.
import { civs,production } from './content.ts'
import { currentBuild,buildError } from './rules.ts'
import { capacity,forecast,growthTime } from './forecast.ts'
import { readyForOrders } from './duty.ts'
import { roster,usesCitizen,type Skill } from './roster.ts'
import { status } from './status.ts'
import { tilePosition,withWorld } from './geography.ts'
import { currentRatings } from './ratings.ts'
import { alternatives } from './upgrades.ts'
import { mandates } from './plans.ts'
import { newsText,term,tr } from './i18n.ts'
import { turnDate } from './calendar.ts'
import type { Memory } from './history.ts'
import type { View } from './types.ts'

export const fields=['name','population','growth','production','priority','completion','problem'] as const
export type Sort=typeof fields[number]
export function search(haystack:string,value:string){
  const fold=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  const text=fold(haystack)
  return fold(value).trim().split(/\s+/).every(word=>text.includes(word))
}
export type CityFilter='all'|'concern'|'due'
export function settlements(v:View,by:Sort,desc:boolean,q:string,focus:CityFilter='all') {
  const mine=v.cities.filter(c=>c.owner===v.me)
  return withWorld(v.mapSeed,()=>mine.map(c=>{
    const k=currentBuild(c,v.self), y=v.yields[c.id]
    const work=production[k]?.name??tr('Research','Investigación')
    const priority=c.mandate?mandates[c.mandate]:tr('Learning','Aprendizaje')
    const problem=term(buildError(c,k,v.self,mine))||
      (usesCitizen(k)&&c.population<2?tr('Needs a citizen','Falta un ciudadano'):
      !y.production?tr('No production','Sin producción'):'')
    return {id:c.id,tile:c.tile,name:c.name,population:c.population,work:term(work),production:y.production,
      growth:c.population>=capacity(v)||!y.food?Infinity:growthTime(c,y),earned:c.production,cost:production[k]?.cost,
      priority:term(priority),completion:y.production&&production[k]?forecast(v,c)[k]??Infinity:Infinity,
      problem,queue:c.queue?.length??0}
  }),v.players.length)
    .filter(c=>focus==='all'||(focus==='concern'?!!c.problem:!c.problem&&c.completion<=1))
    .filter(c=>search([c.name,c.work,c.priority,c.problem,tilePosition(c.tile)].join(' '),q))
    .sort((a,b)=>{
      const x=a[by],y=b[by]
      const order=typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y))
      return (desc?-order:order)||a.id-b.id
    })
}
const roles:Record<Skill,[string,string]>={
  found:['Settlement','Fundación'],improve:['Public works','Obras'],scout:['Exploration','Exploración'],
  trade:['Trade','Comercio'],migrate:['Migration','Migración'],study:['Field research','Investigación de campo'],
  envoy:['Diplomacy','Diplomacia'],restore:['Repair','Reparación'],guard:['Guard','Guardia'],
  siege:['Siege','Asedio'],strike:['Strike','Ataque'],patrol:['Escort','Escolta'],
  rally:['Support','Apoyo'],terrain:['Defense','Defensa'],mobile:['Mobile','Móvil'],
  battle:['Combat','Combate'],survey:['Observation','Observación']
}
export type Filter='all'|'ready'|'travel'|'sentry'|'upgrade'|'wounded'|'foreign'
const pending=(v:View)=>!v.self.ready&&!v.self.eliminated&&v.winner===null
export function forces(v:View,q:string,filter:Filter) {
  const visible=new Set(v.visible)
  return v.units.filter(u=>{
    if(u.owner!==v.me)return visible.has(u.tile)&&(filter==='all'||filter==='foreign')
    if(filter==='foreign')return false
    if(filter==='ready')return readyForOrders(u)&&pending(v)
    if(filter==='travel')return u.target!==null||u.seeking
    if(filter==='sentry')return u.stance==='sentry'
    if(filter==='upgrade')return alternatives(v,u).some(a=>!a.problem)
    if(filter==='wounded')return u.hp<100
    return true
  }).map(u=>{
    const own=u.owner===v.me, meta=roster[u.kind]
    const destination=own&&u.target!==null?tilePosition(u.target):''
    const order=own?term(status(u).label):tr('In sight','A la vista')
    return {id:u.id,tile:u.tile,own,name:term(meta.name),kind:u.kind,order,ratings:currentRatings(v,u),
      role:tr(...roles[meta.skill]),owner:term(civs[v.players[u.owner].civ].name),hp:u.hp,destination,
      awaiting:own&&pending(v)&&readyForOrders(u),glyph:own?status(u).glyph:''}
  }).filter(r=>search([r.name,r.role,r.order,r.owner,tilePosition(r.tile),r.destination].join(' '),q))
}
export function places(v:View,q:string) {
  const visible=new Set(v.visible)
  return [...v.cities.filter(c=>c.owner===v.me||visible.has(c.tile)).map(c=>({
    tile:c.tile,name:c.name,owner:term(civs[v.players[c.owner].civ].name)
  })),...(v.frontier?[{tile:v.frontier.harbor,name:tr('Harbor','Puerto'),owner:term('Living Frontiers')},
    {tile:v.frontier.inland,name:tr('Inland','Interior'),owner:term('Living Frontiers')},
    {tile:v.frontier.crossing,name:tr('River Fair','Feria del Río'),owner:term('Living Frontiers')}]:[])]
    .filter(r=>search(r.name+' '+r.owner+' '+tilePosition(r.tile),q))
}

// Summary counts cover the entire empire, independent of the current search.
// Only private cities and units are used, even when foreign units are visible.
export function empireTotals(v:View) {
  const cities=settlements(v,'name',false,'')
  const units=v.units.filter(u=>u.owner===v.me)
  return {
    population:cities.reduce((sum,c)=>sum+c.population,0),
    due:cities.filter(c=>!c.problem&&c.completion<=1).length,
    concern:cities.filter(c=>c.problem).length,
    ready:pending(v)?units.filter(readyForOrders).length:0,
    wounded:units.filter(u=>u.hp<100).length,
  }
}

export type Chapter='all'|'cities'|'relations'|'council'|'conflict'
export function chronicle(v:View,q:string,chapter:Chapter):Memory[] {
  return (v.self.history??v.self.news).filter(e=>{
    if(chapter==='cities'&&!['found','build','capture','loss'].includes(e.kind??''))return false
    if(chapter==='relations'&&!['contact','trade','diplomacy'].includes(e.kind??''))return false
    if(chapter==='council'&&e.kind!=='discovery'&&
      !['government','religion','victory','finalRace','age','era','tradition','patron','program'].includes(e.key??''))return false
    if(chapter==='conflict'&&!['battle','defend','capture','loss'].includes(e.kind??''))return false
    return search(newsText(e)+' '+turnDate(e.turn),q)
  })
}
