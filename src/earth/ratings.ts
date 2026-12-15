// SPDX-License-Identifier: AGPL-3.0-only
import { count,numberText,tr,term } from './i18n.ts'
import { roster,skills } from './roster.ts'
import { cityAttackBonus,fieldRatings,unitRatings } from './rules.ts'
import type { Kind,Unit,View } from './types.ts'

type Stats=ReturnType<typeof unitRatings>|(ReturnType<typeof fieldRatings>&{left:number,siege:number})
export const ratingKey=()=>tr('Attack / Defense / Moves','Ataque / Defensa / Movimientos')
export function triplet(stats:Stats) {
  return [stats.attack,stats.defense,numberText('left' in stats?stats.left:stats.moves)].join('/')
}
export function readRatings(stats:Stats,base=false) {
  const title=(base?'Base · ':'')+tr('Attack ','Ataque ')+stats.attack+tr(', defense ',', defensa ')+stats.defense
  if(!('left' in stats)) return title+tr(', moves per turn ',', movimientos por turno ')+stats.moves
  const remaining=numberText(stats.left)+tr(' of ',' de ')+count(stats.moves,'move','moves','movimiento','movimientos')+
    tr(' left',stats.moves===1?' disponible':' disponibles')
  const {fort,terrain,support,city}=stats.bonuses
  const defense=[
    fort&&tr('Fortified','Fortificada')+' +'+fort,terrain&&tr('Terrain','Terreno')+' +'+terrain,
    support&&tr('Support','Apoyo')+' +'+support,city&&tr('City','Ciudad')+' +'+city
  ].filter(Boolean).join(' · ')
  return title+', '+remaining+(defense?' · '+tr('Defense includes ','Defensa con ')+defense:'')+
    (stats.siege?' · '+tr('Attack vs garrison ','Ataque contra guarnición ')+(stats.attack+stats.siege)+' (+'+stats.siege+')':'')
}
export function ratingBadge(stats:Stats,base=false) {
  const spoken=readRatings(stats,base)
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

// Keep the full movement allowance for accessible labels and design comparisons.
// Only owned units expose remaining movement and situational combat bonuses.
export function currentRatings(v:View,u:Unit):Stats {
  if(u.owner!==v.me) return unitRatings(u.kind)
  const home=v.cities.find(c=>c.owner===v.me&&c.tile===u.tile)
  return {...fieldRatings(u,v.self,v.units,home),left:u.moves,siege:cityAttackBonus(u.kind)}
}
export function summaryLine(stats:Stats,base=false) {
  return '<small class="unit-rating-line">'+ratingBadge(stats,base)+'</small>'
}
export function ratingPanel(v:View,u:Unit) {
  return ratingBadge(currentRatings(v,u),u.owner!==v.me)
}
