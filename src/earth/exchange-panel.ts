// SPDX-License-Identifier: AGPL-3.0-only
import { active,capacity,cargo,duration,exchanges,investment,returns,seats } from './commerce.ts'
import { civs } from './content.ts'
import { escapeHtml } from './names.ts'
import { atWar } from './rules.ts'
import { count,term,tr } from './i18n.ts'
import type { Command,View } from './types.ts'

export type Button=(command:Command,label:string,hint?:string,disabled?:string,gold?:boolean)=>string
export function exchangePanel(v:View,act:Button) {
  const b=v.partnership
  if(!v.modern||!b) return ''
  const me=v.me, routes=exchanges(v)
  const cities=v.cities.filter(c=>c.owner===me)
  const limit=capacity(v.self),used=routes.filter(r=>active(r)||r.from===me).length
  const full=limit<=used?tr('No trade slot available','Sin capacidad disponible'):''
  const summary=tr('Trade network','Red comercial')+' · '+used+' / '+limit
  const seatsLeft=limit-used
  const lines=[
    '<div class="between"><b>'+tr('Alliances','Alianzas')+' · '+b.allies+'</b><span>+'+b.science+' '+tr('science','ciencia')+'</span></div>',
    '<small>'+tr('Shared research','Ciencia compartida')+' · '+b.rate+'% '+tr('rounded up','redondeado hacia arriba')+
    (b.joint?' + '+2*b.joint+' '+tr('from joint exchanges','por intercambios conjuntos'):'')+
    ' · '+tr('Next ally','Próxima alianza')+' +'+b.next+' · '+tr('Each allied route adds 2 science.','Cada ruta aliada suma 2 de ciencia.')+'</small>'
  ]
  if(!v.frontier) {
    lines.push('<small>'+tr('The wheel and Global transport each add a slot. Either partner can end an exchange immediately. War or loss of either endpoint ends both payments.','La rueda y el transporte global añaden una ruta cada uno. Cualquiera puede cancelar el acuerdo. La guerra o la pérdida de una ciudad pone fin a los pagos.')+'</small>')
    for(const r of routes) {
      const sender=r.from===me, partner=sender?r.to:r.from, y=returns(r,me), other=returns(r,partner)
      lines.push('<section class="civil"><b>'+term(civs[v.players[partner].civ].name)+' · '+term(cargo[r.cargo].name)+'</b><small>'+
        escapeHtml(r.origin)+' ↔ '+(r.destination?escapeHtml(r.destination):tr('Offer','Oferta'))+' · '+
        count(r.until-v.turn,'turn left','turns left','turno restante','turnos restantes')+'</small><small>'+
        tr('You','Tú')+' +'+y.gold+' · '+tr('Partner','Socio')+' +'+other.gold+' '+tr('gold after upkeep','de oro neto')+
        (y.science?' · +2 '+tr('science each','de ciencia por parte'):'')+'</small>')
      if(!active(r)&&!sender) for(const c of cities)
        lines.push(act({type:'exchange',choice:'accept',id:r.id,city:c.id},tr('Accept in ','Aceptar en ')+escapeHtml(c.name),duration+' '+tr('harvests','cosechas'),full,true))
      if(active(r)&&!r.boosted.includes(me)) lines.push(act({type:'exchange',choice:'invest',id:r.id},
        tr('Build a depot','Construir depósito')+' · '+investment+' '+tr('gold','oro'),
        tr('+2 gold each harvest. Break-even in 6. Net at expiry','+2 de oro por cosecha. Se amortiza en 6. Saldo final')+' '+(2*(r.until-v.turn)-investment),
        v.self.gold<investment?tr('Insufficient gold','Oro insuficiente'):''))
      lines.push(act({type:'exchange',choice:'close',id:r.id},active(r)?tr('Terminate agreement','Cancelar acuerdo'):sender?tr('Withdraw offer','Retirar oferta'):tr('Decline','Rechazar'),tr('Wait 3 turns to renegotiate.','Espera 3 turnos para renegociar.'))+'</section>')
    }
    const contacts=v.self.contacts.filter(i=>!v.players[i].eliminated&&!atWar(v.relations[i])&&!routes.some(r=>seats(r).includes(i)))
    if(!cities.length||(!routes.length&&!contacts.length)) lines.push('<small>'+tr('Found a city and meet a peaceful neighbor to negotiate.','Funda una ciudad y contacta con un vecino en paz.')+'</small>')
    if(seatsLeft>0&&cities.length) for(const player of contacts) {
      const name=term(civs[v.players[player].civ].name)
      const wait=(v.self.cooling?.[player]??0)-v.turn
      if(wait>0) {lines.push('<small>'+name+' · '+count(wait,'turn','turns','turno','turnos')+'</small>');continue}
      lines.push('<details data-section="partner-'+player+'"><summary>'+tr('Offer to ','Proponer a ')+name+'</summary>'+
        '<p>'+tr('Each side pays 1 gold upkeep per harvest for 16 harvests. Offers expire after 4 turns.','Ambas partes pagan 1 de oro por cosecha durante 16 cosechas. La oferta vence en 4 turnos.')+'</p>'+
        cities.map(c=>'<div class="civil"><b>'+escapeHtml(c.name)+'</b>'+
          act({type:'exchange',choice:'offer',city:c.id,player,cargo:'market'},tr('Market goods','Mercancías'),tr('Each earns 4 − 1 = 3 gold','Cada parte gana 4 − 1 = 3 de oro'))+
          act({type:'exchange',choice:'offer',city:c.id,player,cargo:'books'},tr('Scholars’ mail','Correo académico'),tr('Each earns 2 − 1 = 1 gold and 2 science','Cada parte gana 2 − 1 = 1 de oro y 2 de ciencia'))+'</div>').join('')+'</details>')
    }
  }
  const offer=routes.some(r=>!active(r)&&r.to===me)
  return '<div class="highlight"><details data-section="exchanges"'+(offer?' open':'')+'><summary>'+
    (v.frontier?tr('Shared research','Ciencia compartida'):summary)+(offer?' · '+tr('Offer received','Oferta recibida'):'')+'</summary><div class="trade-panel">'+lines.join('')+'</div></details></div>'
}
