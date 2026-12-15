// SPDX-License-Identifier: AGPL-3.0-only
import { nextTech,techs,type Program } from './content.ts'
import { duration } from './calendar.ts'
import { cost } from './rules.ts'
import { term,tr } from './i18n.ts'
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
  const name={transport:term(techs.transport.name),consortium:term(techs.parliament.name)}
  const known=v.self.techs
  const learned=tr('Prerequisite already researched.','Requisito ya investigado.')
  const transport=(known.includes('navigation')?'':tr('Ocean passage. ','Navegación oceánica. '))+
    tr('Extra movement and market income.','Más movimiento e ingresos de los mercados.')+
    (v.self.living?tr(' Airports add 4 science at research institutes with two connected roads.',
      ' Los aeropuertos aportan 4 de ciencia a los institutos con dos caminos conectados.'):'')
  const benefit={
    transport:known.includes('transport')?learned:transport,
    consortium:known.includes('parliament')?learned:tr('Democracy and planned economy.','Democracia y economía planificada.')
  }
  if(v.self.techs.includes('flight')) return '<small>'+tr('Orbital flight via ','Vuelo orbital por ')+name[selected]+'</small>'
  return '<div class="highlight"><details data-section="program"><summary>'+tr('Flight program','Programa espacial')+' · '+name[selected]+'</summary>'+
    '<p>'+tr('Choose the second prerequisite alongside Modern physics. Estimates use today’s science. The other path stays available.','Elige el segundo requisito además de Física moderna. Los cálculos usan la ciencia actual. La otra vía seguirá disponible.')+'</p>'+
    (['transport','consortium'] as const).map(choice=>{
      const {turns}=estimateProgram(v,choice)
      return act({type:'program',choice},name[choice],(Number.isFinite(turns)?duration(turns,v.turn):tr('Awaiting science','Sin ciencia'))+' · '+benefit[choice],
        choice===selected?tr('Selected','Elegido'):'')
    }).join('')+'</details></div>'
}
