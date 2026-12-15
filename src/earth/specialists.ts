// SPDX-License-Identifier: AGPL-3.0-only
import { mission } from './duty.ts'
import { distance, land } from './geography.ts'
import { order } from './orders.ts'
import { isUnit, roster } from './roster.ts'
import { atWar, availableMoves, buildError, currentBuild, movement } from './rules.ts'
import { project } from './state.ts'
import { approach } from './strategy.ts'
import type { City, Game, Unit, View } from './types.ts'

type Role='study'|'envoy'|'trade'|'patrol'
type Goal={tile:number,owner:number}
export type Expeditions=Partial<Record<Role,Goal&{until:number}>>
const recruits={study:'spy',envoy:'emissary',trade:'caravan',patrol:'trireme'} as const
function specialist(role:string):role is Role { return Object.hasOwn(recruits,role) }

function destinations(v:View,role:Role,origin?:number):Goal[] {
  if(role==='patrol') return v.units.filter(x=>x.owner===v.me&&roster[x.kind].domain==='land'&&!land(x.tile))
  if(role==='trade') return v.cities.filter(x=>x.owner===v.me&&x.id!==origin)
  // Foreign visits may follow a signed, public city name or a recent invitation.
  // Stop following a former destination as soon as its vacancy becomes visible.
  const visiting=v.self.expeditions?.[role]
  const known:Goal[]=[...v.cities]
  if(v.trade?.route?.status==='open'||v.trade?.route?.status==='detour') known.push(...v.trade.route.ends)
  if(visiting&&visiting.until>v.turn&&!v.visible.includes(visiting.tile)) known.push(visiting)
  return known.filter(x=>x.owner!==v.me&&!v.players[x.owner].eliminated&&!atWar(v.relations[x.owner]))
}

function route(v:View,role:Role,u:Pick<Unit,'kind'|'tile'|'origin'>) {
  const within=role==='trade'?0:1
  const options=destinations(v,role,u.origin)
    .filter(x=>distance(x.tile,u.tile)<=14+within).sort((a,b)=>distance(a.tile,u.tile)-distance(b.tile,u.tile))
  for(const {tile,owner} of options) {
    const path=approach(v,u,tile,within)
    if(path) return {...path,tile,owner}
  }
}

export function specialistChoice(v:View,city:City) {
  const {me,self,cities}=v
  if(!v.modern||city.owner!==me||city.building!=='governor'||v.relations.some(atWar)) return
  const alternative=currentBuild(city,self)
  // Establish the permanent economy before funding one-off visits.
  if(['library','granary','factory','university','institute'].includes(alternative)) return
  const homes=cities.filter(c=>c.owner===me)
  for(const role of ['patrol','study','envoy','trade'] as const) {
    if(role==='study'&&self.techs.includes('mars')) continue
    if(role==='envoy'&&self.faith>=40) continue
    if(role==='trade'&&(homes.length<2||self.gold>=120*homes.length)) continue
    const kind=recruits[role]
    if(buildError(city,kind,self,homes)||(self.expeditions?.[role]?.until??0)>v.turn||
       v.units.some(x=>x.owner===me&&roster[x.kind].skill===role)||
       homes.some(c=>isUnit(c.building)&&roster[c.building].skill===role)) continue
    const trip=route(v,role,{kind,tile:city.tile,origin:city.id})
    if(!trip) continue
    const cost=roster[kind].cost
    const training=Math.max(1,Math.ceil((cost-city.production)/v.yields[city.id].production))
    const travel=Math.ceil(trip.n/movement(kind,self))
    // A passing escort must arrive quickly. Other benefits can wait a season.
    if(training+travel>(role==='patrol'?6:12)) continue
    return {role,kind,alternative,cost,training,travel,tile:trip.tile,owner:trip.owner}
  }
}

export function trainSpecialist(g:Game,me:number,city:City) {
  const plan=specialistChoice(project(g,me),city)
  if(!plan) return
  order(g,me,{type:'build',city:city.id,choice:plan.kind})
  const schedule=g.players[me].expeditions??={}
  schedule[plan.role]={tile:plan.tile,owner:plan.owner,until:g.turn+plan.training+plan.travel+8}
}

// Only the rules engine moves a unit or pays an award. Recheck sight each step
// to notice a new danger, an arriving vessel or a vanished destination.
export function dispatch(g:Game,u:Unit) {
  const role=roster[u.kind].skill,me=u.owner
  if(!specialist(role)||!g.modern||!u.moves||u.asleep||u.stance||u.target!==null) return false
  while(u.moves>0) {
    const v=project(g,me)
    const trip=route(v,role,u)
    if(!trip) return role!=='patrol'
    if(!trip.n) {
      if(role==='patrol') return true
      const action=mission(u,v.self,v.units,v.cities)
      if(action&&!action.error) order(g,me,{type:'mission',unit:u.id})
      return true
    }
    if(!availableMoves(u,v.self,v.units,v.cities,v.relations,v.improvements).includes(trip.first)) return true
    order(g,me,{type:'move',unit:u.id,tile:trip.first})
  }
  return true
}
