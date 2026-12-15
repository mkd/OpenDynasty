// SPDX-License-Identifier: AGPL-3.0-only
import { ageIndex, techAge } from './ages.ts'
import { nextTech, techs } from './content.ts'
import { withWorld } from './geography.ts'
import { cityIncome, cost, movement, progress } from './rules.ts'
import type { View, Yield } from './types.ts'

export const ageGroups=Array.from({length:8},(_,age)=>Object.keys(techs).filter(id=>techAge(id)===age))

// Same prerequisite order, saved science and one-discovery-per-harvest limit
// as the engine. Future population, buildings and policies are unknown.
export function studyPlan(view:View,goal:string) {
  const known=[...view.self.techs], rate=view.income.science
  const steps:{id:string,turns:number,total:number}[]=[]
  let bank=view.self.science,total=0
  for(let id=nextTech(goal,known,view.self.program);id;id=nextTech(goal,known,view.self.program)) {
    const remaining=cost(id)-bank
    const turns=remaining<=0?1:rate?Math.ceil(remaining/rate):Infinity
    bank=Number.isFinite(turns)?bank+turns*rate-cost(id):0
    total+=turns
    steps.push({id,turns,total})
    known.push(id)
  }
  return steps
}

// Price the whole path on today's board. Never invent future buildings,
// demographic changes or diplomatic income. Governors re-evaluate unlocked
// projects immediately, which can reduce their science conversion.
export function immediateEffects(view:View,steps:ReturnType<typeof studyPlan>) {
  const {self,me}=view
  const after={...self,techs:[...self.techs,...steps.map(s=>s.id)]}
  const cities=view.cities.filter(c=>c.owner===me)
  const change:Yield={food:0,production:0,science:0,gold:0,faith:0}
  const keys=Object.keys(change) as (keyof Yield)[]
  withWorld(view.mapSeed,()=>{
    for(const c of cities){
      const income=cityIncome(c,after,view.improvements,view.claims)
      for(const key of keys)change[key]+=income[key]-view.yields[c.id][key]
    }
  },view.players.length)
  return {
    change,
    moves:movement('settler',after)-movement('settler',self),
    science:Math.max(0,steps.reduce((n,s)=>n+cost(s.id),0)-self.science),
    progress:progress(after),
    age:ageIndex(after),
  }
}
