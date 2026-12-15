// SPDX-License-Identifier: AGPL-3.0-only
import { techAge } from './ages.ts'
import { tr } from './i18n.ts'
import { isUnit, kinds, roster } from './roster.ts'
import { buildError, movement, productionPrice, strength } from './rules.ts'
import type { City, Empire, Kind, Unit, View } from './types.ts'

function mismatch(from:Kind,to:Kind) {
  const a=roster[from],b=roster[to]
  if(a.domain!==b.domain) return 'Choose the same movement domain.'
  if(a.skill==='strike'||b.skill==='strike'||a.combat!==b.combat||(!b.combat&&a.skill!==b.skill))
    return 'Choose a compatible role.'
  if(b.cost<=a.cost||b.power<=a.power&&b.moves<=a.moves&&b.sight<=a.sight)
    return 'Choose a higher tier with an improved ability.'
  return ''
}

// Keep a cheaper design available. Only a strictly better design in the
// same role and domain can supersede it. Respect veteran bonuses as well
// as the ordinary card stats so the suggestion cannot reduce strength.
function refitSavings(from:Kind,to:Kind,p:Empire) {
  const a=roster[from],b=roster[to]
  if(!p.living||a.skill!==b.skill||mismatch(from,to)||
    techAge(b.requires)<techAge(a.requires)+2||a.moves>b.moves||a.sight>b.sight) return 0
  const oldPower=strength({kind:from},p),newPower=strength({kind:to},p)
  if(newPower<oldPower||newPower===oldPower&&a.moves===b.moves&&a.sight===b.sight) return 0
  return b.cost-a.cost
}

// Limit the search to positively identified successors, newest first.
// A city must actually be able to train the proposed unit.
const successors=new Map(kinds.map(kind=>[kind,kinds
  .filter(next=>roster[next].skill===roster[kind].skill&&!mismatch(kind,next))
  .sort((a,b)=>techAge(roster[b].requires)-techAge(roster[a].requires)||roster[a].cost-roster[b].cost)]))
export function successor(v:View,c:City,kind:Kind) {
  if(!v.self.living||c.owner!==v.me) return
  return successors.get(kind)?.find(next=>refitSavings(kind,next,v.self)&&!buildError(c,next,v.self,v.cities))
}

export function upgradeQuote(u:Unit,to:string,p:Empire,cities:City[]) {
  const cancelled=u.seeking?'Seek neighbors':u.stance??(u.asleep?'Rest':u.auto?'Automation':u.target!==null?'Go to':'')
  if(typeof to!=='string'||!isUnit(to)) return {price:0,problem:'Unknown unit.',cancelled}
  const city=cities.find(c=>c.owner===u.owner&&c.tile===u.tile)
  const price=Math.max(0,roster[to].cost-roster[u.kind].cost)*productionPrice-refitSavings(u.kind,to,p)
  const problem=!p.modern?'Upgrades require a new campaign.':mismatch(u.kind,to)||
    (!city?'Enter a friendly city.':buildError(city,to,p,cities))||
    (u.moves<=0?'Movement spent.':p.gold<price?'Need '+(price-p.gold)+' more gold.':'')
  return {price,problem,cancelled}
}

// Stable ordering keeps the most affordable available replacements first.
export function alternatives(v:View,u:Unit) {
  if(!v.modern||u.owner!==v.me) return []
  return kinds.filter(k=>!mismatch(u.kind,k)).map(kind=>({kind,...upgradeQuote(u,kind,v.self,v.cities)}))
    .sort((a,b)=>Number(!!a.problem)-Number(!!b.problem)||a.price-b.price)
}
export function comparison(v:View,u:Unit,to:Kind) {
  const before=roster[u.kind],after=roster[to]
  const change=(x:number,y:number)=>x===y?String(x):x+' → '+y
  const power=after.combat?tr('Strength ','Fuerza ')+change(strength(u,v.self),strength({...u,kind:to},v.self))+' · ':''
  const saved=refitSavings(u.kind,to,v.self)
  const refit=saved?tr('Same role · Save '+saved+' gold','Misma función · Ahorras '+saved+' de oro')+'<br>':''
  return refit+power+tr('Moves ','Movimientos ')+change(movement(u.kind,v.self),movement(to,v.self))+tr(' · Sight ',' · Visión ')+change(before.sight,after.sight)
}
