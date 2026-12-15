// SPDX-License-Identifier: AGPL-3.0-only
import { term, tr } from './i18n.ts'
import { neighbors, withWorld } from './geography.ts'
import { roster } from './roster.ts'
import { availableMoves, localDefense, strength } from './rules.ts'
import type { View } from './types.ts'

export function battleDamage(attack:number,defense:number) {
  return {dealt:Math.ceil(56*attack/defense),taken:Math.ceil(35*defense/attack)}
}

type Range=[number,number]
const range=([lo,hi]:Range)=>lo===hi?String(lo):lo+'–'+hi

/** Use only the attacking player's projection. A stack sends its strongest
 * defender, so both edges of the range use the strongest possible hold. */
export function battleForecast(v:View,id:number|null,tile:number) {
  if(!v.modern||id===null||!v.visible.includes(tile)) return
  const u=v.units.find(x=>x.id===id&&x.owner===v.me)
  if(!u||!roster[u.kind].combat||u.auto||u.asleep||u.stance||u.target!==null) return
  const defenders=v.units.filter(x=>x.tile===tile&&x.owner!==v.me)
  if(!defenders.length) return
  return withWorld(v.mapSeed,()=>{
    if(!availableMoves(u,v.self,v.units,v.cities,v.relations,v.improvements).includes(tile)) return
    const city=v.cities.find(c=>c.tile===tile&&c.owner!==v.me)
    const skill=roster[u.kind].skill
    const attack=strength(u,v.self)+(city&&skill==='siege'?6:0)
    const unclear=neighbors(tile).some(t=>!v.visible.includes(t))
    let weak=0,strong=0
    for(const enemy of defenders) {
      const leader=v.players[enemy.owner]
      const base=strength(enemy,{...leader,techs:[]})
      const standard=localDefense({...enemy,stance:undefined},v.units)
      const fortified=localDefense({...enemy,stance:'fortified'},v.units)
      weak=Math.max(weak,base+standard)
      strong=Math.max(strong,base+fortified+(enemy.kind==='warrior'?3:0)+(unclear?4:0))
    }
    // A citizen can work one deposit in the seven-hex district, worth at
    // most one defense each. Neither deposits in use nor walls are public.
    if(city) strong+=5+Math.min(7,city.population)
    const easy=battleDamage(attack,weak),hard=battleDamage(attack,strong)
    const taken:Range=skill==='strike'?[u.hp,u.hp]:[Math.min(u.hp,easy.taken),Math.min(u.hp,hard.taken)]
    const health=defenders.map(x=>x.hp)
    const dealt:Range=[Math.min(...health,hard.dealt),Math.min(Math.max(...health),easy.dealt)]
    const unknown=[tr('orders','órdenes')]
    if(defenders.some(x=>x.kind==='warrior')) unknown.push(tr('research','investigación'))
    if(city) unknown.push(tr('walls','murallas'),tr('worked deposits','recursos en uso'))
    if(unclear) unknown.push(tr('support','apoyo'))
    const text=term(roster[u.kind].name)+tr(' · Attack ',' · Ataque ')+attack+tr(' against ',' contra ')+defenders.length+
      (defenders.length===1?tr(' defender',' defensor'):tr(' defenders',' defensores'))+
      tr(' · Defense ',' · Defensa ')+range([weak,strong])+'. '+
      tr('Health loss · Yours ','Pérdida de salud · Tu unidad ')+range(taken)+tr(' · Theirs ',' · Rival ')+range(dealt)+
      tr('. Unknown ','. Datos desconocidos · ')+unknown.join(', ')+'.'+
      (skill==='strike'?tr(' Your unit retires.',' Tu unidad se retira.'):'')
    return {attack,defense:[weak,strong] as Range,taken,dealt,text}
  },v.players.length)
}
