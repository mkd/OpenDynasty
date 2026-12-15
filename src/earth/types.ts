// SPDX-License-Identifier: AGPL-3.0-only
import type { Memory } from './history.ts'
import type { CivicOrder, Heritage } from './charter.ts'
import type { Program } from './content.ts'
import type { Exchange, CommerceCommand, Partnership } from './commerce.ts'
import type { Trade } from './trade.ts'
import type { Kind } from './roster.ts'
export type { Kind } from './roster.ts'
export const MAX_PLAYERS=16
export const difficulties=['easy','normal','hard'] as const
export type Difficulty=typeof difficulties[number]
export function validDifficulty(value:unknown):value is Difficulty {
  return difficulties.some(level=>level===value)
}
export type Improvement = 'farm' | 'mine' | 'road'
export type Unit = {
  job?:{tile:number,choice:Improvement},
  id:number, owner:number, kind:Kind, tile:number, moves:number, hp:number,
  auto:boolean, target:number|null, asleep:boolean, trained?:number, seeking?:true, trail?:number[],
  stance?:'fortifying'|'fortified'|'sentry'|'recover',
  task?:'farm'|'mine'|'road'|'clash'|'repair'|'wait', origin?:number
}
export type Mandate='growth'|'learning'|'industry'
export type Plan={name:string,items:string[]}
export type City = {
  mandate?:Mandate, queue?:string[], pin?:number,
  id:number, owner:number, founder:number, tile:number, name:string, population:number,
  food:number, production:number, purchased?:number, building:string, buildings:string[], founded:number
}
export type EventKind = 'report' | 'arrival' | 'blocked' | 'recruit' | 'found' | 'discovery' | 'build'
  | 'battle' | 'defend' | 'capture' | 'loss' | 'contact' | 'trade' | 'diplomacy'
// Archives created before 0.9 retain their original unnumbered reports.
export type News = {
  turn:number, text:string, tile?:number, key?:string, params?:Record<string,string|number>,
  id?:number, audience?:number, kind?:EventKind, unit?:number
}
export type Leader = {
  civ:string, bot:boolean, ready:boolean, eliminated:boolean, era:number,
  government:string, religion:string, progress:number
}
export type Empire = Leader & {
  modern?:true, living?:true, cooling?:Record<number,number>,
  history?:Memory[],
  heritage?:Heritage, patron?:number, nextAssembly?:number,
  plans?:Plan[], program?:Program,
  gold:number, faith:number, goal:string, techs:string[], science:number,
  projects:string[], news:News[], founded:number, explored:number[], contacts:number[],
  objective?:import('./strategy.ts').Objective,
  expeditions?:import('./specialists.ts').Expeditions,
  policyTurn:number, battles?:number, defenses?:number, captures?:number, losses?:number
}
export type Frontier = { crossing:number, harbor:number, inland:number }
export type Game = {
  exchanges?:Exchange[],
  rulesVersion?:'classic-v1'|'frontier-v1'|'classic-v2'|'frontier-v2'|'classic-v3'|'frontier-v3', mapVersion?:'earth-hex-4'|'new-world-v1',
  modern?:true, frontier?:Frontier, trade?:Trade,
  mapSeed?:number, difficulty?:Difficulty,
  version:2, hex?:true, turn:number, winner:number|null, reason:string, players:Empire[], cities:City[], units:Unit[],
  improvements:Record<number,Improvement>, relations:string[][], nextId:number
}
export type Yield = {food:number, production:number, science:number, gold:number, faith:number}
export type View = {
  milestones?:string[][], exchanges?:Exchange[], partnership?:Partnership,
  claims?:Record<number,number>,
  modern?:true, frontier?:Frontier, trade?:Trade,
  mapSeed?:number, difficulty?:Difficulty,
  me:number, turn:number, winner:number|null, reason:string, players:Leader[],
  self:Empire, cities:City[], units:Unit[], improvements:Record<number,Improvement>,
  visible:number[], explored:number[], relations:string[], income:Yield, yields:Record<number,Yield>
}
export type Command = CivicOrder | CommerceCommand
 | {type:'end'|'retire'}
 | {type:'sentry'|'fortify'|'recover'|'wait'|'mission',unit:number}
 | {type:'upgrade',unit:number,choice:Kind}
 | {type:'seek',unit:number}
 | {type:'move'|'goto',unit:number,tile:number}
 | {type:'found',unit:number,name?:string}
 | {type:'rename',city:number,name:string}
 | {type:'sleep'|'wake'|'auto',unit:number}
 | {type:'improve',unit:number,choice:Improvement}
 | {type:'pin',city:number,tile:number|null}
 | {type:'mandate',city:number,choice:Mandate}
 | {type:'queue',city:number,choice:string}
 | {type:'dequeue',city:number,index:number}
 | {type:'savePlan',city:number,name:string}
 | {type:'forgetPlan',name:string}
 | {type:'applyPlan',cities:number[],items:string[]}
 | {type:'build',city:number,choice:string}
 | {type:'rush'|'festival',city:number}
 | {type:'program',choice:Program}
 | {type:'research'|'government'|'religion',choice:string}
 | {type:'trade',choice:'offer',toll:1|2}
 | {type:'trade',choice:'accept'|'decline'|'counter'|'close'|'reroute'}
 | {type:'diplomacy',player:number,choice:'war'|'offer'|'accept'|'decline'|'cancel'}
export type TurnClock = {minutes:number,graceMs:number,deadline?:number,remainingMs?:number}
export type RoomSummary = {
  title?:string,
  result?:{civ:string,route:'mars'|'earth'},
  clock?:TurnClock,
  frontier?:true,
  mapSeed?:number, difficulty?:Difficulty,
  code:string,host:string,players:{user:string,civ:string,displayName?:string}[],bots:number,revision:number,
  turn:number,status:'lobby'|'active'|'finished'
}
export type Room = RoomSummary & { view:View|null, viewToken?:string }
