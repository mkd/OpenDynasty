// SPDX-License-Identifier: AGPL-3.0-only
import { report } from './messages.ts'
// Strategic decisions read the same view as a human. Automation uses local sight.
import { chooseJob } from './jobs.ts'
import { dispatch, trainSpecialist } from './specialists.ts'
import { guardStep, objective } from './strategy.ts'
import { frontierDiplomacy } from './frontier-diplomacy.ts'
import { kinds, roster, canAutomate, isUnit } from './roster.ts'
import { civs, projects, religions } from './content.ts'
import { distance, neighbors, land, riverTiles as streams, terrain } from './geography.ts'
import { improve, march, order, stepToward } from './orders.ts'
import { availableMoves, buildError, currentBuild, growth, improveError, moveCost, passable, productionPrice, radius, rushCost, siteError } from './rules.ts'
import { exploredTiles, news, project, totals } from './state.ts'
import { resourceAt, resources } from './resources.ts'
import type { City, Game, Improvement, Unit, View } from './types.ts'

// These are decision preferences. Every level uses the same visibility,
// starting treasury, movement, production, research and combat rules.
const priorities={
  easy:{cities:3,settleAt:4,goals:[
    'farming','stone','wheel','writing','sailing','law','engineering','navigation',
    'academy','republic','steam','parliament','flight','robotics','ecology','fusion','mars']},
  normal:{cities:5,settleAt:2,goals:[
    'farming','writing','stone','law','academy','republic','wheel','navigation',
    'steam','parliament','flight','robotics','ecology','fusion','mars']},
  hard:{cities:7,settleAt:2,goals:[
    'farming','stone','writing','geometry','law','academy','printing','republic',
    'parliament','steam','physics','computers','flight','robotics','ecology','fusion','mars']}
}

// A close site on another island can stall development for dozens of turns.
// Compare reachable districts by walking distance using only visible blockers.
function walkingRange(v:View,u:Unit) {
  const blocked=new Set([...v.cities,...v.units].filter(x=>x.owner!==u.owner).map(x=>x.tile))
  const steps=new Map([[u.tile,0]])
  for(const [tile,n] of steps) if(n<8) {
    for(const to of neighbors(tile)) {
      if(!steps.has(to) && !blocked.has(to) && passable(to,v.self,u.kind)) steps.set(to,n+1)
    }
  }
  return steps
}

function betterSite(view:View,u:Unit) {
  let best=-1,score=-Infinity
  const homes=view.cities.filter(c=>c.owner===u.owner)
  const walk=view.difficulty==='hard'?walkingRange(view,u):undefined
  const open=walk?walk.keys():radius(u.tile,8)
  const known=exploredTiles(view.self)
  for(const t of open) {
    if(siteError(t,view.cities)) continue
    const d=walk?.get(t)??distance(t,u.tile)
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
  // After the fair, check public sites still outside our exploration memory.
  // Never look up a rival's position to select the next waypoint.
  if(g.frontier&&u.seeking) {
    for(const to of [g.frontier.inland,g.frontier.harbor]) {
      if(seen.has(to)) continue
      const step=stepToward(g,u,to)
      if(choices.includes(step)) return exploreStep(g,u,step)
    }
  }
  let best=-1,score=-1
  for(const t of choices) {
    const value=radius(t,roster[u.kind].sight).filter(i=>!seen.has(i)).length+((t*37+g.turn*73+u.id)%101)/110
    if(value>score){best=t;score=value}
  }
  if(best<0) return
  exploreStep(g,u,best)
}
function exploreStep(g:Game,u:Unit,tile:number) {
  const seeking=u.seeking
  order(g,u.owner,{type:'move',unit:u.id,tile})
  if(seeking&&g.players[u.owner].contacts.length) return
  if(seeking) u.seeking=true
  u.auto=true
}
function workDistrict(g:Game,u:Unit) {
  const me=u.owner,p=g.players[me]
  if(!p.techs.some(k=>k==='farming'||k==='stone'||k==='wheel')) return
  const job=chooseJob(project(g,me),u)
  delete u.job
  if(!job) {
    u.auto=false
    if(!p.bot) news(g,me,report('workerBlocked'),u.tile,'blocked',u.id)
    return
  }
  if(job.tile===u.tile) return improve(g,u,job.choice)
  if(moveCost(u.tile,job.first,g.improvements)<=u.moves) {
    order(g,me,{type:'move',unit:u.id,tile:job.first})
    u.auto=true
  }
  u.job={tile:job.tile,choice:job.choice}
}
function work(g:Game,u:Unit) {
  if(g.modern) return workDistrict(g,u)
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
  if(view.modern) {
    const tile=guardStep(view,u)
    if(tile!==undefined) order(g,me,{type:'move',unit:u.id,tile})
    return
  }
  const seen=[...view.units,...view.cities]
  const foes=seen.filter(x=>view.relations[x.owner]==='war'||view.relations[x.owner].startsWith('truce'))
  const home=view.cities.find(c=>c.owner===me)
  const target=foes.sort((a,b)=>distance(a.tile,u.tile)-distance(b.tile,u.tile))[0]??home
  if(!target||target.tile===u.tile) return
  const next=availableMoves(u,view.self,view.units,view.cities,view.relations,view.improvements)
    .sort((a,b)=>distance(a,target.tile)-distance(b,target.tile))[0]
  if(next!==undefined) order(g,me,{type:'move',unit:u.id,tile:next})
}
// Estimate the savings before spending. A project can never be bought,
// and paying for next harvest's delivery cannot make it arrive any sooner.
function invest(g:Game,v:View,cities:City[]) {
  // The projected leader is a snapshot. Read the actual remaining treasury after each order.
  const p=g.players[v.me]
  const priority=['settler','library','university','factory','institute','granary','market']
  const queue=cities.map(city=>({city,key:currentBuild(city,p)}))
    .filter(x=>priority.includes(x.key)).sort((a,b)=>priority.indexOf(a.key)-priority.indexOf(b.key))
  for(const {city,key} of queue) {
    const price=rushCost(city,key)
    if(price && price<=p.gold && price>productionPrice*v.yields[city.id].production)
      order(g,v.me,{type:'rush',city:city.id})
  }
  if(!p.religion || p.faith<40) return
  const cap=p.techs.includes('biology')?20:12
  const wait=(c:City)=>(growth(c)-c.food)/v.yields[c.id].food
  const slow=cities.filter(c=>c.population<cap && wait(c)>1).sort((a,b)=>wait(b)-wait(a))[0]
  if(slow) order(g,v.me,{type:'festival',city:slow.id})
}

export function runBot(g:Game,me:number) {
  const p=g.players[me]
  if(p.eliminated||p.ready) return
  const level=g.difficulty??'normal', plan=priorities[level]
  for(const u of g.units.filter(u=>u.owner===me)) {
    if(roster[u.kind].skill==='found'&&u.moves) settle(g,u)
    if(g.frontier&&!p.contacts.length&&roster[u.kind].skill==='scout'&&!u.seeking)
      order(g,me,{type:'seek',unit:u.id})
    else if(canAutomate(u.kind)) u.auto=true
  }
  const v=project(g,me)
  const cities=v.cities.filter(c=>c.owner===me), units=v.units.filter(u=>u.owner===me)
  for(const player of p.contacts) {
    if(v.players[player].eliminated) continue
    if(g.frontier) {
      const choice=frontierDiplomacy(g,v)
      if(choice) order(g,me,{type:'diplomacy',player,choice})
      continue
    }
    const current=v.relations[player]
    const ambition=level!=='easy' && me%3===0 && cities.length>=3
    if(current.endsWith('offered')) order(g,me,{type:'diplomacy',player,choice:'accept'})
    else if(current==='peace' && ambition && g.turn%23===0 &&
        v.cities.some(city=>city.owner===player && cities.some(h=>distance(h.tile,city.tile)<6))) {
      order(g,me,{type:'diplomacy',player,choice:'war'})
    } else if(current==='peace' && !ambition && (g.turn+me)%17===0)
      order(g,me,{type:'diplomacy',player,choice:'offer'})
  }
  if(g.modern) p.objective=objective(project(g,me),plan.cities)
  for(const u of units) {
    if(g.modern&&dispatch(g,u)) continue
    if(roster[u.kind].combat&&u.moves) guard(g,me,u,project(g,me))
  }
  // Use coastal navigation earlier if an expedition has run out of land.
  const isolated=level==='hard' && !p.techs.includes('sailing') && cities.length>0 &&
    units.some(u=>roster[u.kind].skill==='found' && u.target===null)
  const goal=isolated?'sailing':plan.goals.find(t=>!p.techs.includes(t))
  if(goal && p.goal!==goal) order(g,me,{type:'research',choice:goal})
  if(p.techs.includes('lore')&&p.faith>=25&&!p.religion) {
    const complement=civs[p.civ].gift==='production'?'The Open Sky':'Keepers of the Flame'
    // On the two-sided frontier, founding beliefs should follow the local
    // economy. A fixed seat bonus otherwise compounds the starting terrain.
    const choice=level==='hard'||(g.modern&&g.frontier)?complement:Object.keys(religions)[me%4]
    order(g,me,{type:'religion',choice})
  }
  const policy=p.techs.includes('parliament')?(p.techs.includes('mars')?'planned':'democracy'):
    p.techs.includes('republic')?'republic':p.techs.includes('law')?'monarchy':'clan'
  if(p.government!==policy&&p.policyTurn<=g.turn) order(g,me,{type:'government',choice:policy})
  if(level==='hard'||p.objective?.kind==='mars') {
    // Reforms and beliefs may have changed forecasts. Give unique projects
    // and new settlers to the most productive city first.
    v.yields=totals(g,me).yields
    cities.sort((a,b)=>v.yields[b.id].production-v.yields[a.id].production)
  }
  let expanding=units.some(u=>roster[u.kind].skill==='found')||cities.some(c=>isUnit(c.building)&&roster[c.building].skill==='found')
  for(const city of cities) {
    if(city.building!=='governor') continue
    let choice=projects.find(id=>!buildError(city,id,p,cities))
    if(!choice && !expanding && p.objective?.kind!=='mars' && city.population>=plan.settleAt && cities.length<plan.cities) {
      choice='settler'
      expanding=true
    }
    if(!choice && (p.objective?.kind==='crossing'||v.relations.some(r=>r==='war'||r.startsWith('truce'))) && units.filter(u=>roster[u.kind].combat).length<cities.length &&
        !cities.some(c=>isUnit(c.building)&&roster[c.building].combat)) {
      // Prefer a mobile defender over a cheaper obsolete formation.
      const rating=(k:typeof kinds[number])=>roster[k].power+2*roster[k].moves
      choice=kinds.filter(k=>roster[k].combat&&roster[k].domain==='land'&&!buildError(city,k,p,cities))
        .sort((a,b)=>rating(b)-rating(a))[0]
    }
    if(choice) order(g,me,{type:'build',city:city.id,choice})
    else if(g.modern) trainSpecialist(g,me,city)
  }
  if(level==='hard') invest(g,v,cities)
}
