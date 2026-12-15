// SPDX-License-Identifier: AGPL-3.0-only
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

const labels:Record<string,string>={
  Settler:'Colono',Worker:'Trabajador',Explorer:'Explorador',Warrior:'Guerrero',Archer:'Arquero',
  Granary:'Granero',Library:'Biblioteca',Walls:'Murallas',Market:'Mercado',Factory:'Fábrica',
  farm:'granja',road:'camino',mine:'mina',peace:'paz',war:'guerra',allied:'alianza',
  Agriculture:'Agricultura',Masonry:'Albañilería',Pottery:'Alfarería',Sailing:'Navegación',Writing:'Escritura',
  'Oral traditions':'Tradiciones orales','The wheel':'La rueda'
}
// Only pass authored game vocabulary here. City names and other free text
// must remain literal even when a player names their capital "Library".
export function term(text:string) {
  return active==='es'&&Object.hasOwn(labels,text)?labels[text]:text
}
const terms=new Set(['unit','item','tech','effect','work','task','relation','policy','faith','region'])
export function newsText(event:Pick<News,'key'|'params'|'text'>) {
  const {key,params,text}=event
  if(active==='en'||!key||!Object.hasOwn(messages,key)||!params) return text
  const template=messages[key as keyof typeof messages][1]
  const values:Record<string,string|number>={}
  for(const [,name] of template.matchAll(/\{(\w+)\}/g)) {
    if(!Object.hasOwn(params,name)) return text
    const arg=params[name]
    values[name]=typeof arg==='number'?numberText(arg):terms.has(name)?term(arg):arg
  }
  return interpolate(template,values)
}
