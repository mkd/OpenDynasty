// SPDX-License-Identifier: AGPL-3.0-only
import { es } from './es.ts'
import { messages, interpolate } from './messages.ts'
import { readPref, writePref } from './preferences.ts'
import type { News } from './types.ts'

export type Language='en'|'es'
let active:Language=readPref('language')==='es'?'es':'en'
export const language=()=>active
export const tr=(english:string,spanish:string)=>active==='es'?spanish:english
export function setLanguage(next:Language) {
  active=next
  writePref('language',next)
  if(typeof document!=='undefined') document.documentElement.lang=next
}

const numbers={en:new Intl.NumberFormat('en-US'),es:new Intl.NumberFormat('es-ES')}
const plurals={en:new Intl.PluralRules('en-US'),es:new Intl.PluralRules('es-ES')}
export const numberText=(n:number)=>numbers[active].format(n)
export function count(n:number,enOne:string,enMany:string,esOne:string,esMany:string) {
  const one=plurals[active].select(n)==='one'
  return numberText(n)+' '+(one?tr(enOne,esOne):tr(enMany,esMany))
}

// Only pass authored game vocabulary here. City names and other free text
// must remain literal even when a player names their capital "Library".
export function term(text:string):string {
  if(active==='en') return text
  if(Object.hasOwn(es,text)) return es[text]
  // Production and improvement rules share short technology requirements.
  if(text.startsWith('Requires ')) {
    const tech=text.slice('Requires '.length)
    if(Object.hasOwn(es,tech)) return 'Requiere '+es[tech]
  }
  const missing=/^Finish (.+) first$/.exec(text)
  if(missing) {
    const names=missing[1].split(/, (?:and )?| and /)
    if(names.every(n=>Object.hasOwn(es,n))) return 'Completa primero '+new Intl.ListFormat('es').format(names.map(n=>es[n]))
  }
  const cooldown=/^Wait until turn (\d+) (to negotiate|before another diplomatic offer)\.$/.exec(text)
  if(cooldown) return 'Espera al turno '+cooldown[1]+(cooldown[2]==='to negotiate'?' para negociar.':' para proponer otro acuerdo diplomático.')
  const shortfall=/^(?:Need|You need) (\d+) more gold\.$/.exec(text)
  if(shortfall) return 'Faltan '+shortfall[1]+' de oro.'
  const payout=/^Earn (\d+) (gold|science)(?: and (\d+) faith)? and retire this unit\.$/.exec(text)
  if(payout) return 'Gana '+payout[1]+' de '+term(payout[2])+(payout[3]?' y '+payout[3]+' de fe':'')+' y retira esta unidad.'
  return text
}
const terms=new Set(['civ','unit','item','tech','effect','work','task','relation','policy','faith','region','path','era','reason','cargo'])
// Keep stored reports and replay hashes intact. Only the displayed wording
// changes, with the original text as fallback for older unstructured saves.
const shortReports:Partial<Record<keyof typeof messages,readonly [string,string]>>={
  funded:['{city} bought {item}.','{city} compró {item}.'],
  finalRace:['{civ} finished all 3 orbital projects. A Mars colony can win the race.','{civ} completó los 3 proyectos orbitales. Colonizar Marte puede dar la victoria.'],
  workerBlocked:['No work in reach. Move closer to a city or change orders.','Sin tareas al alcance. Acércate a una ciudad o cambia la orden.'],
  warehouse:['Depot built. +2 gold per harvest on this route.','Almacén construido. +2 de oro por cosecha en esta ruta.'],
  festival:['{city} celebrates. Growth next harvest.','Fiesta en {city}. Crece en la próxima cosecha.'],
  decline:['Passage declined. Try again on turn {turn}.','Paso rechazado. Vuelve a negociar en el turno {turn}.'],
  closed:['River Fair closed. Take a detour or renew to resume payments.','Feria del Río cerrada. Toma un desvío o renueva para volver a cobrar.']
}
export function newsText(event:Pick<News,'key'|'params'|'text'>) {
  const {key,params,text}=event
  if(!key||!Object.hasOwn(messages,key)||!params) return text
  const id=key as keyof typeof messages
  const brief=shortReports[id]
  if(active==='en'&&!brief) return text
  const template=(brief??messages[id])[active==='en'?0:1]
  const values:Record<string,string|number>={}
  for(const [,name] of template.matchAll(/\{(\w+)\}/g)) {
    if(!Object.hasOwn(params,name)) return text
    const arg=params[name]
    if(active==='en') values[name]=arg
    else if(typeof arg==='number') values[name]=numberText(arg)
    else if(name==='name'&&params.authored===1&&(key==='tradition'||key==='traditionRename')) values[name]=term(arg)
    else if(name==='items'&&key==='queueBatch') {
      // Only production names and rule explanations appear in this field.
      values[name]=arg.replace(/([^(),]+?) \(([^()]+)\)/g,(_,item:string,reason:string)=>
        (item.startsWith(' ')?' ':'')+term(item.trim())+' ('+term(reason)+')')
    }
    else if(name==='outcome'||name==='damage') values[name]=arg.replace(' retired',' retirado').replace(' HP',' PS').replace(' (lost)',' (baja)')
    else values[name]=terms.has(name)?term(arg):arg
  }
  return interpolate(template,values)
}
