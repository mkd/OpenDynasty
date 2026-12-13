// SPDX-License-Identifier: AGPL-3.0-only
// Strategic decisions read the same view as a human. Automation uses local sight.
import { kinds, roster, canAutomate, isUnit } from './roster.ts'
import { projects, religions } from './content.ts'
import { distance, neighbors, land, rivers, terrain } from './geography.ts'
import { improve, march, order, stepToward } from './orders.ts'
import { availableMoves, buildError, improveError, radius, siteError } from './rules.ts'
import { exploredTiles, project } from './state.ts'
import { resourceAt, resources } from './resources.ts'
import type { Game, Improvement, Unit, View } from './types.ts'

const streams=new Set(rivers)
// Keep the economic target independent of seat order. Terrain, contacts and
// the cost of reaching a site still determine how quickly each empire grows.
const settlementGoal=5
function betterSite(view:View,u:Unit) {
  let best=-1,score=-Infinity
  const homes=view.cities.filter(c=>c.owner===u.owner)
  const open=radius(u.tile,8)
  const known=exploredTiles(view.self)
  for(const t of open) {
    if(siteError(t,view.cities)) continue
    const d=distance(t,u.tile)
    const gap=Math.min(...homes.map(c=>distance(t,c.tile)))
    // Unknown deposits cannot influence a site choice. Give partial credit
    // for future technologies and cap the value of a crowded district.
    let bonus=0
    const adjacent=neighbors(t)
    for(const i of [t,...adjacent]) {
      const id=known.has(i)&&resourceAt(i)
      if(!id) continue
      const r=resources[id]
      const ready=!r.requires||view.self.techs.includes(r.requires)
      bonus+=(r.food+r.production+.55*r.gold+.45*r.defense)*(ready?1:.45)
    }
    const value=Math.min(bonus,3)+3*Number(streams.has(t))+2*Number(['grass','plains','hills'].includes(terrain[t]))+
      adjacent.filter(land).length*.25-d*.95-Math.max(0,gap-5)
    if(value>score) {score=value;best=t}
  }
  return best
}
function explore(g:Game,u:Unit) {
  const p=g.players[u.owner],seen=exploredTiles(p)
  const choices=availableMoves(u,p,g.units,g.cities,g.relations[u.owner],g.improvements)
    .filter(i=>!g.units.some(o=>o.tile===i&&o.owner!==u.owner))
  let best=-1,score=-1
  for(const t of choices) {
    const value=radius(t,roster[u.kind].sight).filter(i=>!seen.has(i)).length+((t*37+g.turn*73+u.id)%101)/110
    if(value>score){best=t;score=value}
  }
  if(best<0) return
  order(g,u.owner,{type:'move',unit:u.id,tile:best})
  u.auto=true
}
function work(g:Game,u:Unit) {
  const me=u.owner,p=g.players[me]
  const choices:Improvement[]=g.turn%5===0?['road','mine','farm']:g.turn%2?['mine','farm','road']:['farm','mine','road']
  const nearby=g.cities.filter(c=>c.owner===me).flatMap(c=>radius(c.tile,2)).filter(t=>land(t)&&!g.improvements[t])
  nearby.sort((a,b)=>distance(a,u.tile)-distance(b,u.tile))
  for(const tile of nearby) {
    const choice=choices.find(id=>!improveError(tile,id,g.cities,me,p,g.improvements))
    if(!choice) continue
    if(tile===u.tile) return improve(g,u,choice)
    if(distance(tile,u.tile)>8) return
    const step=stepToward(g,u,tile)
    if(step<0) continue
    if(!availableMoves(u,p,g.units,g.cities,g.relations[me],g.improvements).includes(step)) return
    order(g,me,{type:'move',unit:u.id,tile:step})
    u.auto=true
    return
  }
}
export function automatic(g:Game,me:number) {
  for(const u of g.units.filter(x=>x.owner===me)) {
    if(u.target!==null) march(g,u)
    while(u.auto && u.moves>0) {
      const was=u.moves
      if(roster[u.kind].skill==='improve') work(g,u)
      if(roster[u.kind].skill==='scout') explore(g,u)
      if(was===u.moves) break
    }
  }
}

function settle(g:Game,u:Unit) {
  const view=project(g,u.owner)
  if(!view.cities.some(c=>c.owner===u.owner)&&!siteError(u.tile,view.cities)) {
    order(g,u.owner,{type:'found',unit:u.id})
    return
  }
  if(u.target!==null) return
  if(!siteError(u.tile,view.cities)) {
    order(g,u.owner,{type:'found',unit:u.id})
    return
  }
  const tile=betterSite(view,u)
  if(tile>=0&&stepToward(g,u,tile)>=0) order(g,u.owner,{type:'goto',unit:u.id,tile})
}
function guard(g:Game,me:number,u:Unit,view:View) {
  const seen=[...view.units,...view.cities]
  const foes=seen.filter(x=>view.relations[x.owner]==='war'||view.relations[x.owner].startsWith('truce'))
  const home=view.cities.find(c=>c.owner===me)
  const target=foes.sort((a,b)=>distance(a.tile,u.tile)-distance(b.tile,u.tile))[0]??home
  if(!target||target.tile===u.tile) return
  const next=availableMoves(u,view.self,view.units,view.cities,view.relations,view.improvements)
    .sort((a,b)=>distance(a,target.tile)-distance(b,target.tile))[0]
  if(next!==undefined) order(g,me,{type:'move',unit:u.id,tile:next})
}
export function runBot(g:Game,me:number) {
  const p=g.players[me]
  if(p.eliminated||p.ready) return
  for(const u of g.units.filter(u=>u.owner===me)) {
    if(roster[u.kind].skill==='found'&&u.moves) settle(g,u)
    if(canAutomate(u.kind)) u.auto=true
  }
  const v=project(g,me)
  const cities=v.cities.filter(c=>c.owner===me), units=v.units.filter(u=>u.owner===me)
  for(const player of p.contacts) {
    if(v.players[player].eliminated) continue
    const current=v.relations[player]
    const ambition=me%3===0 && cities.length>=3
    if(current.endsWith('offered')) order(g,me,{type:'diplomacy',player,choice:'accept'})
    else if(current==='peace' && ambition && g.turn%23===0 &&
        v.cities.some(city=>city.owner===player && cities.some(h=>distance(h.tile,city.tile)<6))) {
      order(g,me,{type:'diplomacy',player,choice:'war'})
    } else if(current==='peace' && !ambition && (g.turn+me)%17===0)
      order(g,me,{type:'diplomacy',player,choice:'offer'})
  }
  for(const u of units) if(roster[u.kind].combat&&u.moves) guard(g,me,u,project(g,me))
  const goals=['farming','writing','stone','law','academy','republic','wheel','navigation','steam','parliament','flight','robotics','ecology','fusion','mars']
  const goal=goals.find(t=>!p.techs.includes(t))
  if(goal && p.goal!==goal) order(g,me,{type:'research',choice:goal})
  if(p.techs.includes('lore')&&p.faith>=25&&!p.religion)
    order(g,me,{type:'religion',choice:Object.keys(religions)[me%4]})
  const policy=p.techs.includes('parliament')?(p.techs.includes('mars')?'planned':'democracy'):
    p.techs.includes('republic')?'republic':p.techs.includes('law')?'monarchy':'clan'
  if(p.government!==policy&&p.policyTurn<=g.turn) order(g,me,{type:'government',choice:policy})
  let expanding=units.some(u=>roster[u.kind].skill==='found')||cities.some(c=>isUnit(c.building)&&roster[c.building].skill==='found')
  for(const city of cities) {
    if(city.building!=='governor') continue
    let choice=projects.find(id=>!buildError(city,id,p,g.cities))
    if(!choice && !expanding && city.population>=2 && cities.length<settlementGoal) {
      choice='settler'
      expanding=true
    }
    if(!choice && v.relations.some(r=>r==='war'||r.startsWith('truce')) && units.filter(u=>roster[u.kind].combat).length<cities.length &&
        !cities.some(c=>isUnit(c.building)&&roster[c.building].combat)) {
      // Prefer a mobile defender over a cheaper obsolete formation.
      const rating=(k:typeof kinds[number])=>roster[k].power+2*roster[k].moves
      choice=kinds.filter(k=>roster[k].combat&&roster[k].domain==='land'&&!buildError(city,k,p,g.cities))
        .sort((a,b)=>rating(b)-rating(a))[0]
    }
    if(choice) order(g,me,{type:'build',city:city.id,choice})
  }
}
