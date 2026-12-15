// SPDX-License-Identifier: AGPL-3.0-only
// Dates are display preferences. Simulations always use turn numbers.
import { year, YEARS_PER_TURN } from './content.ts'
import { count, term } from './i18n.ts'
import { prefs } from './preferences.ts'

export const turnLabel=(turn:number)=>term('Turn')+' '+turn
export const turnDate=(turn:number)=>turnLabel(turn)+(prefs.calendar?' · '+year(turn):'')
export const displayDate=(turn:number)=>prefs.calendar?year(turn):turnLabel(turn)
export const duration=(n:number)=>count(n,'turn','turns','turno','turnos')+
  (prefs.calendar?' · '+count(n*YEARS_PER_TURN,'year','years','año','años'):'')
