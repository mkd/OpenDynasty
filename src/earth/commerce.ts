// SPDX-License-Identifier: AGPL-3.0-only
import { report } from './messages.ts'
// Bilateral exchanges name the two participating ports, never their garrisons
// or coordinates. Both owners must nominate a real city and can withdraw.
import { civs } from './content.ts'
import { check, news } from './state.ts'
import { atWar } from './rules.ts'
import type { Command, Empire, Game, View } from './types.ts'

export const cargo={
  market:{name:'Market goods',gross:4,upkeep:1,science:0},
  books:{name:'Scholars’ mail',gross:2,upkeep:1,science:2}
}
type Cargo=keyof typeof cargo
export type Exchange={
  id:number,from:number,to:number,home:number,away?:number,origin:string,destination?:string,
  cargo:Cargo,until:number,started?:number,boosted:number[],paid:number
}
export type CommerceCommand=
  | {type:'exchange',choice:'offer',city:number,player:number,cargo:Cargo}
  | {type:'exchange',choice:'accept',id:number,city:number}
  | {type:'exchange',choice:'close'|'invest',id:number}

export const seats=(r:Exchange)=>[r.from,r.to]
export const capacity=(p:Empire)=>1+Number(p.techs.includes('wheel'))+Number(p.techs.includes('transport'))
export const investment=12
export const duration=16
export const active=(r:Exchange)=>r.started!==undefined
export function returns(r:Exchange,me:number) {
  const goods=cargo[r.cargo]
  return {gold:goods.gross-goods.upkeep+(r.boosted.includes(me)?2:0),science:goods.science}
}
export function portfolio(g:Game,me:number) {
  return (g.exchanges??[]).filter(r=>seats(r).includes(me))
}
function notify(g:Game,r:Exchange,reason:string) {
  for(const seat of seats(r)) {
    const town=seat===r.from?r.home:r.away
    const tile=g.cities.find(c=>c.id===town&&c.owner===seat)?.tile
    const partner=seat===r.from?r.to:r.from
    news(g,seat,report('exchange',{civ:civs[g.players[partner].civ].name,cargo:cargo[r.cargo].name,reason}),tile,'trade')
  }
}
function end(g:Game,r:Exchange,reason:string) {
  notify(g,r,reason)
  g.exchanges=g.exchanges!.filter(x=>x!==r)
  for(const seat of seats(r)) {
    const p=g.players[seat]
    ;(p.cooling??={})[seat===r.from?r.to:r.from]=g.turn+3
  }
}
export function settleExchanges(g:Game,paid=false) {
  for(const r of g.exchanges??[]) {
    const broken=atWar(g.relations[r.from][r.to])||seats(r).some(i=>g.players[i].eliminated)||
      !g.cities.some(c=>c.id===r.home&&c.owner===r.from)||
      (active(r)&&!g.cities.some(c=>c.id===r.away&&c.owner===r.to))
    if(broken) end(g,r,'Contract void. War or a lost endpoint stopped payments.')
    else if(paid) {
      if(active(r)) r.paid++
      if(g.turn+1>=r.until) end(g,r,active(r)?'Contract completed.':'Offer expired.')
    }
  }
}
export function commerceOrder(g:Game,me:number,c:CommerceCommand) {
  check(g.modern&&!g.frontier,'Use River Fair in a frontier campaign.')
  const p=g.players[me], mine=portfolio(g,me)
  if(c.choice==='offer') {
    const city=g.cities.find(x=>x.owner===me&&x.id===c.city)
    check(city&&Number.isInteger(c.player)&&c.player!==me&&p.contacts.includes(c.player)&&
      !g.players[c.player].eliminated&&!atWar(g.relations[me][c.player]),'Choose a city and a peaceful trading partner.')
    check(typeof c.cargo==='string'&&Object.hasOwn(cargo,c.cargo),'Unknown consignment.')
    check(!mine.some(r=>seats(r).includes(c.player))&&(p.cooling?.[c.player]??0)<=g.turn,'A contract or negotiation break is in force.')
    check(mine.filter(r=>active(r)||r.from===me).length<capacity(p),'No free trade slot.')
    const link:Exchange={id:g.nextId++,from:me,to:c.player,home:city.id,origin:city.name,cargo:c.cargo,
      until:g.turn+4,boosted:[],paid:0}
    ;(g.exchanges??=[]).push(link)
    return notify(g,link,'Offer sent from '+city.name+'.')
  }
  const r=mine.find(x=>x.id===c.id)
  check(r,'This exchange is no longer available.')
  if(c.choice==='accept') {
    const city=g.cities.find(x=>x.owner===me&&x.id===c.city)
    check(!active(r)&&city&&me===r.to&&g.turn<r.until,'Choose a city for an incoming offer.')
    check(mine.filter(x=>active(x)||x.from===me).length<capacity(p),'No free trade slot.')
    r.away=city.id;r.destination=city.name;r.started=g.turn;r.until=g.turn+duration
    return notify(g,r,'Signed for '+duration+' harvests. '+r.origin+' ↔ '+city.name+'.')
  }
  if(c.choice==='invest') {
    check(active(r)&&!r.boosted.includes(me)&&p.gold>=investment,'This depot needs 12 gold and an active route without a depot.')
    p.gold-=investment
    r.boosted.push(me)
    return news(g,me,report('warehouse'),undefined,'trade')
  }
  check(c.choice==='close','Unknown exchange order.')
  end(g,r,active(r)?'Agreement ended. Both payments stop.':'Offer withdrawn or declined.')
}
export function botCommerce(g:Game,me:number) {
  if(!g.modern||g.frontier) return
  const p=g.players[me], city=g.cities.find(c=>c.owner===me)
  if(!city) return
  const mine=portfolio(g,me)
  let free=capacity(p)-mine.filter(x=>active(x)||x.from===me).length
  for(const r of mine) {
    if(r.to===me&&!active(r)&&free>0&&!atWar(g.relations[me][r.from])) {
      commerceOrder(g,me,{type:'exchange',choice:'accept',city:city.id,id:r.id})
      free--
    }
    if(active(r)&&p.gold>=60&&!r.boosted.includes(me)&&r.until-g.turn>6)
      commerceOrder(g,me,{type:'exchange',choice:'invest',id:r.id})
  }
  if(free<=0||(g.turn+me)%7) return
  const player=p.contacts.find(i=>!g.players[i].eliminated&&!atWar(g.relations[me][i])&&
    !mine.some(r=>seats(r).includes(i))&&(p.cooling?.[i]??0)<=g.turn)
  if(player!==undefined) commerceOrder(g,me,{type:'exchange',choice:'offer',city:city.id,player,cargo:me%2?'market':'books'})
}

// A flat first partner, then diminishing returns. Each active allied
// exchange also funds a small, bounded research contribution.
export function alliance(base:number,count:number,partners:number,model:'tiered'|'joint'|'classic'='joint') {
  const rate=model==='classic'?10*count:count===0?0:10+(count>=2?5:0)+Math.min(5,Math.max(0,count-2))*2
  return {science:Math.ceil(base*rate/100)+(model==='joint'?Math.min(count,partners)*2:0),rate}
}
export function commerceBonus(g:Game,me:number,base:number) {
  const links=portfolio(g,me).filter(active)
  const allies=g.relations[me].filter(x=>x==='allied').length
  const joint=links.filter(r=>g.relations[me][r.from===me?r.to:r.from]==='allied').length
  const {science,rate}=alliance(base,allies,joint)
  const extra=alliance(base,allies+1,joint)
  return {allies,joint,rate,science,next:extra.science-science,
    trade:links.reduce((out,r)=>{const y=returns(r,me);out.gold+=y.gold;out.science+=y.science;return out},{gold:0,science:0})}
}
export type Partnership=ReturnType<typeof commerceBonus>
export function exchanges(v:View) {return v.exchanges??[]}

