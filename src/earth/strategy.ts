// SPDX-License-Identifier: AGPL-3.0-only
// One private objective per seat. No pointers to a rival unit, its destination
// or a live foreign city. Reconsider public agreements before every move.
import { distance, neighbors } from './geography.ts'
import { roster } from './roster.ts'
import { atWar, availableMoves, passable } from './rules.ts'
import type { Unit, View } from './types.ts'

export type Objective={
  kind:'intercept'|'crossing'|'withdraw'|'settle'|'mars'|'defend'
  tile:number, until:number, owner?:number
}

export function objective(v:View,limit:number):Objective|undefined {
  const {me,self,turn,frontier,trade}=v
  const homes=v.cities.filter(c=>c.owner===me)
  const capital=homes[0],old=self.objective
  let best:Objective|undefined, score=-Infinity
  function prefer(priority:number,kind:Objective['kind'],tile:number,owner?:number,until=turn+1) {
    if(priority<=score) return
    score=priority
    best={kind,tile,until,...(owner===undefined?{}:{owner})}
  }
  if(capital) {
    prefer(10,'defend',capital.tile)
    const race=self.era>=4||self.projects.length>0||v.players.some((p,i)=>i!==me&&!p.eliminated&&p.progress>=65)
    const launch=homes.reduce((a,b)=>v.yields[b.id].production>v.yields[a.id].production?b:a)
    if(race) prefer(50,'mars',launch.tile)
    const settler=v.units.find(x=>x.owner===me&&roster[x.kind].skill==='found')
    if(settler&&homes.length<limit) prefer(40,'settle',settler.target??settler.tile)
    if(frontier) {
      const other=1-me
      const signed=v.relations[other]==='allied'||(trade?.promiseUntil??0)>turn||trade?.route?.status==='open'
      const contested=trade?.warning!==undefined||trade?.route?.status==='blocked'||(trade?.brokenUntil??0)>turn||
        v.units.some(x=>x.owner===other&&x.tile===frontier.crossing&&roster[x.kind].combat)
      if(!signed&&contested&&v.difficulty!=='easy') prefer(80,'crossing',frontier.crossing,other)
      if(signed&&(old?.kind==='crossing'||old?.kind==='intercept'||old?.kind==='withdraw')&&
        v.units.some(x=>x.owner===me&&roster[x.kind].combat&&distance(x.tile,frontier.crossing)<=2))
        prefer(85,'withdraw',capital.tile)
    }
  }
  for(const x of [...v.units,...v.cities]) {
    if(x.owner===me||!atWar(v.relations[x.owner])) continue
    const gap=Math.min(...homes.map(c=>distance(c.tile,x.tile)))
    prefer(gap<=3?100-gap:75-Math.min(15,gap),'intercept',x.tile,x.owner,turn+3)
  }
  // An empty tile in sight disproves the observation. Darkness never renews it.
  if(old?.kind==='intercept'&&old.owner!==undefined&&turn<old.until&&
    !v.players[old.owner].eliminated&&atWar(v.relations[old.owner])&&!v.visible.includes(old.tile))
    prefer(55,'intercept',old.tile,old.owner,old.until)
  return best
}

// Search a limited number of steps over public geography. Unseen occupants
// never affect a route. Replan from the current view before the next step.
export function approach(v:View,u:Pick<Unit,'kind'|'tile'>,to:number,within=0,attack=false) {
  const steps=new Map([[u.tile,{first:u.tile,n:0}]])
  const blocked=new Set([...v.units,...v.cities].filter(x=>x.owner!==v.me).map(x=>x.tile))
  if(attack) blocked.delete(to)
  if(v.frontier&&v.self.objective?.kind==='withdraw') blocked.add(v.frontier.crossing)
  for(const [tile,path] of steps) {
    if(distance(tile,to)<=within) return path
    if(path.n>=14) continue
    for(const t of neighbors(tile)) {
      if(steps.has(t)||blocked.has(t)||!passable(t,v.self,u.kind)) continue
      steps.set(t,{first:path.n?path.first:t,n:path.n+1})
    }
  }
}

export function guardStep(v:View,u:Unit) {
  const goal=v.self.objective
  if(!goal||u.tile===goal.tile) return
  const hostile=goal.owner!==undefined&&atWar(v.relations[goal.owner])
  const route=approach(v,u,goal.tile,goal.kind==='crossing'&&!hostile?1:0,hostile)
  const choices=availableMoves(u,v.self,v.units,v.cities,v.relations,v.improvements)
  if(route) return choices.includes(route.first)?route.first:undefined
  // A far-off expedition can exceed the local search. Only make progress.
  return choices.filter(t=>distance(t,goal.tile)<distance(u.tile,goal.tile))
    .sort((a,b)=>distance(a,goal.tile)-distance(b,goal.tile))[0]
}
