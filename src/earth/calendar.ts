// SPDX-License-Identifier: AGPL-3.0-only
// Dates are display preferences. Simulations always use turn numbers.
import { count, numberText, term, tr } from './i18n.ts'
import { prefs } from './preferences.ts'

// [turn, astronomical year] with 0 = 1 BC internally. Historical anchors
// are common to every civilization, regardless of research order or output.
const anchors=[
  [1,-9999],[21,-2999],[31,1],[41,1200],[51,1700],[61,1900],
  [71,1950],[81,1980],[101,2020]
] as const
function coordinate(turn:number) {
  for(let i=1;i<anchors.length;i++) {
    const [end,until]=anchors[i]
    if(turn>end) continue
    const [start,from]=anchors[i-1]
    return from+Math.floor((turn-start)*(until-from)/(end-start))
  }
  const [last,base]=anchors[anchors.length-1]
  return base+(turn-last)
}
function year(turn:number) {
  const date=coordinate(turn)
  return date<1?numberText(1-date)+tr(' BC',' a. C.'):numberText(date)+tr(' AD',' d. C.')
}
export const turnLabel=(turn:number)=>term('Turn')+' '+turn
export const turnDate=(turn:number)=>turnLabel(turn)+(prefs.calendar?' · '+year(turn):'')
export const displayDate=(turn:number)=>prefs.calendar?year(turn):turnLabel(turn)
export const duration=(n:number,start=1)=>count(n,'turn','turns','turno','turnos')+
  (prefs.calendar?' · '+count(coordinate(start+n)-coordinate(start),'year','years','año','años'):'')
