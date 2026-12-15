// SPDX-License-Identifier: AGPL-3.0-only
// Node 24, no network. Run from a checkout. Standard output is JSON Lines.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { botCharter } from '../src/earth/charter.ts'
import { active, botCommerce } from '../src/earth/commerce.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { distance, land, withWorld } from '../src/earth/geography.ts'
import { order } from '../src/earth/orders.ts'
import { runBot } from '../src/earth/rival.ts'
import { roster } from '../src/earth/roster.ts'
import { atWar, buildError, localDefense, rushCost } from '../src/earth/rules.ts'
import { difficulties } from '../src/earth/types.ts'

const policies=['expansion','diplomacy','defense','trade']
const panels={
  A:[[undefined,'finland'],[37,'egypt'],[739,'rome'],[3329,'china'],[7001,'mali']],
  B:[[undefined,'greece'],[113,'india'],[1297,'maya'],[4133,'norse'],[9001,'japan']]
}
export function* holdout(reverse=false) {
  const starts=[[2129,'egypt'],[4507,'china'],[6203,'maya'],[8123,'rome'],[9007,'india'],[10039,'norse']]
  for(const [seed,civ] of starts) for(const level of difficulties) for(const policy of policies)
    for(const seat of [0,1]) yield {panel:'validation',civ,map:'Frontier',seed,level,policy,seat,...(reverse?{reverse:true}:{})}
}
export function* schedule(reverse=false) {
  for(const [panel,maps] of Object.entries(panels)) for(const [seed,civ] of maps) {
    if(reverse&&seed===undefined) continue
    for(const map of seed===undefined?['Earth']:['World','Frontier']) for(const level of difficulties)
      for(const policy of policies) for(const seat of [0,1]) yield {panel,civ,map,seed,level,policy,seat,...(reverse?{reverse:true}:{})}
  }
}

// The pilot shares the ordinary research, training and movement policy. Only
// use its own view for special priorities and route all decisions through orders.
function opening(g,seat,policy) {
  const v=project(g,seat), p=v.self, other=1-seat
  const homes=v.cities.filter(c=>c.owner===seat)
  const mine=v.units.filter(u=>u.owner===seat)
  const issue=c=>order(g,seat,c)
  if(!homes.length) return
  if(!p.heritage) issue({type:'tradition',choice:{expansion:'terrace',diplomacy:'forge',defense:'forge',trade:'tide'}[policy]})
  if(v.turn<=40) {
    const priority={expansion:'growth',diplomacy:'learning',defense:'industry',trade:'learning'}[policy]
    for(const c of homes) if(!c.mandate) issue({type:'mandate',city:c.id,choice:priority})
    const free=homes.filter(x=>x.building==='governor')
    if(policy==='expansion'&&homes.length<6&&!mine.some(x=>x.kind==='settler')&&!homes.some(c=>c.building==='settler')) {
      const city=free.find(c=>c.population>=2)
      if(city) {
        issue({type:'build',city:city.id,choice:'settler'})
        const price=rushCost(city,'settler')
        if(price&&price<=p.gold) issue({type:'rush',city:city.id})
      }
    }
    if(policy==='defense') {
      const city=free.find(c=>!buildError(c,'walls',p,homes))
      if(city) issue({type:'build',city:city.id,choice:'walls'})
      else if(free.length&&mine.filter(u=>roster[u.kind].combat).length<homes.length&&!homes.some(c=>c.building==='warrior'))
        issue({type:'build',city:free[0].id,choice:'warrior'})
    }
    if(policy==='trade') {
      const city=free.find(c=>!buildError(c,'market',p,homes))
      if(city) issue({type:'build',city:city.id,choice:'market'})
    }
  }
  if(!p.contacts.includes(other)||v.players[other].eliminated) return
  if(policy==='diplomacy'&&['peace','war'].includes(v.relations[other])&&(v.trade?.allianceAfter??0)<=v.turn)
    issue({type:'diplomacy',player:other,choice:'offer'})
  if(policy==='trade'&&!v.frontier&&!atWar(v.relations[other])) {
    if(!v.exchanges?.length&&(p.cooling?.[other]??0)<=v.turn)
      issue({type:'exchange',choice:'offer',city:homes[0].id,player:other,cargo:'books'})
    botCommerce(g,seat)
  }
}

export function trial(settings) {
  const {civ,map,seed,level,policy,seat}=settings
  let g=createGame([civ],1,seed,level,map==='Frontier',true)
  // On generated maps, the optional follow-up interchanges just the two
  // civilization identities before any orders, keeping geography fixed.
  if(settings.reverse) {
    const [a,b]=g.players
    const saved=a.civ
    a.civ=b.civ
    b.civ=saved
  }
  // Rotate controllers, leaving both identities, starting units and locations
  // intact. The pilot takes the human seat for game-over checks in both cases.
  g.players.forEach((p,i)=>{p.bot=i!==seat})
  const starts=g.units.filter(x=>x.kind==='settler').map(x=>x.tile)
  const opponent=g.players[1-seat].civ
  const pilot=g.players[seat].civ
  const missions={deliveries:0,surveys:0,delegations:0}
  const last=[0,0],supported=new Set()
  let contact=null,allied=false,traded=false,war=false,cities40=0
  while(g.winner===null&&g.turn<=350) {
    withWorld(seed,()=>{
      opening(g,seat,policy)
      runBot(g,seat)
      botCharter(g,seat)
    },2)
    g=applyCommand(g,seat,{type:'end'})
    if(g.players[seat].contacts.length) contact??=g.turn
    allied||=g.relations[seat][1-seat]==='allied'
    traded||=!!g.trade?.route||!!g.exchanges?.some(active)
    war||=atWar(g.relations[seat][1-seat])
    if(g.turn===40) cities40=g.cities.filter(c=>c.owner===seat).length
    g.players.forEach((p,i)=>{
      for(const e of p.news) if(e.id>last[i]) {
        last[i]=e.id
        if(e.key==='mission') {
          if(e.params.task==='Deliver cargo') missions.deliveries++
          if(e.params.task==='Complete survey') missions.surveys++
          if(e.params.task==='Send delegation') missions.delegations++
        }
      }
    })
    for(const ship of g.units) if(ship.kind==='trireme'&&!supported.has(ship.id)) withWorld(seed,()=>{
      if(g.units.some(u=>u.owner===ship.owner&&roster[u.kind].domain==='land'&&!land(u.tile)&&
        distance(u.tile,ship.tile)<=1&&localDefense(u,g.units)>localDefense(u,g.units.filter(x=>x!==ship)))) supported.add(ship.id)
    },2)
  }
  if(g.winner===null) throw Error('Unfinished by the turn cap '+JSON.stringify(settings))
  return {...settings,starts,pilot,opponent,turn:g.turn,won:g.winner===seat,mars:g.players[g.winner].projects.includes('colony'),
    contact,allied,traded,war,cities40,...missions,escorts:supported.size}
}

export function summary(rows) {
  const groups={}
  const sum=(list,field)=>list.reduce((s,r)=>s+Number(r[field]),0)
  for(const field of ['panel','map','level','seat','policy']) {
    for(const key of new Set(rows.map(r=>r[field]))) {
      const list=rows.filter(r=>r[field]===key),n=list.length
      const turns=list.map(r=>r.turn).sort((a,b)=>a-b)
      groups[field+' '+key]={n,wins:sum(list,'won'),median:(turns[Math.floor((n-1)/2)]+turns[Math.floor(n/2)])/2,
        cities40:+(sum(list,'cities40')/n).toFixed(2),contact:list.filter(r=>r.contact!==null).length,alliances:sum(list,'allied'),
        trade:sum(list,'traded'),wars:sum(list,'war'),mars:sum(list,'mars')}
    }
  }
  const metrics={}
  for(const role of ['deliveries','surveys','delegations','escorts'])
    metrics[role]={total:sum(rows,role),games:rows.filter(r=>r[role]>0).length}
  const seatMaps={}
  for(const map of new Set(rows.map(r=>r.map))) {
    seatMaps[map]=[0,1].map(seat=>{
      const list=rows.filter(r=>r.map===map&&r.seat===seat)
      return {wins:sum(list,'won'),games:list.length}
    })
  }
  const pairs={}
  for(const policy of policies) {
    const byStart=new Map()
    for(const row of rows.filter(r=>r.policy===policy)) {
      const key=[row.panel,row.map,row.seed,row.level,row.reverse].join('/')
      const pair=byStart.get(key)??[]
      pair[row.seat]=row.won
      byStart.set(key,pair)
    }
    const counts={both:0,split:0,neither:0}
    for(const pair of byStart.values()) if(0 in pair&&1 in pair) {
      counts[pair[0]&&pair[1]?'both':pair[0]||pair[1]?'split':'neither']++
    }
    pairs[policy]=counts
  }
  const sha256=createHash('sha256').update(rows.map(r=>JSON.stringify(r)+'\n').join('')).digest('hex')
  return {groups,metrics,seatMaps,pairs,sha256}
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const args=process.argv.slice(2)
  const arg=args.find(x=>x!=='--reverse')
  if(arg==='--summary') {
    const rows=readFileSync(0,'utf8').trim().split('\n').map(line=>JSON.parse(line))
    console.log(JSON.stringify(summary(rows),null,2))
  } else {
    if(arg&&arg!=='validation'&&!Object.hasOwn(panels,arg)) throw Error('Choose A, B, validation, --summary or no argument for both.')
    const list=arg==='validation'?holdout:schedule
    for(const setup of list(args.includes('--reverse'))) if(!arg||setup.panel===arg) console.log(JSON.stringify(trial(setup)))
  }
}
