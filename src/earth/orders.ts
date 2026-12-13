// SPDX-License-Identifier: AGPL-3.0-only
import { civs, governments, production, religions, techs } from './content.ts'
import { directStep, distance, neighbors, terrain } from './geography.ts'
import { availableMoves, buildError, cityDefense, currentBuild, growth, improveError, moveCost, passable, siteError, strength } from './rules.ts'
import { check, news, observe, visible } from './state.ts'
import type { Command, Game, Improvement, Unit } from './types.ts'

export function unitOf(g:Game,me:number,id:number) {
  const u=g.units.find(x=>x.id===id && x.owner===me)
  check(u,'Select one of your units.')
  return u
}
function remove(g:Game,u:Unit) {
  g.units=g.units.filter(x=>x.id!==u.id)
}
function casualties(g:Game,u:Unit,damage:number) {
  u.hp-=damage
  if(u.hp<=0) {
    news(g,u.owner,'Lost a '+u.kind+'.',u.tile)
    remove(g,u)
  }
}
function enter(g:Game,u:Unit,tile:number) {
  const me=u.owner,p=g.players[me]
  check(availableMoves(u,p,g.units,g.cities,g.relations[me],g.improvements).includes(tile),'That tile is out of reach or occupied. Check movement, treaties and sailing.')
  u.moves-=moveCost(u.tile,tile,g.improvements)
  const city=g.cities.find(c=>c.tile===tile&&c.owner!==me)
  const enemy=g.units.filter(x=>x.tile===tile&&x.owner!==me)
    .sort((a,b)=>strength(b,g.players[b.owner])-strength(a,g.players[a.owner]))[0]
  if(enemy) {
    const garrison=city?cityDefense(city,g.players[city.owner]):0
    const attack=strength(u,p)
    const defense=strength(enemy,g.players[enemy.owner])+garrison
    u.moves=0
    news(g,me,'Clash with '+civs[g.players[enemy.owner].civ].name+'.',tile)
    news(g,enemy.owner,'Attacked by '+civs[p.civ].name+'.',tile)
    casualties(g,enemy,Math.ceil(56*attack/defense))
    casualties(g,u,Math.ceil(35*defense/attack))
    if(u.hp<=0||g.units.some(x=>x.tile===tile && x.owner!==me)) return
  }
  if(city) {
    const old=city.owner
    city.owner=me
    city.building='governor'
    city.production=0
    u.moves=0
    for(const id of [me,old]) news(g,id,civs[p.civ].name+' took '+city.name+'.',tile)
  }
  u.tile=tile
  if(u.target===tile) u.target=null
  observe(g,me)
}

// A* with integer buckets. The wrapped hex distance never overestimates
// the number of steps. Every neighbor's estimate is at least the current one,
// so a short route does not need a queue or cost array the size of Earth.
export function stepToward(g:Game,u:Unit,destination:number) {
  const p=g.players[u.owner]
  const seen=visible(g,u.owner)
  const blocked=new Set([...g.units,...g.cities].filter(x=>x.owner!==u.owner&&seen.has(x.tile)).map(x=>x.tile))
  if(u.tile===destination || blocked.has(destination) || !passable(destination,p)) return -1
  const queue:number[][]=[]
  const start=distance(u.tile,destination)
  queue[start]=[u.tile]
  const best=new Map([[u.tile,{steps:0,first:-1}]])
  for(let estimate=start;estimate<queue.length;estimate++) {
    const bucket=queue[estimate]
    while(bucket?.length) {
      const tile=bucket.pop()!
      const here=best.get(tile)!
      if(tile===destination) return here.first
      if(here.steps+distance(tile,destination)!==estimate) continue // superseded route
      const steps=here.steps+1
      // Prefer a straight course among equally short alternatives. Buckets
      // pop in reverse order, so put the direct step at the end.
      const adjacent=neighbors(tile)
      const direct=directStep(tile,destination)
      const index=adjacent.indexOf(direct)
      adjacent[index]=adjacent[adjacent.length-1]
      adjacent[adjacent.length-1]=direct
      for(const next of adjacent) {
        if((best.get(next)?.steps??Infinity)<=steps || blocked.has(next) || !passable(next,p)) continue
        best.set(next,{steps,first:here.steps===0?next:here.first})
        const score=steps+distance(next,destination)
        const candidates=queue[score]??=[]
        candidates.push(next)
      }
    }
  }
  return -1
}
export function march(g:Game,u:Unit,first?:number) {
  while(u.moves>0 && u.target!==null) {
    const step=first??stepToward(g,u,u.target)
    first=undefined
    if(step<0) {
      news(g,u.owner,'Route blocked. Choose a new destination.',u.tile)
      u.target=null
      break
    }
    if(moveCost(u.tile,step,g.improvements)>u.moves) break
    enter(g,u,step)
  }
}
export function improve(g:Game,u:Unit,choice:Improvement) {
  check(u.moves>0 && u.kind==='worker' && ['farm','mine','road'].includes(choice),'Select an available worker.')
  const reason=improveError(u.tile,choice,g.cities,u.owner,g.players[u.owner],g.improvements)
  check(!reason,reason)
  g.improvements[u.tile]=choice
  u.moves=0
  news(g,u.owner,'Completed a '+choice+'.',u.tile)
}
function found(g:Game,u:Unit) {
  const me=u.owner, p=g.players[me]
  check(u.kind==='settler'&&u.moves>0,'Choose a settler with movement remaining.')
  const reason=siteError(u.tile,g.cities)
  check(!reason,reason)
  const list=civs[p.civ].cities
  const name=list[p.founded]??(list[p.founded%list.length]+' '+(Math.floor(p.founded/list.length)+1))
  g.cities.push({id:g.nextId++,owner:me,founder:me,tile:u.tile,name,founded:g.turn,population:1,food:0,production:0,building:'governor',buildings:[]})
  p.founded++
  remove(g,u)
  news(g,me,name+' founded. The governor will manage construction.',u.tile)
  observe(g,me)
}
function diplomacy(g:Game,me:number,id:number,action:string) {
  check(g.players[me].contacts.includes(id)&&!g.players[id].eliminated,'Make contact first.')
  const a=g.relations[me],b=g.relations[id],current=a[id]
  if(action==='war' && current==='peace') a[id]=b[me]='war'
  else if(action==='offer' && (current==='peace'||current==='war')) {
    a[id]=current==='peace'?'sent':'truce sent'
    b[me]=current==='peace'?'offered':'truce offered'
  } else if(action==='accept' && current.endsWith('offered')) {
    a[id]=b[me]=current==='offered'?'allied':'peace'
  } else if((action==='decline'&&current.endsWith('offered'))||(action==='cancel'&&(current.endsWith('sent')||current==='allied'))) {
    a[id]=b[me]=current.startsWith('truce')?'war':'peace'
  } else throw new Error('That agreement is unavailable.')
  for(const [x,y] of [[me,id],[id,me]]) news(g,x,civs[g.players[y].civ].name+' · '+g.relations[x][y]+'.')
}
export function order(g:Game,me:number,c:Command) {
  const p=g.players[me]
  switch(c.type) {
    case 'research':
      check(typeof c.choice==='string' && Object.hasOwn(techs,c.choice)&&!p.techs.includes(c.choice),'Choose an undiscovered technology.')
      p.goal=c.choice
      return
    case 'government': {
      check(typeof c.choice==='string'&&Object.hasOwn(governments,c.choice)&&c.choice!==p.government,'Choose a new government.')
      const policy=governments[c.choice]
      check(!policy.requires||p.techs.includes(policy.requires),'Research the prerequisite first.')
      check(g.turn>=p.policyTurn,'The last reform is still in effect.')
      p.government=c.choice
      p.policyTurn=g.turn+8
      news(g,me,'Adopted '+policy.name+'.')
      return
    }
    case 'religion':
      check(typeof c.choice==='string'&&Object.hasOwn(religions,c.choice)&&!p.religion,'Choose a founding faith once.')
      check(p.techs.includes('lore')&&p.faith>=25,'Requires Oral traditions and 25 faith.')
      p.religion=c.choice
      p.faith-=25
      news(g,me,'Founded '+c.choice+'.')
      return
    case 'rush': case 'festival': {
      const city=g.cities.find(x=>x.id===c.city&&x.owner===me)
      check(city,'Choose your city.')
      if(c.type==='festival') {
        check(p.religion && p.faith>=40 && city.food<growth(city) && city.population<(p.techs.includes('biology')?20:12),'A festival needs a religion, 40 faith and room to grow.')
        p.faith-=40
        city.food=growth(city)
        news(g,me,city.name+' celebrates. Population will grow at the next harvest.',city.tile)
      } else {
        const key=currentBuild(city,p)
        const item=production[key]
        check(item && item.category!=='project' && city.production<item.cost,'Choose a regular construction or training order.')
        const price=(item.cost-city.production)*3
        check(p.gold>=price,'You need '+price+' gold.')
        city.production=item.cost
        p.gold-=price
        news(g,me,city.name+' funded '+item.name+'.',city.tile)
      }
      return
    }
    case 'build': {
      const city=g.cities.find(x=>x.id===c.city&&x.owner===me)
      check(city && typeof c.choice==='string','Choose a city and a production order.')
      const error=buildError(city,c.choice,p,g.cities)
      check(!error,error)
      city.building=c.choice
      return
    }
    case 'diplomacy': return diplomacy(g,me,c.player,c.choice)
    case 'found': return found(g,unitOf(g,me,c.unit))
    case 'move': case 'goto': case 'auto': case 'wake': case 'sleep': case 'improve': {
      const u=unitOf(g,me,c.unit)
      u.auto=false;u.target=null;u.asleep=false
      if(c.type==='sleep') {u.asleep=true;return}
      if(c.type==='wake') return
      if(c.type==='auto') {
        check(['explorer','worker'].includes(u.kind),'Only workers and explorers automate.')
        u.auto=true
        return
      }
      if(c.type==='improve') return improve(g,u,c.choice)
      check('tile' in c && Number.isInteger(c.tile) && c.tile>=0 && c.tile<terrain.length && c.tile!==u.tile,'Choose a different tile on Earth.')
      if(c.type==='move') return enter(g,u,c.tile)
      const step=stepToward(g,u,c.tile)
      check(step!==-1,'No route yet. Research sailing or choose another tile.')
      u.target=c.tile
      march(g,u,step)
      return
    }
    default: throw new Error('Unknown order.')
  }
}
