// SPDX-License-Identifier: AGPL-3.0-only
import { escapeHtml } from './names.ts'
import { atWar, cargoOwner, net, ongoing, term, type Contract } from './trade.ts'
import type { Command, View } from './types.ts'

type Action=(command:Command,label:string,hint?:string,disabled?:string,gold?:boolean)=>string

export function tradePanel(v:View,act:Action,mapTile?:number) {
  const me=v.me, rival=1-me, f=v.frontier
  if(!f||!v.self.contacts.includes(rival)) return ''
  const t=v.trade, offer=t?.offer, route=t?.route
  const home=v.cities.find(c=>c.owner===me)
  const carrier=offer?.carrier??(home?cargoOwner(f,home):me)
  const deal=offer??route
  const header=t?.warning?'Withdrawal requested':offer?
    (offer.from===me?'Awaiting reply':offer.counter?'Counteroffer':'Trade offer'):
    ongoing(route)?route!.status==='blocked'?'Pass closed':route!.status==='detour'?'Bypass':'Trading':'Passage'
  const title='River Fair · '+header
  const button=(choice:'accept'|'decline'|'counter'|'close'|'reroute',label:string,hint='',gold=false)=>
    act({type:'trade',choice},label,hint,'',gold)
  const returns=(toll:1|2)=>'You +'+net({carrier,toll},me)+' gold · Rival +'+net({carrier,toll},rival)+' per turn'
  const payments=(r:Contract)=>'Earned '+r.earned[me]+' gold · Rival '+r.earned[rival]+' gold'
  const lines:string[]=[]
  const detail=(s:string)=>lines.push('<small>'+s+'</small>')
  if(deal) lines.push('<b>'+deal.ends.map(e=>'<bdi>'+escapeHtml(e.name)+'</bdi>').join(' ↔ ')+'</b>')
  if(t?.warning) lines.push('<small class="reason">Move your guard off the fair before turn '+t.warning+' to prevent war.</small>')
  else if(t?.reason) detail(escapeHtml(t.reason))
  if(t?.promiseUntil&&t.promiseUntil>v.turn) detail('Peace pledged through turn '+(t.promiseUntil-1)+'.')
  if(atWar(v.relations[rival])) detail('Restore peace in World to trade.')
  else if(!home||v.players[rival].eliminated) detail('Both sides need a city.')
  else if(offer) {
    detail(returns(offer.toll))
    detail(offer.path.length-1+' hexes · '+term+' harvests · '+offer.toll+' gold toll')
    if(offer.from!==me) {
      lines.push(button('accept','Accept passage','',true))
      if(!offer.counter) {
        const alt=offer.toll===1?2:1
        lines.push(button('counter','Counter with a '+alt+' gold toll',returns(alt)))
      }
      lines.push(button('decline','Decline','Reopens talks after 3 turns.'))
    }
  } else if(route&&ongoing(route)) {
    const direct=net(route,me), bypass=me===route.carrier?1:0
    detail((route.until-v.turn)+' harvests left · '+(route.path.length-1)+' hexes')
    detail(payments(route))
    if(route.status==='blocked') {
      detail('Paused · You lose '+direct+' gold per turn.')
      lines.push(button('reroute','Reroute around the fair',bypass?
        'You +1 gold per turn. The rival loses its toll.':'Your rival earns 1 gold per turn. You earn no toll.'))
    } else if(route.status==='detour') {
      detail('Bypass · You +'+bypass+' gold · Rival +'+(1-bypass)+' per turn')
      detail('Original crossing · '+(route.originalPath.length-1)+' hexes · '+route.toll+' gold toll')
    } else {
      detail(returns(route.toll))
      lines.push(button('close','Close the pass','Lose '+direct+' gold per turn. Both payments pause and trust suffers.'))
    }
  } else {
    if(route) detail(payments(route))
    if(t?.cooldown&&t.cooldown>v.turn) detail('Negotiate again on turn '+t.cooldown+'.')
    else {
      detail('Split 3 gold each harvest for '+term+' turns. The carrier pays the toll.')
      for(const toll of [1,2] as const)
        lines.push(act({type:'trade',choice:'offer',toll},(route?'Renew':'Offer')+' at '+toll+' gold toll',returns(toll)))
    }
  }
  if(t?.history?.length) lines.push('<details data-section="trade-history"><summary>Past contracts</summary>'+
    t.history.map(r=>'<small>Turn '+r.start+' · '+payments(r)+'</small>').join('')+'</details>')
  const body=lines.join('')
  if(mapTile===undefined) return '<section class="civil trade-panel"><h3>'+title+'</h3>'+body+'</section>'
  return '<div class="highlight"><details data-section="trade"'+(mapTile===f.crossing||t?.warning?' open':'')+
    '><summary>'+title+'</summary><div class="trade-panel">'+body+'</div></details></div>'
}
