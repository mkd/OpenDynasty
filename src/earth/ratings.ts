// SPDX-License-Identifier: AGPL-3.0-only
import { tr,term } from './i18n.ts'
import { roster,skills } from './roster.ts'
import { cityAttackBonus,fieldRatings,unitRatings } from './rules.ts'
import type { Kind,Unit,View } from './types.ts'

type Stats=ReturnType<typeof unitRatings>
export const ratingKey=()=>tr('Attack / Defense / Moves','Ataque / Defensa / Movimientos')
export function triplet(stats:Stats) {
  return [stats.attack,stats.defense,stats.moves].join('/')
}
export function readRatings(stats:Stats) {
  return tr('Attack ','Ataque ')+stats.attack+tr(', defense ',', defensa ')+stats.defense+
    tr(', moves per turn ',', movimientos por turno ')+stats.moves
}
export function ratingBadge(stats:Stats) {
  const spoken=readRatings(stats)
  return '<strong class="unit-rating" role="img" aria-label="'+spoken+'" title="'+spoken+'">'+triplet(stats)+'</strong>'
}
export function capabilities(kind:Kind) {
  const model=roster[kind]
  return tr('Sight ','Visión ')+model.sight+' · '+term(skills[model.skill])
}
export function designDetails(kind:Kind,stats?:Stats) {
  const title=(stats?'':'Base · ')+ratingKey()
  return title+' '+triplet(stats??unitRatings(kind))+' · '+capabilities(kind)
}

// The server redacts rival technology, orders and garrison buildings.
// Rival cards always show unmodified design values, including in archives.
export function currentRatings(v:View,u:Unit):Stats|ReturnType<typeof fieldRatings> {
  if(u.owner!==v.me) return unitRatings(u.kind)
  const home=v.cities.find(c=>c.owner===v.me&&c.tile===u.tile)
  return fieldRatings(u,v.self,v.units,home)
}
export function summaryLine(stats:Stats,base=false) {
  const title=(base?'Base · ':'')+ratingKey()
  return '<small class="unit-rating-line">'+title+' '+ratingBadge(stats)+'</small>'
}
export function ratingLine(v:View,u:Unit) {
  return summaryLine(currentRatings(v,u),u.owner!==v.me)
}
export function ratingPanel(v:View,u:Unit) {
  const stats=currentRatings(v,u)
  const badge=ratingBadge(stats)
  const line='<div class="unit-rating-line">'+ratingKey()+' '+badge+'</div>'
  if(!('bonuses' in stats)) return line
  const {fort,terrain,support,city}=stats.bonuses
  const defense=[
    fort&&tr('Fortified','Fortificada')+' +'+fort,terrain&&tr('Terrain','Terreno')+' +'+terrain,
    support&&tr('Support','Apoyo')+' +'+support,city&&tr('City','Ciudad')+' +'+city
  ].filter(Boolean).join(' · ')
  const siege=cityAttackBonus(u.kind)
  return line+(defense?'<small>'+tr('Defense includes ','Defensa con ')+defense+'</small>':'')+
    (siege?'<small>'+tr('Attack vs garrison ','Ataque contra guarnición ')+(stats.attack+siege)+' (+'+siege+')</small>':'')
}
