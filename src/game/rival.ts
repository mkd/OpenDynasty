// SPDX-License-Identifier: AGPL-3.0-only
import { options } from './orders.ts'
import { adjacent, capacity, owned } from './economy.ts'
import { neighbors, type Game, type Option } from './rules.ts'

// Choose again after each order. Only legal, visible actions compete for a score.
// Use the public race, the frontier and our own stockpile, never an unseen city's yields.
export function rivalOrder(g:Game) {
  const n = g.nations[1], us = n.stock, human = g.nations[0]
  const charter = g.mode === 'winter'
  const rush = (human.sent > 0 && g.turn >= (charter ? 2 : 3)) || g.turn >= (charter ? 4 : 7)
  const expansion = owned(g,1).length < (charter ? 2 : 4)
  const exposed = neighbors(n.capital).some(i => n.known.includes(i) && g.cities[i]?.owner === 0)
  const ambitious = g.seed % 3 === 1
  const city = g.cities[n.capital]!
  function score({command:c}: Option) {
    switch (c.type) {
      case 'attack': return c.site < 2 ? 200 : 92
      case 'tower': return 185
      case 'pact': return !charter && exposed && !ambitious && !rush ? 90 : 0
      case 'train': return exposed || ambitious && g.turn > 5 ? (us.guard < 20 ? 85 : 12) : 14
      case 'road': return rush || g.turn >= 3 ? 100 : 8
      case 'ship': return rush && (us.grain >= Math.min(capacity(g,1), 3) || human.sent >= (charter ? 9 : 42)) ? 108 : 0
      case 'buy': return us.grain < 3 && rush ? 89 : 0
      case 'sell': return us.coin < 3 && us.wood > 5 ? 66 : 0
      case 'settle': return expansion ? (c.site === 3 ? 84 : neighbors(c.site).includes(human.capital) ? 68 : 59) : 8
      case 'explore':
        if (!adjacent(g,1,c.site)) return 0
        return expansion ? (c.site === 3 ? 78 : 35 + (g.seed + c.site) % 10) : 6
      case 'learn':
        if (c.choice === 'navigation') return 81
        if (c.choice === 'masonry' && exposed) return 86
        return c.choice === 'engineering' || c.choice === 'writing' ? 65 : 38
      case 'build':
        if (c.site !== n.capital) return 5
        if (c.choice === 'walls') return exposed ? 82 : 9
        if (c.choice === 'mill') return n.capital === 1 ? 76 : 32
        if (c.choice === 'library') return !charter && !city.buildings.includes('mill') ? 47 : 28
        return c.choice === 'market' && us.coin < 5 ? 53 : 20
      default: return 0
    }
  }
  return options(g,1).filter(o=>!o.reason).map(o=>({o,score:score(o)}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score)[0]?.o
}
