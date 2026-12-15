// SPDX-License-Identifier: AGPL-3.0-only
import { production } from './content.ts'
import { distance, withWorld } from './geography.ts'
import { usesCitizen } from './roster.ts'
import { cityIncome, currentBuild, growth } from './rules.ts'
import type { City, Improvement, View, Yield } from './types.ts'

export const capacity=(v:View)=>v.self.techs.includes('biology')?20:12

export function growthTime(c:City,y:Yield) {
  return Math.max(1,Math.ceil((growth(c)-c.food)/y.food))
}

/** City yields at the next harvest if this is the only change. Each owned
 * city sees three rings, so its entire two-ring work area is in the view. */
export function improvementForecast(v:View,tile:number,choice:Improvement) {
  const proposed={...v.improvements,[tile]:choice}
  const cities=v.cities.filter(c=>c.owner===v.me && distance(c.tile,tile)<=2 && (!v.claims||v.claims[tile]===c.id))
  return withWorld(v.mapSeed,()=>cities.map(city=>({
    city, before:v.yields[city.id], after:cityIncome(city,v.self,proposed,v.claims)
  })),v.players.length)
}

// Each server update delivers a fresh View. Reuse its estimates between the
// city sheet, council and animation frames without retaining older campaigns.
const estimates=new WeakMap<View,Map<number,Record<string,number>>>()
const ordered=Object.entries(production).sort(([,a],[,b])=>a.cost-b.cost)

/** Turns to complete each finite order, assuming no new discoveries or orders. */
export function forecast(v:View,c:City):Record<string,number> {
  if(c.owner!==v.me) return {}
  let cities=estimates.get(v)
  if(!cities) estimates.set(v,cities=new Map())
  const cached=cities.get(c.id)
  if(cached) return cached
  // Switching orders refunds bought work. Only earned work carries over.
  const future={...c,production:c.production-(c.purchased??0)}, eta:Record<string,number>={}
  const cap=capacity(v)
  let income=v.yields[c.id], elapsed=0
  // Simulate all alternatives in one pass. Population growth can change
  // which resources and improvements are worked on subsequent turns.
  for(const [key,item] of ordered) {
    while(future.production<item.cost) {
      elapsed++
      future.production+=income.production
      future.food+=income.food
      if(future.population<cap && future.food>=growth(future)) {
        future.food=0
        future.population++
        income=cityIncome(future,v.self,v.improvements,v.claims)
      }
    }
    // Growth resolves before training. A departing citizen must leave one behind.
    const earliest=usesCitizen(key) && c.population===1?growthTime(c,v.yields[c.id]):1
    eta[key]=c.purchased && key===c.building ? earliest : Math.max(earliest,elapsed)
  }
  cities.set(c.id,eta)
  return eta
}

// Preview the order in its own view so cached ETAs for the live city remain intact.
export function districtForecast(v:View,c:City,change:Pick<City,'mandate'|'pin'>) {
  return withWorld(v.mapSeed,()=>{
    const future={...c,...change}
    const income=cityIncome(future,v.self,v.improvements,v.claims)
    const draft={...v,yields:{...v.yields,[c.id]:income}}
    const key=currentBuild(future,v.self)
    return {income,key,grow:c.population<capacity(v)?growthTime(future,income):null,
      build:key==='research'?null:forecast(draft,future)[key]}
  },v.players.length)
}

// The winning harvest ends the match before advancing to the next turn.
// Ordinary orders become available on that next turn.
export function completionTurn(now:number,harvests:number,order:string) {
  return now+harvests-(order==='colony'?1:0)
}
