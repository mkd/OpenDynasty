// SPDX-License-Identifier: AGPL-3.0-only
import { growthTime } from './forecast.ts'
import { count,term,tr } from './i18n.ts'
import { icon } from './icons.ts'
import { usesCitizen } from './roster.ts'
import { rushCost } from './rules.ts'
import type { City, View } from './types.ts'

// Use the same price in the city, map inspector and hover card. A full
// production meter can also come from switching to a less expensive item.
export function buyLabel(c:City,price:number) {
  if(!price) return c.purchased ? tr('Paid','Pagado') : tr('Production complete','Producción completa')
  return tr('Buy','Comprar')+' · '+price+tr(' gold',' de oro')
}

export function purchasePanel(v:View,c:City,key:string,n:number,enabled:boolean) {
  const price=rushCost(c,key)
  if(price===null) return `<div class="cs-funded">${term('Space project')}<small>${tr('City production only.','Solo producción local.')}</small></div>`
  const waiting=usesCitizen(key)&&c.population===1
  const label=buyLabel(c,price)
  if(!price) return `<div class="cs-funded">${icon('check')} ${label}
    <small>${waiting?tr('Needs population 2.','Requiere 2 habitantes.'):tr('Ready next turn.','Listo el próximo turno.')}</small></div>`
  const shortfall=price-v.self.gold
  const soonest=waiting?growthTime(c,v.yields[c.id]):1
  const arrival=soonest===1?tr('next turn','el próximo turno'):tr('in ','en ')+count(soonest,'turn','turns','turno','turnos')
  const timing=n>soonest?tr('Ready ','Listo ')+arrival+tr(' if you buy',' si compras'):tr('Buying saves no turns','Comprar no ahorra turnos')
  return `<div class="cs-funding">
    <button class="gold" data-city-ui="rush" aria-describedby="cs-budget"${!enabled||shortfall>0?' disabled':''}>
      ${icon('coin')} ${label}
    </button>
    <div id="cs-budget">
      <small>${v.self.gold}${tr(' gold available',' de oro disponible')}${shortfall>0?' · <b>'+tr('Need ','Faltan ')+shortfall+tr(' more gold',' de oro')+'</b>':''}</small>
      <small>${timing}${waiting?tr(' · Needs population 2',' · Requiere 2 habitantes'):''}.</small>
    </div>
  </div>`
}
