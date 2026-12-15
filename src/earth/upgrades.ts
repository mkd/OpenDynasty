// SPDX-License-Identifier: AGPL-3.0-only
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

export function upgradeQuote(u:Unit,to:string,p:Empire,cities:City[]) {
  const cancelled=u.seeking?'Seek neighbors':u.stance??(u.asleep?'Rest':u.auto?'Automation':u.target!==null?'Go to':'')
  if(typeof to!=='string'||!isUnit(to)) return {price:0,problem:'Unknown unit.',cancelled}
  const city=cities.find(c=>c.owner===u.owner&&c.tile===u.tile)
  const price=Math.max(0,roster[to].cost-roster[u.kind].cost)*productionPrice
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
  return power+tr('Moves ','Movimientos ')+change(movement(u.kind,v.self),movement(to,v.self))+tr(' · Sight ',' · Visión ')+change(before.sight,after.sight)
}
