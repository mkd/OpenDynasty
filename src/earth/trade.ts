// SPDX-License-Identifier: AGPL-3.0-only
// One public agreement between two signatories in the River Fair opening.
import { distance, land, neighbors } from './geography.ts'
import { check, news } from './state.ts'
import type { City, Command, Game, View } from './types.ts'

export const term=10
type Endpoint=Pick<City,'id'|'owner'|'tile'|'name'>
type Terms={
  ends:Endpoint[], carrier:number, toll:1|2, path:number[]
}
export type Offer=Terms & {from:number,turn:number,counter?:boolean}
export type Contract=Terms & {
  status:'open'|'blocked'|'detour'|'expired'|'lost',originalPath:number[],
  start:number,until:number,earned:number[],lastPaid?:number
}
export type Trade={
  offer?:Offer,route?:Contract,history?:Contract[],reason?:string,cooldown?:number,
  warning?:number,promiseUntil?:number,brokenUntil?:number,allianceAfter?:number
}
type TradeCommand=Extract<Command,{type:'trade'}>

export function announce(g:Game,reason:string) {
  const trade=g.trade??={}
  trade.reason=reason
  for(const seat of [0,1]) news(g,seat,reason,g.frontier!.crossing,'trade')
}

// The fair is public. Caravans follow a commercial right of way over land,
// never consulting hidden units, improvements or intermediate settlements.
function road(a:number,b:number,avoid=new Set<number>()) {
  if(avoid.has(a)||avoid.has(b)) return []
  const prev=new Map<number,number>([[a,-1]])
  for(const tile of prev.keys()) {
    if(tile===b) {
      const path=[]
      for(let step=b;step!==-1;step=prev.get(step)!) path.push(step)
      return path.reverse()
    }
    for(const n of neighbors(tile)) if(land(n)&&!avoid.has(n)&&!prev.has(n)) prev.set(n,tile)
  }
  return []
}

export function cargoOwner(frontier:NonNullable<View['frontier']>,home:City) {
  return distance(home.tile,frontier.inland)<distance(home.tile,frontier.harbor)?1-home.owner:home.owner
}
export function net(terms:Pick<Terms,'carrier'|'toll'>,me:number) {
  return terms.carrier===me?3-terms.toll:terms.toll
}
export function ongoing(route?:Contract) {
  return !!route && route.status!=='expired' && route.status!=='lost'
}
function validEnds(g:Game,terms:Terms) {
  return terms.ends.every(e=>g.cities.some(c=>c.id===e.id&&e.owner===c.owner))
}
export function atWar(relation:string) {
  return relation==='war'||relation.startsWith('truce')
}
export function tradeIncome(g:Game,me:number) {
  const r=g.trade?.route
  if(!g.frontier||!r||!ongoing(r)||r.lastPaid===g.turn||g.turn>=r.until||
    !validEnds(g,r)||atWar(g.relations[0][1])) return 0
  if(r.status==='detour') return me===r.carrier?1:0
  return r.status==='open'?net(r,me):0
}

// Income is already in totals() for each seat. Only record the receipts
// once both harvests have used that same quote, including the final turn.
export function recordTrade(g:Game) {
  const r=g.trade?.route
  if(!g.frontier||!r||!ongoing(r)||r.lastPaid===g.turn) return
  for(const seat of [0,1]) r.earned[seat]+=tradeIncome(g,seat)
  r.lastPaid=g.turn
  if(g.turn+1>=r.until) {
    r.status='expired'
    announce(g,'River Fair agreement ended. New terms need both signatures.')
  }
}

export function checkTrade(g:Game) {
  const t=g.trade
  if(!g.frontier||!t) return
  const war=atWar(g.relations[0][1])
  const route=t.route
  const lost=route&&ongoing(route)&&(war||!validEnds(g,route))
  if(lost||t.offer&&(war||!validEnds(g,t.offer))) {
    delete t.offer
    if(lost) route.status='lost'
    t.cooldown=g.turn+3
    announce(g,war?'War ended River Fair trade.':'A trading city changed hands. The agreement ended.')
  }
}

function propose(g:Game,me:number,toll:1|2) {
  const t=g.trade??={}
  check(!t.offer&&!ongoing(t.route),'Only one agreement can use the fair.')
  check((t.cooldown??0)<=g.turn,'Wait until turn '+t.cooldown+' to negotiate.')
  check(toll===1||toll===2,'Choose a toll of 1 or 2 gold.')
  const home=g.cities.find(c=>!g.players[c.owner].bot)
  if(g.players[me].bot&&!home) return
  check(home,'Found your first city to trade.')
  const other=g.cities.find(c=>c.owner!==home.owner)
  check(other,'Both parties need a city to trade.')
  const fair=g.frontier!.crossing
  const first=road(home.tile,fair)
  const forward=road(fair,other.tile,new Set(first.slice(0,-1)))
  const second=forward.length?forward:road(fair,other.tile)
  if(g.players[me].bot&&(!first.length||!second.length)) {
    t.cooldown=g.turn+3
    return announce(g,'No land route connects both cities to River Fair.')
  }
  check(first.length&&second.length,'Both cities need a land route to River Fair.')
  const ends=[home,other].map(({id,owner,name,tile})=>({id,owner,name,tile}))
  t.offer={from:me,turn:g.turn,ends,toll,carrier:cargoOwner(g.frontier!,home),path:[...first,...second.slice(1)]}
  announce(g,'River Fair proposal · '+toll+' gold toll for '+term+' harvests.')
}

export function tradeOrder(g:Game,me:number,c:TradeCommand,reason?:string) {
  check(g.frontier&&g.players.length===2,'Trade at River Fair requires Living Frontiers.')
  check(g.players[me].contacts.includes(1-me)&&!g.players[1-me].eliminated,'Make contact first.')
  check(!atWar(g.relations[me][1-me]),'Restore peace before trading.')
  const t=g.trade??={}, offer=t.offer, route=t.route
  switch(c.choice) {
    case 'offer': return propose(g,me,c.toll)
    case 'counter':
      check(offer&&offer.from!==me&&!offer.counter,'Only one counteroffer is allowed.')
      t.offer={...offer,from:me,toll:offer.toll===1?2:1,turn:g.turn,counter:true}
      return announce(g,reason??'Counteroffer sent. The other party must agree.')
    case 'decline': case 'accept':
      check(offer&&offer.from!==me,'There is no offer to answer.')
      delete t.offer
      if(c.choice==='decline') {
        t.cooldown=g.turn+3
        return announce(g,reason??'Passage declined. Negotiations reopen on turn '+t.cooldown+'.')
      }
      check(validEnds(g,offer),'A trading city has changed hands.')
      if(route) t.history=[...(t.history??[]),route].slice(-5)
      t.route={...offer,originalPath:offer.path,start:g.turn,until:g.turn+term,status:'open',earned:[0,0]}
      t.promiseUntil=g.turn+term
      delete t.warning
      delete t.cooldown
      return announce(g,reason??'Passage agreed. Both cities gain gold for '+term+' harvests.')
    case 'close':
      check(route?.status==='open','No open pass to close.')
      route.status='blocked'
      t.brokenUntil=g.turn+5
      return announce(g,'River Fair closed. Both payments pause until a detour or a new agreement.')
    case 'reroute': {
      check(route?.status==='blocked','Only a blocked route can be diverted.')
      const path=road(route.ends[0].tile,route.ends[1].tile,new Set([g.frontier.crossing]))
      check(path.length,'No overland detour avoids the fair.')
      route.path=path
      route.status='detour'
      return announce(g,'The bypass pays the carrier 1 gold per harvest. No toll is collected.')
    }
    default: throw new Error('Choose a trade action.')
  }
}
