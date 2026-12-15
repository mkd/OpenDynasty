// SPDX-License-Identifier: AGPL-3.0-only
import { distance, radius } from './geography.ts'
import type { City } from './types.ts'

type Claims=Record<number,number>
type State={
  inputs:Pick<City,'id'|'owner'|'tile'|'founded'>[],
  bySeat:Map<number,Claims>, all:Claims
}
const cache=new WeakMap<City[],State>()
const empty=Object.freeze({})

// Build once for all harvests and order previews within the same simulation
// state. A capture can change hands in place, so check the inputs on reuse.
export function improvementClaims(cities:City[],owner?:number):Claims {
  let index=cache.get(cities)
  if(!index||index.inputs.length!==cities.length||index.inputs.some((old,i)=>{
    const c=cities[i]
    return c.id!==old.id||c.tile!==old.tile||c.owner!==old.owner||c.founded!==old.founded
  })) {
    index=assign(cities)
    cache.set(cities,index)
  }
  return owner===undefined?index.all:index.bySeat.get(owner)??empty
}

// Resolve borders before projecting a single owner's districts. Nearer wins,
// then earlier founding, then lower city ID. City list ordering never matters.
function assign(cities:City[]):State {
  const best=new Map<number,City>()
  for(const city of cities) for(const tile of radius(city.tile,2)) {
    const prior=best.get(tile)
    if(prior) {
      const rank=distance(tile,city.tile)-distance(tile,prior.tile)||
        city.founded-prior.founded||city.id-prior.id
      if(rank>0) continue
    }
    best.set(tile,city)
  }
  const bySeat=new Map<number,Claims>(), all:Claims={}
  for(const [tile,c] of best) {
    let own=bySeat.get(c.owner)
    if(!own) bySeat.set(c.owner,own={})
    own[tile]=all[tile]=c.id
  }
  for(const claims of bySeat.values()) Object.freeze(claims)
  const inputs=cities.map(({id,owner,tile,founded})=>({id,owner,tile,founded}))
  return {inputs,bySeat,all:Object.freeze(all)}
}
