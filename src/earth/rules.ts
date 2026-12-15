// SPDX-License-Identifier: AGPL-3.0-only
import { infrastructure } from './infrastructure.ts'
import { addCharterYield } from './charter.ts'
// This module is shared by the server, order previews and bot decisions.
import { roster, isUnit } from './roster.ts'
import { civs, production, projects, techs, prerequisites, type Program } from './content.ts'
import { radius, neighbors, distance, land, terrain, riverTiles as river } from './geography.ts'
import { improvementClaims } from './claims.ts'
import { cityResources } from './resources.ts'
import type {City, Empire, Improvement, Kind, Unit, Yield} from './types.ts'

export { radius }
export function movement(kind:Kind,p:Pick<Empire,'techs'>) {
  return roster[kind].moves+Number(p.techs.includes('engineering'))+Number(p.techs.includes('transport'))
}
function navigableWater(tile:number,p:Empire) {
  return terrain[tile]==='coast'||(terrain[tile]==='ocean' && p.techs.includes('navigation'))
}
export function passable(tile:number,p:Empire,kind?:Kind) {
  if(!terrain[tile]) return false
  if(kind && roster[kind].domain==='air') return true
  if(kind && roster[kind].domain==='sea') return navigableWater(tile,p)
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
export function improveError(tile:number,id:Improvement,cities:City[],owner:number,player:Empire,improvements:Record<number,Improvement>,claims?:Record<number,number>) {
  const required = {farm:'farming',mine:'stone',road:'wheel'}[id]
  if(!player.techs.includes(required)) return 'Requires '+techs[required].name
  if(!land(tile)) return 'Requires land'
  if(improvements[tile]===id) return 'Already here'
  if(id==='farm' && ['desert','tundra','mountains'].includes(terrain[tile])) return 'Unsuitable terrain'
  if(!cities.some(c=>c.owner===owner && distance(c.tile,tile)<=2)) return 'Work within two hexes of your city'
  if(cities.some(c=>distance(c.tile,tile)<=1 && c.owner!==owner)) return 'Foreign territory'
  if(player.modern&&!(claims??improvementClaims(cities,owner))[tile]) return 'Outside your working border'
  return ''
}
export function cost(tech:string) {
  const t=techs[tech]
  return Math.round(t.cost*[1,1.5,2.8,4.7,6,9][t.era])
}
// A coastal city is already a port. A river, an ice sheet or a second-ring
// water resource cannot provide a legal first step out of a city.
export function shipSiteError(tile:number,p:Empire) {
  const ring=neighbors(tile)
  if(ring.some(t=>navigableWater(t,p))) return ''
  return ring.some(t=>terrain[t]==='ocean')?'Requires Ocean navigation':'No adjacent water for a harbor'
}
export function buildError(city:City,id:string,p:Empire,cities:City[]) {
  if(id==='governor'||id==='research') return ''
  const item=production[id]
  if(!Object.hasOwn(production,id)) return 'Unknown production'
  if(item.requires&&!p.techs.includes(item.requires)) return 'Requires '+techs[item.requires].name
  if(isUnit(id) && roster[id].domain==='sea') {
    if(!p.techs.includes('sailing')) return 'Requires Sailing'
    const site=shipSiteError(city.tile,p)
    if(site) return site
  }
  if(city.buildings.includes(id)||p.projects.includes(id)) return 'Complete'
  if(item.category==='project' && cities.some(c=>c.owner===city.owner && c.id!==city.id && (c.building===id||p.modern&&c.queue?.includes(id)))) return 'Under construction elsewhere'
  if(id==='colony') {
    const missing=projects.filter(key=>key!=='colony'&&!p.projects.includes(key))
    if(missing.length) return 'Finish '+new Intl.ListFormat('en').format(missing.map(key=>production[key].name))+' first'
  }
  return ''
}
const priorities={
  growth:['granary','shrine','market','library','university','factory','institute','walls'],
  learning:['library','university','institute','granary','factory','market','shrine','walls'],
  industry:['factory','market','walls','granary','library','university','institute','shrine']
}
export function governor(city:City,p:Empire) {
  const order=p.modern?priorities[city.mandate??'learning']:
    ['library','granary','university','factory','institute','market','shrine','walls']
  return order.find(id=>!buildError(city,id,p,[])) ?? 'research'
}
export function currentBuild(city:City,p:Empire) {
  return city.building==='governor'?governor(city,p):city.building
}
export const productionPrice=3
/** Null means the order cannot be funded. Zero means production is complete. */
export function rushCost(city:City,key:string) {
  const item=production[key]
  if(!Object.hasOwn(production,key)||item.category==='project') return null
  return Math.max(0,item.cost-city.production)*productionPrice
}
export function cityIncome(c:City,p:Empire,improvements:Record<number,Improvement>,claims?:Record<number,number>):Yield {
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
  for(const i of radius(c.tile,2)) if(improvements[i]&&(!claims||claims[i]===c.id)) counts[improvements[i]]++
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
  if(p.modern) addCharterYield(out,c,p)
  if(p.living&&counts.road) {
    const network=infrastructure(c,p,improvements,claims)
    out.production+=network.production
    out.gold+=network.gold
    out.science+=network.science
  }
  if(p.government==='planned') out.production=Math.ceil(out.production*1.4)
  if(currentBuild(c,p)==='research') out.science+=Math.ceil(out.production/2)
  if(p.government==='democracy') out.science=Math.ceil(out.science*1.35)
  return out
}
export function growth(c:City) { return 12+6*c.population }
type Development=Pick<Empire,'techs'|'era'|'government'>
// A design's ratings include permanent empire bonuses only. Its full
// movement allowance is independent of moves already spent this turn.
export function unitRatings(kind:Kind,p?:Development) {
  const model=roster[kind]
  const veteran=kind==='warrior'&&p?p.era*2+(p.techs.includes('metal')?3:0):0
  const bonus=veteran+(model.combat&&p?.government==='monarchy'?2:0)
  return {attack:model.attack+bonus,defense:model.defense+bonus,moves:p?movement(kind,p):model.moves}
}
export function strength(unit:Pick<Unit,'kind'>,p:Development) {
  return unitRatings(unit.kind,p).defense
}
export function cityAttackBonus(kind:Kind) {
  return roster[kind].skill==='siege'?6:0
}
export function attackAt(kind:Kind,p:Development,againstGarrison:boolean) {
  return unitRatings(kind,p).attack+(againstGarrison?cityAttackBonus(kind):0)
}
function defensiveBonuses(u:Unit,all:Unit[]) {
  const skill=roster[u.kind].skill
  const fort=u.stance==='fortified'?Math.ceil(roster[u.kind].power*.35)+(skill==='guard'?4:0):0
  const terrainBonus=skill==='terrain' && ['forest','hills','mountains'].includes(terrain[u.tile])?4:0
  let support=0
  for(const a of all) {
    if(a.owner!==u.owner || a.id===u.id || distance(a.tile,u.tile)>1) continue
    const helper=roster[a.kind].skill
    if(helper==='rally') support=Math.max(support,3)
    if(helper==='patrol'&&!land(u.tile)) support=4
  }
  return {fort,terrainBonus,support,total:fort+terrainBonus+support}
}
export function localDefense(u:Unit,all:Unit[]) {
  return defensiveBonuses(u,all).total
}
// Take the same unit and city into account for the HUD and for combat.
export function fieldRatings(u:Unit,p:Empire,all:Unit[],home?:City) {
  const base=unitRatings(u.kind,p)
  const {fort,terrainBonus,support,total}=defensiveBonuses(u,all)
  const city=home&&home.owner===u.owner&&home.tile===u.tile?cityDefense(home,p):0
  return {...base,defense:base.defense+total+city,bonuses:{fort,terrain:terrainBonus,support,city}}
}
export function atWar(relation:string) {return relation==='war'||relation.startsWith('truce')}
export function canFortify(u:Unit) {
  const item=roster[u.kind]
  return item.combat && item.domain!=='air' && (item.domain==='sea'||land(u.tile))
}
export function cityDefense(city:City,p:Empire) {
  return cityResources(city,p).defense+(city.buildings.includes('walls')?5:0)
}
// Walk the project prerequisites once, counting shared discoveries only once.
function required(program:Program) {
  const set=new Set(projects.map(id=>production[id].requires))
  for(const id of set) for(const need of prerequisites(id,program)) set.add(need)
  return set
}
const goals={transport:required('transport'),consortium:required('consortium')}
export function progress(p:Empire) {
  const marsTechs=goals[p.program??'transport']
  const known=p.techs.filter(id=>marsTechs.has(id)).length
  return Math.round(75*known/marsTechs.size + 25*p.projects.length/projects.length)
}
// The last human's elimination uses the original score, including optional civics.
export function inheritanceScore(p:Empire) {
  return Math.round(75*p.techs.length/Object.keys(techs).length + 25*p.projects.length/projects.length)
}
export function availableMoves(u:Unit,p:Empire,units:Unit[],cities:City[],relations:string[],improvements:Record<number,Improvement>) {
  return neighbors(u.tile).filter(tile=>{
    const meta=roster[u.kind]
    const harbor=meta.domain==='sea'&&cities.some(c=>c.tile===tile&&c.owner===u.owner)
    if((!harbor && !passable(tile,p,u.kind))||moveCost(u.tile,tile,improvements)>u.moves) return false
    const occupants=[...units,...cities].filter(x=>x.tile===tile&&x.owner!==u.owner)
    if(!occupants.length) return true
    if(meta.domain==='air'&&!occupants.some(other=>'kind' in other)) return false
    return meta.combat && occupants.every(other=>atWar(relations[other.owner]))
  })
}
