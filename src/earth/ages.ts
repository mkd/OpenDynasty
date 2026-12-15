// SPDX-License-Identifier: AGPL-3.0-only
// The rules and the old save format have six eras. Civil architecture and
// discovery milestones distinguish eight ages without renumbering those eras.
import { tr } from './i18n.ts'

const ages = [
  ['First settlements','Primeros asentamientos',['farming','pottery','lore','stone','wheel']],
  ['Ancient world','Mundo antiguo',['writing','sailing','metal','law','geometry']],
  ['Medieval age','Edad Media',['academy','republic','engineering']],
  ['Renaissance','Renacimiento',['printing','navigation']],
  ['Industrial age','Era industrial',['steam','medicine','parliament','electricity','transport']],
  ['Modern age','Era moderna',['physics']],
  ['Information age','Era de la información',['computers','biology','flight']],
  ['Interplanetary age','Era interplanetaria',['robotics','fusion','ecology','mars']]
] as const
const byDiscovery=new Map<string,number>()
ages.forEach(([, ,ids],i)=>ids.forEach(id=>byDiscovery.set(id,i)))

type Scholar = {techs:readonly string[]}
export const techAge=(id:string)=>byDiscovery.get(id)??0
export function ageIndex(player:Scholar) {
  let index=0
  for(const id of player.techs) index=Math.max(index,techAge(id))
  return index
}
// This stable English key is saved by the authority. Never read a host
// language preference while producing a deterministic campaign record.
export const ageKey=(index:number)=>(ages[index]??ages[0])[0]
export function ageLabel(index:number) {
  const [en,es]=ages[index]??ages[0]
  return tr(en,es)
}
export const ageName=(player:Scholar)=>ageLabel(ageIndex(player))
// A rival's public era should never require reading its private research.
export const publicAge=(era:number)=>[0,1,2,4,5,7][era]??0
