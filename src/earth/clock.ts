// SPDX-License-Identifier: AGPL-3.0-only
import { tr } from './i18n.ts'
import type { TurnClock } from './types.ts'

export const timerLabel=()=>tr('Time per turn','Tiempo por turno')
export const timerOption=(minutes:number)=>minutes===1440?tr('24 hours','24 horas'):
  minutes===60?tr('1 hour','1 hora'):minutes===5?tr('5 minutes','5 minutos'):tr('Unlimited','Sin límite')

export function timerHint(minutes:number) {
  if(!minutes) return tr('Wait for everyone to end the turn.','El turno termina cuando todos pulsen Fin del turno.')
  const extra=minutes===5?1:5
  return tr('Shared timer. After '+extra+' extra min, the turn ends for everyone.',
    'Tras '+extra+' min de cortesía, el turno termina para todos.')
}
export function timerPicker(minutes:number) {
  const options=[0,5,60,1440].map(n=>'<option value="'+n+'"'+(n===minutes?' selected':'')+'>'+timerOption(n)+'</option>')
  return '<div class="turn-limit"><label class="pace">'+timerLabel()+
    '<select aria-describedby="timer-hint" id="clock-minutes">'+options.join('')+'</select></label>'+
    '<small id="timer-hint" aria-live="polite">'+timerHint(minutes)+'</small></div>'
}
export function pace(clock:TurnClock) {
  const turn=clock.minutes===1440?'24 h':clock.minutes===60?'1 h':'5 min'
  return turn+' + '+clock.graceMs/60_000+tr(' min extra',' min de cortesía')
}

export function inExtraTime(clock:TurnClock,now:number) {
  return clock.remainingMs===undefined && clock.deadline!==undefined && now>=clock.deadline && now<clock.deadline+clock.graceMs
}

export function remaining(clock:TurnClock,now:number) {
  if(clock.remainingMs!==undefined) return tr('Timer paused','Tiempo en pausa')
  if(!clock.deadline) return pace(clock)
  const left=clock.deadline-now
  const seconds=Math.ceil((left>0?left:left+clock.graceMs)/1000)
  if(seconds<=0) return tr('Next turn…','Siguiente turno…')
  const time=seconds>=3600?Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m':
    Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
  return (left>0?tr('Time left ','Quedan '):tr('Extra time ','Prórroga '))+time
}
