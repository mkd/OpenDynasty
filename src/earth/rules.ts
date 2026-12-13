// SPDX-License-Identifier: AGPL-3.0-only
// This module is shared by the server, order previews and bot decisions.
import { civs, production, projects, techs } from './content.ts'
import { radius, neighbors, distance, land, terrain, rivers } from './geography.ts'
import { cityResources } from './resources.ts'
import type {City, Empire, Improvement, Kind, Unit, Yield} from './types.ts'

const river = new Set(rivers)
export { radius }
export function movement(kind:Kind,p:Empire) {
  return (kind==='explorer'?3:kind==='settler'?1:2)+Number(p.techs.includes('engineering'))+Number(p.techs.includes('transport'))
}
export function passable(tile:number,p:Empire) {
  if (land(tile)) return true
  return terrain[tile]==='coast' ? p.techs.includes('sailing') : terrain[tile]==='ocean' && p.techs.includes('navigation')
}
export function moveCost(from:number,to:number,improvements:Record<number,Improvement>) {
  return improvements[from]==='road' && improvements[to]==='road' ? .5 : 1
}
export function siteError(tile:number,cities:City[]) {
  if(!land(tile)||terrain[tile]==='mountains') return 'Settle on open land below the mountains.'
  if(cities.some(c=>distance(c.tile,tile)<3)) return 'Found cities at least three hexes apart.'
  return ''
}
export function improveError(tile:number,id:Improvement,cities:City[],owner:number,player:Empire,improvements:Record<number,Improvement>) {
  const required = {farm:'farming',mine:'stone',road:'wheel'}[id]
  if(!player.techs.includes(required)) return 'Requires '+techs[required].name
  if(!land(tile)) return 'Requires land'
  if(improvements[tile]===id) return 'Already here'
  if(id==='farm' && ['desert','tundra','mountains'].includes(terrain[tile])) return 'Unsuitable terrain'
  if(!cities.some(c=>c.owner===owner && distance(c.tile,tile)<=2)) return 'Work within two hexes of your city'
  if(cities.some(c=>distance(c.tile,tile)<=1 && c.owner!==owner)) return 'Foreign territory'
  return ''
}
export function cost(tech:string) {
  const t=techs[tech]
  return Math.round(t.cost*[1,1.5,2.8,4.7,6,9][t.era])
}
export function buildError(city:City,id:string,p:Empire,cities:City[]) {
  if(id==='governor'||id==='research') return ''
  const item=production[id]
  if(!Object.hasOwn(production,id)) return 'Unknown production'
  if(item.requires&&!p.techs.includes(item.requires)) return 'Requires '+techs[item.requires].name
  if(city.buildings.includes(id)||p.projects.includes(id)) return 'Complete'
  if(item.category==='project' && cities.some(c=>c.owner===city.owner && c.id!==city.id && c.building===id)) return 'Under construction elsewhere'
  if(id==='colony'&&!projects.slice(0,3).every(key=>p.projects.includes(key))) return 'Finish the shipyard, core and habitat first'
  return ''
}
export function governor(city:City,p:Empire) {
  return ['library','granary','university','factory','institute','market','shrine','walls'].find(id=>!buildError(city,id,p,[])) ?? 'research'
}
export function currentBuild(city:City,p:Empire) {
  return city.building==='governor'?governor(city,p):city.building
}
export function cityIncome(c:City,p:Empire,improvements:Record<number,Improvement>):Yield {
  const has=(name:string)=>Number(c.buildings.includes(name))
  const learned=(id:string)=>Number(p.techs.includes(id))
  const environment=terrain[c.tile]
  const out:Yield = {
    food:1+Number(['plains','grass','jungle'].includes(environment))+Number(river.has(c.tile))+2*has('granary')+2*learned('medicine'),
    production:2+Math.floor(c.population/3)+Number(['forest','hills'].includes(environment))+
      has('factory')*(5+3*learned('electricity')+5*learned('robotics')),
    science:1+Math.ceil(c.population/2)+has('library')*(4+2*learned('printing'))+7*has('university')+
      10*has('institute')+4*learned('computers'),
    gold:1+learned('pottery')+has('market')*(4+4*learned('transport')),
    faith:1+3*has('shrine')
  }
  out[civs[p.civ].gift]++
  const local=cityResources(c,p)
  out.food+=local.food
  out.production+=local.production
  out.gold+=local.gold
  const counts={farm:0,mine:0,road:0}
  for(const i of radius(c.tile,2)) if(improvements[i]) counts[improvements[i]]++
  out.food+=Math.min(counts.farm,c.population)*2
  out.production+=Math.min(counts.mine,c.population)*(1+learned('geometry'))
  out.gold+=Math.min(counts.road,c.population)
  if(p.government==='clan') out.food++
  if(p.government==='monarchy') out.production+=2
  if(p.government==='republic'){out.science+=2;out.gold+=2}
  if(p.religion==='River Covenant') out.food+=2
  if(p.religion==='Keepers of the Flame') out.production+=2
  if(p.religion==='The Open Sky') out.science+=2
  if(p.religion==='Path of the Sun') out.gold+=3
  if(p.government==='planned') out.production=Math.ceil(out.production*1.4)
  if(currentBuild(c,p)==='research') out.science+=Math.ceil(out.production/2)
  if(p.government==='democracy') out.science=Math.ceil(out.science*1.35)
  return out
}
export function growth(c:City) { return 12+6*c.population }
export function strength(unit:Unit,p:Empire) {
  return unit.kind==='warrior' ? 8+3*Number(p.techs.includes('metal'))+2*Number(p.government==='monarchy')+p.era*2 :
    unit.kind==='explorer'?3:1
}
export function cityDefense(city:City,p:Empire) {
  return cityResources(city,p).defense+(city.buildings.includes('walls')?5:0)
}
export function progress(p:Empire) {
  const all=Object.keys(techs)
  return Math.round(75*p.techs.length/all.length + 25*p.projects.length/projects.length)
}
export function availableMoves(u:Unit,p:Empire,units:Unit[],cities:City[],relations:string[],improvements:Record<number,Improvement>) {
  return neighbors(u.tile).filter(tile=>{
    if(!passable(tile,p)||moveCost(u.tile,tile,improvements)>u.moves) return false
    const occupants=[...units,...cities].filter(x=>x.tile===tile&&x.owner!==u.owner)
    return occupants.every(other=>(relations[other.owner]==='war'||relations[other.owner].startsWith('truce')) && u.kind==='warrior')
  })
}
