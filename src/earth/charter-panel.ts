// SPDX-License-Identifier: AGPL-3.0-only
import { traditions,benefits,assemblyScience,type Tradition } from './charter.ts'
import { cityIncome } from './rules.ts'
import { escapeHtml } from './names.ts'
import { tr,term } from './i18n.ts'
import type { Button } from './exchange-panel.ts'
import type { View,Yield } from './types.ts'

const keys=['food','production','science','gold','faith'] as const
const labels=()=>[tr('food','comida'),tr('production','producción'),tr('science','ciencia'),tr('gold','oro'),tr('faith','fe')]
export function reformForecast(v:View,government:string) {
  const future={...v.self,government}
  return v.cities.filter(c=>c.owner===v.me).map(city=>{
    const before=v.yields[city.id],after=cityIncome(city,future,v.improvements,v.claims)
    const changes=keys.flatMap((id,i)=>{
      const delta=after[id]-before[id]
      return delta?[(delta>0?'+':'')+delta+' '+labels()[i]]:[]
    })
    return {city,after,description:changes.join(' · ')||tr('unchanged','sin cambios')}
  })
}
export function reformHint(v:View,id:string) {
  if(!v.modern||id===v.self.government) return ''
  return reformForecast(v,id).map(row=>'<br><bdi>'+escapeHtml(row.city.name)+'</bdi> · '+row.description).join('')
}
export function civicPanel(v:View,act:Button) {
  const p=v.self, cities=v.cities.filter(c=>c.owner===v.me)
  if(!p.modern||!cities.length) return ''
  const h=p.heritage, label=tr('Tradition','Tradición')
  const desc={tide:tr('Gold · stronger near the coast','Oro · mejora junto a la costa'),
    terrace:tr('Food · stronger near grassland or rivers','Comida · mejora en praderas o ríos'),
    forge:tr('Production · stronger near hills or mountains','Producción · mejora en colinas o montañas')}
  const cards=(Object.keys(traditions) as Tradition[]).filter(key=>!h||h.choice===key).map(choice=>{
    const profits=cities.map(c=>escapeHtml(c.name)+' +'+benefits(c.tile,choice).amount).join(' · ')
    return act({type:'tradition',choice},h?tr('Rename tradition','Renombrar tradición'):term(traditions[choice]),desc[choice]+'<br>'+profits)
  }).join('')
  const displayed=h?.authored?term(h.name):h?.name
  const tradition='<div class="highlight"><details data-section="heritage"><summary>'+label+' · '+(displayed?escapeHtml(displayed):tr('Choose once','Elección permanente'))+'</summary><div class="trade-panel">'+
    '<label>'+tr('Custom name (optional)','Nombre propio (opcional)')+'<input id="heritage-name" maxlength="32" placeholder="'+escapeHtml(displayed??'')+'" value="'+escapeHtml(h?.authored?'':h?.name??'')+'"></label>'+cards+'</div></details></div>'
  if(!p.religion) return tradition
  return tradition+'<div class="highlight"><details data-section="patron"><summary>'+tr('Patronage','Mecenazgo')+' · '+p.faith+'</summary><div class="trade-panel">'+
    (p.patron?'<small>'+tr('Seat of learning','Sede del saber')+' · '+escapeHtml(cities.find(c=>c.id===p.patron)?.name??tr('Occupied','Ocupada'))+'</small>':'')+
    cities.map(c=>'<b>'+escapeHtml(c.name)+'</b>'+
    (p.patron?'':act({type:'patron',city:c.id},tr('Dedicate city · 30 faith','Consagrar ciudad · 30 de fe'),tr('Permanent seat · +3 science and +1 faith each turn','Sede permanente · +3 de ciencia y +1 de fe por turno'),p.faith<30?tr('Needs 30 faith','Requiere 30 de fe'):''))+
    act({type:'assembly',city:c.id},tr('Assembly · 60 faith','Asamblea · 60 de fe'),'+'+assemblyScience(v.yields[c.id])+tr(' science now. Five-turn cooldown.',' de ciencia ahora. Espera cinco turnos.'),
      (p.nextAssembly??0)>v.turn?tr('Next on turn ','Siguiente turno ')+p.nextAssembly:p.faith<60?tr('Needs 60 faith','Requiere 60 de fe'):'')).join('')+
    '</div></details></div>'
}
