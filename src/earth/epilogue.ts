// SPDX-License-Identifier: AGPL-3.0-only
// This module operates entirely on a single seat's projected room. In particular,
// the replay never reads the live map, present borders, or other players' orders.
import { civs } from './content.ts'
import { hexCenter, neighbors, WIDTH } from './grid.ts'
import type { Memory } from './history.ts'
import { tr } from './i18n.ts'
import type { RoomSummary, View } from './types.ts'

export function campaignResult(v:View) {
  if(v.winner===null) return
  const winner=v.players[v.winner]
  const mars=v.milestones?.[v.winner]?.includes('colony')??v.reason.includes('Mars')
  return {won:v.winner===v.me,mars,leader:civs[winner.civ],id:winner.civ}
}

export function campaignStats(v:View) {
  const towns=v.cities.filter(c=>c.owner===v.me)
  const {founded,battles,defenses,captures,losses}=v.self
  return [
    [tr('Cities held','Ciudades bajo control'),towns.length],
    [tr('Population','Población'),towns.reduce((n,c)=>n+c.population,0)],
    [tr('Discoveries','Descubrimientos'),v.self.techs.length],
    [tr('Space projects','Proyectos espaciales'),v.self.projects.length],
    [tr('Mapped hexes','Hexágonos explorados'),v.explored.length],
    [tr('Treasury','Tesoro'),v.self.gold],
    [tr('Cities founded','Ciudades fundadas'),founded],
    // Older versions lacked some counters. Display only recorded totals.
    ...(battles===undefined?[]:[[tr('Attacks made','Ataques realizados'),battles] as const]),
    ...(defenses===undefined?[]:[[tr('Attacks received','Ataques recibidos'),defenses] as const]),
    ...(captures===undefined?[]:[[tr('Cities captured','Ciudades conquistadas'),captures] as const]),
    ...(losses===undefined?[]:[[tr('Cities lost','Ciudades perdidas'),losses] as const])
  ] as const
}

export function hallRecords(rooms:RoomSummary[],user:string|null) {
  if(!user) return []
  return rooms.flatMap(({code,title,status,turn,players,bots,result,difficulty,frontier,mapSeed})=>{
    const seat=players.find(p=>p.user===user)
    if(status!=='finished'||!seat||!Object.hasOwn(civs,seat.civ)) return []
    const victor=result&&Object.hasOwn(civs,result.civ)?result:undefined
    return [{code,title,turn,difficulty,frontier,mapSeed,bots,opponents:players.length+bots-1,
      self:seat.civ,victor,won:victor?.civ===seat.civ}]
  })
}

export const personalArchive=(v:View)=>(v.self.history??[]).filter(e=>e.audience===v.me&&e.turn<=v.turn)

type Place={name:string,held:boolean}
export function replayFrame(history:Memory[],index:number) {
  const places=new Map<number,Place>(),ground=new Map<number,string>()
  const event=history[index]
  for(const entry of history.slice(0,index+1)) {
    const {tile,kind,key,district}=entry
    if(tile===undefined||!entry.ground) continue
    ground.set(tile,entry.ground)
    if(district) neighbors(tile).forEach((n,i)=>{if(district[i]) ground.set(n,district[i])})
    // A unit loss on a city tile is not itself a transfer of the city.
    if(kind==='found'||kind==='capture'||(kind==='loss'&&key==='capture'))
      places.set(tile,{name:String(entry.params?.city??''),held:kind!=='loss'})
  }
  // An archive of exactly 384 entries may have a gap between the first 64
  // events and the rolling tail. Places reflect their last *recorded* state.
  return {event,places,ground,partial:history.length>=384&&index>=64}
}

// Unwrap at the largest unobserved longitude gap. A coastline that crosses
// the international date line should appear together in the replay camera.
export function replayCamera(tiles:number[]) {
  const columns=Array.from(new Set(tiles.map(t=>t%WIDTH))).sort((a,b)=>a-b)
  let origin=0,gap=0
  for(let i=0;i<columns.length;i++) {
    const next=columns[i+1]??columns[0]+WIDTH
    if(next-columns[i]>gap) {gap=next-columns[i];origin=next%WIDTH}
  }
  const position=(tile:number)=>{
    const {x,y}=hexCenter(tile)
    return {x:(x+(tile%WIDTH<origin?WIDTH:0))*32,y:y*16*Math.sqrt(3)}
  }
  const points=tiles.map(position)
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
  const left=Math.min(...xs),top=Math.min(...ys)
  const w=Math.max(...xs)-left,h=Math.max(...ys)-top
  return {position,bounds:tiles.length?[left-32,top-32,w+64,h+64].join(' '):'0 0 64 64'}
}
