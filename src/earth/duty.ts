// SPDX-License-Identifier: AGPL-3.0-only
import { distance } from './geography.ts'
import { roster } from './roster.ts'
import { atWar } from './rules.ts'
import type { City, Empire, Unit, View } from './types.ts'

export function onWatch(u:Unit,units:Unit[],relations:string[]) {
  return units.some(x=>x.owner!==u.owner && atWar(relations[x.owner]) && distance(x.tile,u.tile)<=2)
}
export function readyForOrders(u:Unit) {
  return u.moves>0 && !u.stance && !u.asleep && !u.auto && u.target===null
}

// Derive the exact payout and conditions from visible facts. The server
// recalculates before committing the order, including for multiplayer.
export function mission(u:Unit,p:Empire,units:Unit[],cities:City[]) {
  const {skill,cost}=roster[u.kind]
  const near=cities.find(c=>c.owner===u.owner && c.tile===u.tile)
  const foreign=cities.find(c=>c.owner!==u.owner && distance(c.tile,u.tile)<=1)
  const unready=u.moves<=0?'No movement left':''
  switch(skill) {
    case 'migrate': return {label:'Join settlement',help:'Add a citizen and retire this unit.',
      error:unready||(!near||near.id===u.origin?'Enter another friendly city':
      near.population>=(p.techs.includes('biology')?20:12)?'City is at capacity':'')}
    case 'trade': {
      const start=cities.find(c=>c.id===u.origin&&c.owner===u.owner)
      const route=near&&start?distance(near.tile,start.tile):0
      const gold=cost*2+Math.min(50,route*3)
      return {label:'Deliver cargo',help:'Earn '+gold+' gold and retire this unit.',
        gold,error:unready||(!near||near.id===u.origin?'Enter another friendly city':'')}
    }
    case 'study':case 'envoy': {
      const science=skill==='study'?cost*5:0
      const gold=skill==='envoy'?cost*2:0
      const faith=skill==='envoy'?cost:0
      return {label:science?'Complete survey':'Send delegation',
        help:'Earn '+(science?science+' science':gold+' gold and '+faith+' faith')+' and retire this unit.',
        science,gold,faith,error:unready||(!foreign?'Visit a hex beside a foreign city':'')}
    }
    case 'restore':return {label:'Repair units',help:'Restore up to 30 health per friendly unit on this hex.',
      error:unready||(!units.some(a=>a.owner===u.owner&&a.tile===u.tile&&a.hp<100)?'No damage here':'')}
  }
}

// Monotonic per-seat counters catch off-turn bot and multiplayer attacks,
// including when a single poll spans multiple events or the news ring wraps.
export function combatCue(before:Empire,after:Empire) {
  if((after.captures??0)>(before.captures??0)) return 'capture'
  if((after.battles??0)>(before.battles??0)) return 'battle'
  if((after.defenses??0)>(before.defenses??0)||(after.losses??0)>(before.losses??0)) return 'defend'
}

// One representative sound per batch keeps automation from playing an
// entire army at once. Ignore reinforcements, enemies and stationary orders.
export function movementCue(before:View,after:View) {
  if(before.me!==after.me) return
  const positions=new Map(after.units.filter(u=>u.owner===after.me).map(u=>[u.id,u.tile]))
  for(const unit of before.units) {
    if(unit.owner!==before.me) continue
    const to=positions.get(unit.id)
    if(to!==undefined && to!==unit.tile) return {unit,to}
  }
}
