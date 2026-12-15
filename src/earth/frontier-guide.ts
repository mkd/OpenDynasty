// SPDX-License-Identifier: AGPL-3.0-only
import { tr } from './i18n.ts'
import { readPref, writePref } from './preferences.ts'
import { readyForOrders } from './duty.ts'
import type { Command, View } from './types.ts'

const topics=['site','worker','fair']
const hidden=new Set(topics.filter(id=>readPref('tip-'+id)==='hidden'))
export function dismissTip(id:string) {
  if(!topics.includes(id)) return
  hidden.add(id)
  writePref('tip-'+id,'hidden')
}
export function resetTips() {
  hidden.clear()
  for(const id of topics) writePref('tip-'+id,'show')
}
function prompt(id:string,title:string,text:string,action:string) {
  if(hidden.has(id)) return ''
  return `<section class="highlight frontier-guide" aria-label="${tr('Frontier tip','Consejo de frontera')}">
    <div class="between"><b>${title}</b><button class="plain" data-hide-tip="${id}" aria-label="${tr('Dismiss tip','Ocultar consejo')}">×</button></div>
    <small>${text}</small>${action}</section>`
}
export function frontierGuide(v:View,actions:Command[],selected:number|null) {
  const f=v.frontier
  if(!f||v.turn>25||v.winner!==null||v.self.ready||v.self.eliminated) return ''
  const mine=v.units.filter(u=>u.owner===v.me)
  function action(cmd:Command,title:string) {
    return `<button data-action="${actions.push(cmd)-1}">${title}</button>`
  }
  if(!v.self.founded) {
    const settler=mine.find(u=>u.kind==='settler')
    if(!settler||selected!==settler.id||hidden.has('site')) return ''
    if(settler.tile===f.inland)
      return prompt('site',tr('At the inland site','En el interior'),
        tr('Masonry unlocks stone. Found a city here to collect the toll on a signed River Fair route.','La albañilería permite extraer piedra. Funda una ciudad aquí para cobrar el peaje de la Feria del Río.')+
        (settler.moves?'':tr(' End the turn to recover movement.',' Termina el turno para recuperar movimiento.')),'')
    if(settler.target===f.inland)
      return prompt('site',tr('Walking inland','En camino al interior'),tr('End the turn to continue. The settler will stop at the inland site for your orders.','Termina el turno para continuar. El colono esperará allí tus órdenes.'),'')
    if(settler.tile!==f.harbor)
      return prompt('site',tr('Choose a site','Elige un lugar'),tr('The harbor has fish. Inland stone lies closer to the River Fair.','El puerto tiene pescado. La piedra del interior está más cerca de la Feria del Río.'),
        `<button data-focus="${f.inland}">${tr('Locate inland site','Ver sitio interior')}</button>`)
    return prompt('site',tr('Harbor or inland?','¿Puerto o interior?'),
      tr('Fish after Sailing here. Inland, get stone after Masonry and reach the fair sooner. Moving costs time.','Aquí podrás pescar con Navegación. En el interior tendrás piedra con Albañilería y llegarás antes a la feria. Moverte lleva tiempo.'),
      readyForOrders(settler)?action({type:'goto',unit:settler.id,tile:f.inland},tr('Walk inland','Ir al interior')):'')
  }
  const worker=mine.find(u=>u.kind==='worker'&&readyForOrders(u))
  if(worker&&(selected===null||selected===worker.id)&&!hidden.has('worker')&&v.turn<=6)
    return prompt('worker',tr('Delegate local work','Delegar el trabajo local'),tr('Your worker can improve nearby land as you learn new skills. Take control again at any time.','El trabajador puede mejorar los terrenos cercanos. Recupera el control cuando quieras.'),
      action({type:'auto',unit:worker.id},tr('Delegate to worker','Delegar al trabajador')))
  if(v.self.contacts.length)
    return v.trade?.route||v.trade?.cooldown?'':prompt('fair',tr('Your first neighbor','Tu primer vecino'),tr('Check World for agreements. Review the route and terms before you decide.','Consulta los acuerdos en Mundo. Revisa la ruta y las condiciones antes de decidir.'),
      '<button data-tab="world">'+tr('Review agreements','Revisar acuerdos')+'</button>')
  const scout=mine.find(u=>u.kind==='explorer')
  const locate=`<button data-focus="${f.crossing}">${tr('Locate River Fair','Ver Feria del Río')}</button>`
  if(scout&&scout.id===selected) {
    if(!readyForOrders(scout)) return ''
    return prompt('fair',tr('Meet at the River Fair','Encuentro en la Feria del Río'),tr('The crossing is public. Your explorer stops on contact.','El paso es público. Tu explorador se detiene al establecer contacto.'),locate)
  }
  if(selected!==null&&selected!==worker?.id) return ''
  return prompt('fair',tr('Meet at the River Fair','Encuentro en la Feria del Río'),tr('The crossing is public. Send an explorer there with Seek neighbors. It will stop on contact.','El paso es público. Envía un explorador con Buscar vecinos. Se detendrá al establecer contacto.'),
    scout&&readyForOrders(scout)?`<button data-unit="${scout.id}">${tr('Select explorer','Seleccionar explorador')}</button>`+locate:locate)
}
