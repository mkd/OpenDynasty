// SPDX-License-Identifier: AGPL-3.0-only
import { nextTech,type Program } from './content.ts'
import { cost } from './rules.ts'
import { count,tr } from './i18n.ts'
import type { Button } from './exchange-panel.ts'
import type { View } from './types.ts'

export function estimateProgram(v:View,program:Program) {
  let bank=v.self.science,turns=0
  const known=[...v.self.techs],steps:string[]=[]
  for(let id=nextTech('flight',known,program);id;id=nextTech('flight',known,program)) {
    const n=bank>=cost(id)?1:v.income.science?Math.ceil((cost(id)-bank)/v.income.science):Infinity
    if(!Number.isFinite(n)) return {turns:Infinity,steps}
    bank+=n*v.income.science-cost(id)
    turns+=n
    known.push(id)
    steps.push(id)
  }
  return {turns,steps}
}
export function programPanel(v:View,act:Button) {
  if(!v.modern) return ''
  const selected=v.self.program??'transport'
  const name={transport:tr('Global transport','Transporte global'),consortium:tr('Constitutional politics','Política constitucional')}
  const benefit={transport:tr('Ocean passage, movement and market income. Defers political reform.','Navegación, movilidad y comercio. Aplaza la reforma política.'),
    consortium:tr('Democracy and planned economy. Defers navigation and faster travel.','Democracia y economía planificada. Aplaza la navegación y el transporte rápido.')}
  if(v.self.techs.includes('flight')) return '<small>'+tr('Orbital flight via ','Vuelo orbital por ')+name[selected]+'</small>'
  return '<div class="highlight"><details data-section="program"><summary>'+tr('Flight program','Programa espacial')+' · '+name[selected]+'</summary>'+
    '<p>'+tr('Choose the second prerequisite alongside Modern physics. Estimates use today’s science. The other path stays available.','Elige el segundo requisito además de Física moderna. Los cálculos usan la ciencia actual. La otra vía seguirá disponible.')+'</p>'+
    (['transport','consortium'] as const).map(choice=>{
      const {turns}=estimateProgram(v,choice)
      return act({type:'program',choice},name[choice],(Number.isFinite(turns)?count(turns,'turn','turns','turno','turnos'):tr('Awaiting science','Sin ciencia'))+' · '+benefit[choice],
        choice===selected?tr('Selected','Elegido'):'')
    }).join('')+'</details></div>'
}
