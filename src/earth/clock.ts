// SPDX-License-Identifier: AGPL-3.0-only
import { tr } from './i18n.ts'
import type { TurnClock } from './types.ts'

export function pace(clock:TurnClock) {
  const turn=clock.minutes===1440?'24 h':clock.minutes===60?'1 h':'5 min'
  return turn+' + '+clock.graceMs/60_000+tr(' min grace',' min de cortesía')
}

export function remaining(clock:TurnClock,now:number) {
  if(clock.remainingMs!==undefined) return tr('Clock paused','Reloj en pausa')
  if(!clock.deadline) return pace(clock)
  const left=clock.deadline-now
  const seconds=Math.ceil((left>0?left:left+clock.graceMs)/1000)
  if(seconds<=0) return tr('Resolving turn…','Resolviendo el turno…')
  const time=seconds>=3600?Math.floor(seconds/3600)+'h '+Math.floor(seconds%3600/60)+'m':
    Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
  return (left>0?tr('Turn ','Turno '):tr('Grace ','Cortesía '))+time
}
