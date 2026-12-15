// SPDX-License-Identifier: AGPL-3.0-only
import { charterOrder } from './charter.ts'
import { commerceOrder } from './commerce.ts'
import { planOrder, setBuild } from './plans.ts'
import { report } from './messages.ts'
import { tradeOrder } from './trade.ts'
import { mission, onWatch } from './duty.ts'
import { roster, canAutomate } from './roster.ts'
import { civs, governments, production, religions, techs } from './content.ts'
import { cityResources } from './resources.ts'
import { terrain } from './geography.ts'
import { upgradeQuote } from './upgrades.ts'
import { battleDamage } from './battle.ts'
import { planRoute, type Route } from './route.ts'
import { cityName, nextCityName } from './names.ts'
import { movement, canFortify, localDefense, availableMoves, buildError, cityDefense, currentBuild, growth, improveError, moveCost, productionPrice, rushCost, siteError, strength } from './rules.ts'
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
    news(g,u.owner,report('lost',{unit:roster[u.kind].name}),u.tile,'loss',u.id)
    remove(g,u)
  }
}
export function wakeWatch(g:Game) {
  for(const u of g.units) {
    if(u.stance!=='sentry'||!onWatch(u,g.units,g.relations[u.owner])) continue
    delete u.stance
    news(g,u.owner,report('sight',{unit:roster[u.kind].name}),u.tile)
  }
}
function enter(g:Game,u:Unit,tile:number) {
  const me=u.owner,p=g.players[me]
  check(availableMoves(u,p,g.units,g.cities,g.relations[me],g.improvements).includes(tile),'That tile is out of reach or occupied. Check movement, treaties and sailing.')
  u.moves-=moveCost(u.tile,tile,g.improvements)
  const city=g.cities.find(c=>c.tile===tile&&c.owner!==me)
  const hold=(a:Unit)=>strength(a,g.players[a.owner])+localDefense(a,g.units)
  const enemy=g.units.filter(x=>x.tile===tile&&x.owner!==me).sort((a,b)=>hold(b)-hold(a))[0]
  const meta=roster[u.kind]
  if(enemy) {
    const garrison=city?cityDefense(city,g.players[city.owner]):0
    const attack=strength(u,p)+(city && meta.skill==='siege'?6:0)
    const defense=hold(enemy)+garrison
    u.moves=0
    u.task='clash'
    if(enemy.stance==='sentry'||enemy.stance==='recover') delete enemy.stance
    p.battles=(p.battles??0)+1
    const opponent=g.players[enemy.owner]
    opponent.defenses=(opponent.defenses??0)+1
    const {dealt,taken}=battleDamage(attack,defense)
    const loss=(x:Unit,n:number)=>' −'+Math.min(x.hp,n)+' HP'+(n>=x.hp?' (lost)':'')
    const result=(civ:string,side:'battle'|'defend')=>g.modern?
      report(side==='battle'?'battleDetail':'defendDetail',{civ,unit:meta.name,item:roster[enemy.kind].name,
        outcome:meta.skill==='strike'?' retired':loss(u,taken),damage:loss(enemy,dealt)}):report(side,{civ})
    news(g,me,result(civs[g.players[enemy.owner].civ].name,'battle'),tile,'battle',u.id)
    news(g,enemy.owner,result(civs[p.civ].name,'defend'),tile,'defend',enemy.id)
    casualties(g,enemy,dealt)
    if(meta.skill==='strike') {remove(g,u);return}
    casualties(g,u,taken)
    if(meta.domain==='air') return
    if(u.hp<=0||g.units.some(x=>x.tile===tile && x.owner!==me)) return
  }
  if(city) {
    const old=city.owner
    p.captures=(p.captures??0)+1
    g.players[old].losses=(g.players[old].losses??0)+1
    city.owner=me
    city.building='governor'
    city.production=0
    delete city.mandate
    delete city.queue
    if(city.pin!==undefined) {
      news(g,old,report('released',{city:city.name}),tile)
      delete city.pin
    }
    delete city.purchased
    u.moves=0
    for(const id of [me,old]) news(g,id,report('capture',{civ:civs[p.civ].name,city:city.name}),tile,id===me?'capture':'loss')
  }
  const trail=u.trail??=[u.tile]
  trail.push(tile)
  u.tile=tile
  wakeWatch(g)
  if(u.target===tile) {
    u.target=null
    news(g,me,report('arrival',{unit:meta.name}),tile,'arrival',u.id)
  }
  observe(g,me)
}

function routeFor(g:Game,u:Unit,to:number) {
  return planRoute(g,g.players[u.owner],visible(g,u.owner),u,to)
}
export function stepToward(g:Game,u:Unit,destination:number) {
  return routeFor(g,u,destination)?.path[1]??-1
}
export function march(g:Game,u:Unit,route?:Route) {
  if(!u.moves || u.target===null) return
  let path=(route??routeFor(g,u,u.target))?.path
  let index=1
  while(u.moves>0 && u.target!==null) {
    // Following one path avoids repeating the entire search per step. A
    // newly spotted foreign unit or city may still force a safe detour.
    if(path) {
      const tile=path[index]
      if(g.units.some(x=>x.tile===tile && x.owner!==u.owner) ||
         g.cities.some(x=>x.tile===tile && x.owner!==u.owner)) {
        path=routeFor(g,u,u.target)?.path
        index=1
      }
    }
    if(!path) {
      news(g,u.owner,report('blocked'),u.tile,'blocked',u.id)
      u.target=null
      break
    }
    const step=path[index++]
    if(moveCost(u.tile,step,g.improvements)>u.moves) break
    enter(g,u,step)
  }
}
export function improve(g:Game,u:Unit,choice:Improvement) {
  check(u.moves>0 && roster[u.kind].skill==='improve' && ['farm','mine','road'].includes(choice),'Select an available worker.')
  const reason=improveError(u.tile,choice,g.cities,u.owner,g.players[u.owner],g.improvements)
  check(!reason,reason)
  g.improvements[u.tile]=choice
  u.task=choice
  u.moves=0
  news(g,u.owner,report('improve',{work:choice}),u.tile,'build',u.id)
}
function found(g:Game,u:Unit,customName?:string) {
  const me=u.owner, p=g.players[me]
  check(roster[u.kind].skill==='found'&&u.moves>0,'Choose a settler with movement remaining.')
  const reason=siteError(u.tile,g.cities)
  check(!reason,reason)
  const owned=g.cities.filter(c=>c.owner===me)
  const name=customName===undefined?nextCityName(p,owned):cityName(customName,owned)
  g.cities.push({id:g.nextId++,owner:me,founder:me,tile:u.tile,name,founded:g.turn,population:1,food:0,production:0,building:'governor',buildings:[]})
  p.founded++
  remove(g,u)
  news(g,me,report('found',{city:name}),u.tile,'found')
  observe(g,me)
}
function diplomacy(g:Game,me:number,id:number,action:string) {
  check(g.players[me].contacts.includes(id)&&!g.players[id].eliminated,'Make contact first.')
  const a=g.relations[me],b=g.relations[id],current=a[id]
  if(g.frontier&&action==='offer')
    check((g.trade?.allianceAfter??0)<=g.turn,'Wait until turn '+g.trade?.allianceAfter+' before another diplomatic offer.')
  if(action==='war' && current==='peace') a[id]=b[me]='war'
  else if(action==='offer' && (current==='peace'||current==='war')) {
    a[id]=current==='peace'?'sent':'truce sent'
    b[me]=current==='peace'?'offered':'truce offered'
  } else if(action==='accept' && current.endsWith('offered')) {
    a[id]=b[me]=current==='offered'?'allied':'peace'
  } else if((action==='decline'&&current.endsWith('offered'))||(action==='cancel'&&(current.endsWith('sent')||current==='allied'))) {
    a[id]=b[me]=current.startsWith('truce')?'war':'peace'
  } else throw new Error('That agreement is unavailable.')
  if(g.frontier) {
    const t=g.trade??={}
    if(action==='offer') t.allianceAfter=g.turn+3
    if(action==='war') {
      delete t.warning
      if((t.promiseUntil??0)>g.turn) t.brokenUntil=g.turn+5
      delete t.promiseUntil
    }
    if(action==='accept') {
      delete t.warning
      t.promiseUntil=Math.max(t.promiseUntil??0,g.turn+5)
    }
  }
  if(a[id]==='war') wakeWatch(g)
  for(const [x,y] of [[me,id],[id,me]]) news(g,x,report('relation',{civ:civs[g.players[y].civ].name,relation:g.relations[x][y]}),undefined,'diplomacy')
}
function completeMission(g:Game,u:Unit) {
  const p=g.players[u.owner],action=mission(u,p,g.units,g.cities)
  check(action,'No special mission for this unit.')
  check(!action.error,action.error)
  if(roster[u.kind].skill==='restore') {
    for(const ally of g.units) if(ally.owner===u.owner&&ally.tile===u.tile) {
      ally.hp=Math.min(100,ally.hp+30)
      if(ally.hp===100 && ally.stance==='recover') delete ally.stance
    }
    u.moves=0
    u.task='repair'
  } else {
    if(roster[u.kind].skill==='migrate') g.cities.find(c=>c.tile===u.tile&&c.owner===u.owner)!.population++
    p.gold+=action.gold??0
    p.faith+=action.faith??0
    p.science+=action.science??0
    remove(g,u)
  }
  news(g,u.owner,report('mission',{unit:roster[u.kind].name,task:action.label}),u.tile)
}
export function order(g:Game,me:number,c:Command) {
  const p=g.players[me]
  switch(c.type) {
    case 'tradition': case 'assembly': case 'patron': return charterOrder(g,me,c)
    case 'program':
      check(g.modern&&!p.techs.includes('flight')&&(c.choice==='consortium'||c.choice==='transport'),'Choose a flight program before discovering Orbital flight.')
      p.program=c.choice
      news(g,me,report('program',{path:c.choice==='consortium'?'Constitutional politics':'Global transport'}))
      return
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
      news(g,me,report('government',{policy:policy.name}))
      return
    }
    case 'religion':
      check(typeof c.choice==='string'&&Object.hasOwn(religions,c.choice)&&!p.religion,'Choose a founding faith once.')
      check(p.techs.includes('lore')&&p.faith>=25,'Requires Oral traditions and 25 faith.')
      p.religion=c.choice
      p.faith-=25
      news(g,me,report('religion',{faith:c.choice}))
      return
    case 'rush': case 'festival': {
      const city=g.cities.find(x=>x.id===c.city&&x.owner===me)
      check(city,'Choose your city.')
      if(c.type==='festival') {
        check(p.religion && p.faith>=40 && city.food<growth(city) && city.population<(p.techs.includes('biology')?20:12),'A festival needs a religion, 40 faith and room to grow.')
        p.faith-=40
        city.food=growth(city)
        news(g,me,report('festival',{city:city.name}),city.tile)
      } else {
        const key=currentBuild(city,p)
        const item=production[key]
        const price=rushCost(city,key)
        check(price,'Choose an unfinished building or unit.')
        check(p.gold>=price,'You need '+(price-p.gold)+' more gold.')
        // Reserve paid work for this specific order, including governor picks.
        city.building=key
        city.purchased=item.cost-city.production
        city.production=item.cost
        p.gold-=price
        news(g,me,report('funded',{city:city.name,item:item.name}),city.tile)
      }
      return
    }
    case 'pin': {
      check(g.modern,'Resource pins require a new campaign.')
      const city=g.cities.find(x=>x.owner===me&&x.id===c.city)
      check(city,'Choose your city.')
      if(c.tile===null) {delete city.pin;return}
      const deposit=cityResources(city,p).deposits.find(d=>d.tile===c.tile)
      check(deposit&&!deposit.locked,'Choose an unlocked local resource.')
      city.pin=c.tile
      return
    }
    case 'mandate': case 'queue': case 'dequeue': case 'savePlan': case 'forgetPlan': case 'applyPlan':
      return planOrder(g,me,c)
    case 'build': {
      const city=g.cities.find(x=>x.id===c.city&&x.owner===me)
      check(city && typeof c.choice==='string','Choose a city and a production order.')
      const error=buildError(city,c.choice,p,g.cities)
      check(!error,error)
      return setBuild(g,city,c.choice)
    }
    case 'exchange': return commerceOrder(g,me,c)
    case 'trade': return tradeOrder(g,me,c)
    case 'diplomacy': return diplomacy(g,me,c.player,c.choice)
    case 'found': return found(g,unitOf(g,me,c.unit),c.name)
    case 'rename': {
      const owned=g.cities.filter(x=>x.owner===me)
      const city=owned.find(x=>x.id===c.city)
      check(city,'Choose your city.')
      const name=cityName(c.name,owned,city.id)
      if(name===city.name) return
      news(g,me,report('rename',{city:city.name,name}),city.tile)
      city.name=name
      return
    }
    case 'upgrade': {
      const old=unitOf(g,me,c.unit)
      const {price,problem}=upgradeQuote(old,c.choice,p,g.cities)
      check(!problem,problem)
      const {id,owner,tile,hp,origin}=old
      // Replace the order state wholesale, including queued jobs and travel.
      g.units[g.units.indexOf(old)]={id,owner,tile,hp,kind:c.choice,moves:0,asleep:false,target:null,auto:false,
        ...(origin===undefined?{}:{origin})}
      p.gold-=price
      news(g,me,report('upgraded',{unit:roster[old.kind].name,item:roster[c.choice].name,price}),tile,'build',id)
      observe(g,me)
      return
    }
    case 'mission':case 'sentry':case 'fortify':case 'recover':case 'wait':
    case 'seek': case 'move': case 'goto': case 'auto': case 'wake': case 'sleep': case 'improve': {
      const u=unitOf(g,me,c.unit)
      delete u.job
      delete u.trained
      delete u.seeking
      u.auto=false;u.target=null;u.asleep=false
      delete u.stance
      if(c.type==='sentry') {
        check(!onWatch(u,g.units,g.relations[me]),'A hostile unit is already in sight within two hexes.')
        u.stance='sentry'
        return
      }
      if(c.type==='fortify') {
        check(canFortify(u)&&u.moves===movement(u.kind,p),'Fortifying requires a fresh combat unit on its own terrain.')
        u.stance='fortifying'
        u.moves=0
        return
      }
      if(c.type==='recover') {
        check(u.hp<100,'This unit is already healthy.')
        u.stance='recover'
        return
      }
      if(c.type==='wait') {check(u.moves>0,'Movement spent.');u.task='wait';u.moves=0;return}
      if(c.type==='mission') return completeMission(g,u)
      if(c.type==='sleep') {u.asleep=true;return}
      if(c.type==='wake') return
      if(c.type==='seek') {
        check(g.frontier&&roster[u.kind].skill==='scout','Choose a frontier explorer.')
        check(!p.contacts.length,'You have already met your neighbor.')
        // The fair is public. Reuse normal routing and explore if its path closes.
        u.seeking=true
        u.auto=true
        const route=routeFor(g,u,g.frontier.crossing)
        if(route) {
          u.target=g.frontier.crossing
          march(g,u,route)
        }
        return
      }
      if(c.type==='auto') {
        check(canAutomate(u.kind),'Only scouts and builders automate.')
        u.auto=true
        return
      }
      if(c.type==='improve') return improve(g,u,c.choice)
      check('tile' in c && Number.isInteger(c.tile) && c.tile>=0 && c.tile<terrain.length && c.tile!==u.tile,'Choose a different hex on the map.')
      if(c.type==='move') return enter(g,u,c.tile)
      const route=routeFor(g,u,c.tile)
      check(route,'No route. Choose a reachable, unoccupied destination.')
      u.target=c.tile
      march(g,u,route)
      return
    }
    default: throw new Error('Unknown order.')
  }
}
