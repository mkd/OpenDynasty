// SPDX-License-Identifier: AGPL-3.0-only
import { distance, radius } from './geography.ts'
import type { City } from './types.ts'

// Ownership is derived from immutable city identity and geometry. On a
// border the nearer city wins, then the earlier founding, then the lower ID.
// Calculate against every city before projecting a single owner's districts.
export function improvementClaims(cities:City[],owner?:number) {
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
  const claims:Record<number,number>={}
  for(const [tile,c] of best) if(owner===undefined||owner===c.owner) claims[tile]=c.id
  return claims
}
