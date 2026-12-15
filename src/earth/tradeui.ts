// SPDX-License-Identifier: AGPL-3.0-only
import { count, newsText, term, tr } from './i18n.ts'
import { escapeHtml } from './names.ts'
import { atWar, cargoOwner, net, ongoing, term as harvests, type Contract } from './trade.ts'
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
  const title=tr('River Fair · ','Feria del Río · ')+term(header)
  const button=(choice:'accept'|'decline'|'counter'|'close'|'reroute',label:string,hint='',gold=false)=>
    act({type:'trade',choice},label,hint,'',gold)
  const income=(mine:number,theirs:number)=>tr('You +','Tú +')+mine+tr(' gold · Rival +',' de oro · Rival +')+theirs+tr(' per turn',' por turno')
  const returns=(toll:1|2)=>income(net({carrier,toll},me),net({carrier,toll},rival))
  const hexes=(path:number[])=>count(path.length-1,'hex','hexes','hexágono','hexágonos')
  const fee=(toll:number)=>tr(toll+' gold toll','peaje de '+toll+' de oro')
  const payments=(r:Contract)=>tr('Earned ','Ganancias ')+r.earned[me]+tr(' gold · Rival ',' de oro · Rival ')+r.earned[rival]+tr(' gold',' de oro')
  const lines:string[]=[]
  const detail=(s:string)=>lines.push('<small>'+s+'</small>')
  if(deal) lines.push('<b>'+deal.ends.map(e=>'<bdi>'+escapeHtml(e.name)+'</bdi>').join(' ↔ ')+'</b>')
  if(t?.warning) lines.push('<small class="reason">'+tr('Move your guard off the fair before turn ','Retira tu guardia de la feria antes del turno ')+t.warning+tr(' to prevent war.',' para evitar la guerra.')+'</small>')
  else if(t?.reason) {
    const event=(v.self.history??v.self.news).find(n=>n.kind==='trade'&&n.text===t.reason)
    detail(escapeHtml(event?.key?newsText(event):term(t.reason)))
  }
  if(t?.promiseUntil&&t.promiseUntil>v.turn) detail(tr('Peace pledged through turn ','Paz acordada hasta el turno ')+(t.promiseUntil-1)+'.')
  if(atWar(v.relations[rival])) detail(tr('Restore peace in World to trade.','Restablece la paz en Mundo para poder comerciar.'))
  else if(!home||v.players[rival].eliminated) detail(tr('Both sides need a city.','Ambas partes necesitan una ciudad.'))
  else if(offer) {
    detail(returns(offer.toll))
    detail(hexes(offer.path)+' · '+count(harvests,'harvest','harvests','cosecha','cosechas')+' · '+fee(offer.toll))
    if(offer.from!==me) {
      lines.push(button('accept','Accept passage','',true))
      if(!offer.counter) {
        const alt=offer.toll===1?2:1
        lines.push(button('counter',tr('Counter with a ','Contraproponer un ')+fee(alt),returns(alt)))
      }
      lines.push(button('decline','Decline','Reopens talks after 3 turns.'))
    }
  } else if(route&&ongoing(route)) {
    const direct=net(route,me), bypass=me===route.carrier?1:0
    detail(count(route.until-v.turn,'harvest left','harvests left','cosecha restante','cosechas restantes')+' · '+hexes(route.path))
    detail(payments(route))
    if(route.status==='blocked') {
      detail(tr('Paused · You lose ','En pausa · Pierdes ')+direct+tr(' gold per turn.',' de oro por turno.'))
      lines.push(button('reroute','Reroute around the fair',bypass?
        tr('You +1 gold per turn. The rival loses its toll.','Ganas 1 de oro por turno. Tu rival pierde el peaje.'):
        tr('Your rival earns 1 gold per turn. You earn no toll.','Tu rival gana 1 de oro por turno. No cobras el peaje.')))
    } else if(route.status==='detour') {
      detail(tr('Bypass · ','Desvío · ')+income(bypass,1-bypass))
      detail(tr('Original crossing · ','Paso original · ')+hexes(route.originalPath)+' · '+fee(route.toll))
    } else {
      detail(returns(route.toll))
      lines.push(button('close','Close the pass',tr('Lose ','Pierdes ')+direct+tr(' gold per turn. Both payments pause and trust suffers.',' de oro por turno. Se suspenden los pagos y se daña la confianza.')))
    }
  } else {
    if(route) detail(payments(route))
    if(t?.cooldown&&t.cooldown>v.turn) detail(tr('Negotiate again on turn ','Podrás negociar de nuevo en el turno ')+t.cooldown+'.')
    else {
      detail(tr('Split 3 gold each harvest for ','Repartid 3 de oro por cosecha durante ')+harvests+tr(' turns. The carrier pays the toll.',' turnos. El transportista paga el peaje.'))
      for(const toll of [1,2] as const)
        lines.push(act({type:'trade',choice:'offer',toll},(route?tr('Renew at ','Renovar con '):tr('Offer at ','Ofrecer con '))+fee(toll),returns(toll)))
    }
  }
  if(t?.history?.length) lines.push('<details data-section="trade-history"><summary>'+tr('Past contracts','Acuerdos anteriores')+'</summary>'+
    t.history.map(r=>'<small>'+term('Turn')+' '+r.start+' · '+payments(r)+'</small>').join('')+'</details>')
  const body=lines.join('')
  if(mapTile===undefined) return '<section class="civil trade-panel"><h3>'+title+'</h3>'+body+'</section>'
  return '<div class="highlight"><details data-section="trade"'+(mapTile===f.crossing||t?.warning?' open':'')+
    '><summary>'+title+'</summary><div class="trade-panel">'+body+'</div></details></div>'
}
