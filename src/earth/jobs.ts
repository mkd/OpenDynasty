// SPDX-License-Identifier: AGPL-3.0-only
import { roadLinks } from './infrastructure.ts'
import { distance, neighbors, radius } from './geography.ts'
import { cityIncome, improveError, moveCost, movement, passable } from './rules.ts'
import type { City, Improvement, Unit, View, Yield } from './types.ts'

type Reach={first:number,cost:number}
type Job=Reach & {tile:number,choice:Improvement,score:number}
const budget=10

// One local search for every proposed job. Buckets count half a move so a
// connected road can beat a geographically closer job across a bay.
function reach(v:View,u:Unit) {
  const blocked=new Set([...v.units,...v.cities].filter(a=>a.owner!==v.me).map(a=>a.tile))
  const visits=new Map<number,Reach>([[u.tile,{first:u.tile,cost:0}]])
  const buckets=Array.from({length:budget*2+1},()=>[] as number[])
  buckets[0].push(u.tile)
  for(const [half,tiles] of buckets.entries()) for(const tile of tiles) {
    const current=visits.get(tile)!
    if(current.cost*2!==half) continue
    for(const to of neighbors(tile)) {
      if(blocked.has(to)||!passable(to,v.self,u.kind)) continue
      const cost=current.cost+moveCost(tile,to,v.improvements)
      if(cost>budget||(visits.get(to)?.cost??Infinity)<=cost) continue
      visits.set(to,{first:tile===u.tile?to:current.first,cost})
      buckets[cost*2].push(to)
    }
  }
  return visits
}
function benefit(city:City,before:Yield,after:Yield,cap:number) {
  const food=city.population<cap?after.food-before.food:0
  const work=after.production-before.production, science=after.science-before.science
  const gold=after.gold-before.gold
  if(city.mandate==='industry') return 4*work+food+science+gold
  if(city.mandate==='growth') return 3*food+work+science+gold
  return 3*science+2*work+food+gold
}

// Every already reserved site counts toward its city's population limit.
// Never replace a player's existing improvement during automation.
export function chooseJob(v:View,u:Unit):Job|undefined {
  const planned={...v.improvements}
  for(const other of v.units) if(other.owner===v.me&&other.id!==u.id&&other.auto&&other.job)
    planned[other.job.tile]??=other.job.choice
  const reachable=reach(v,u), cap=v.self.techs.includes('biology')?20:12
  const allowance=movement(u.kind,v.self)
  let best:Job|undefined
  for(const city of v.cities) {
    if(city.owner!==v.me||distance(u.tile,city.tile)>budget*2+2) continue
    const sites=radius(city.tile,2).filter(t=>v.claims?.[t]===city.id&&!planned[t]&&reachable.has(t))
      .sort((a,b)=>reachable.get(a)!.cost-reachable.get(b)!.cost||a-b)
    if(!sites.length) continue
    const before=cityIncome(city,v.self,planned,v.claims)
    for(const choice of ['farm','mine','road'] as const) {
      // Isolated and connected roads can have different yields. For
      // uniform improvements the cheapest reachable site is sufficient.
      const network=choice==='road'&&v.self.living&&v.self.techs.includes('wheel')
      const links=network?roadLinks(city,planned,v.claims):2
      const linked=links<2
      for(const tile of sites) {
        if(improveError(tile,choice,v.cities,v.me,v.self,planned,v.claims)) continue
        planned[tile]=choice
        let gain=benefit(city,before,cityIncome(city,v.self,planned,v.claims),cap)
        // Keep room for rail freight before every plot becomes a mine.
        // Price an early link at half its future industrial value for
        // a growing city. Count actual service income once Steam arrives.
        if(linked&&city.population>=3&&!v.self.techs.includes('steam')&&roadLinks(city,planned,v.claims)>links)
          gain+=benefit(city,before,{...before,production:before.production+1},cap)
        delete planned[tile]
        const step=reachable.get(tile)!
        const score=gain/(1+step.cost/allowance)
        if(score>0&&(!best||score>best.score)) best={tile,choice,score,...step}
        if(!linked) break
      }
    }
  }
  return best
}
