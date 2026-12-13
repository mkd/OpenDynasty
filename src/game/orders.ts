// SPDX-License-Identifier: AGPL-3.0-only
import {
  buildings, labels, priorities, resources, sites, techs,
  type Building, type Command, type Cost, type Game, type Option, type Priority, type Side, type Tech,
} from './rules.ts'
import { adjacent, capacity, defense, owned, sight, toll } from './economy.ts'

export function options(g:Game, side:Side = 0) {
  const n = g.nations[side], rival = side === 0 ? 1 : 0
  const list:Option[] = []
  if (g.result) return list
  function add(command:Command, title:string, text:string, cost:Cost = {}, block = '', free = false) {
    const missing = resources.filter(r => (cost[r] ?? 0) > n.stock[r])
    const reason = block || (!free && !n.orders ? 'No orders left' : missing.length ?
      'Need ' + missing.map(r => ((cost[r] ?? 0) - n.stock[r]) + ' more ' + labels[r].toLowerCase()).join(' and ') : '')
    list.push({command, title, text, cost, reason, free})
  }
  if (n.capital === -1) {
    for (const site of [0,1]) add({type:'found', site}, 'Found ' + sites[site].name, sites[site].text, {}, '', true)
    return list
  }
  const trade = Math.min(n.stock.grain, capacity(g,side))
  const tax = toll(g,side)
  if (!n.road) add({type:'road'}, 'Open trade route', 'Connect your capital to Alder. Deliver once each turn.', {wood:4})
  else add({type:'ship'}, 'Send ' + trade + ' grain', 'Carry up to ' + capacity(g,side) + ' grain to Alder.' +
    (tax ? ' Pay Highgate 1 gold.' : ' No toll.'), {grain:trade, ...(tax ? {coin:tax}: {})},
    n.shipped ? 'Already delivered this turn' : !trade ? 'Stores are empty' : '')
  for (const i of owned(g, side)) {
    const c = g.cities[i]!
    for (const choice of Object.keys(priorities) as Priority[]) {
      if (choice !== c.priority) add({type:'priority', site:i, choice}, priorities[choice], 'Standing priority', {}, '', true)
    }
    for (const choice of Object.keys(buildings) as Building[]) {
      const b = buildings[choice]
      if (g.mode === 'winter' && choice === 'walls') continue
      if (!c.buildings.includes(choice)) add({type:'build', site:i, choice}, b.name, b.text, b.cost)
    }
  }
  for (let site = 3; site < sites.length; site++) {
    const c = g.cities[site], name = sites[site].name
    if (!sight(g,side,site)) add({type:'explore', site}, 'Scout region', 'Reveal the terrain, owner and a one-time find.')
    else if (!c) add({type:'settle', site}, 'Settle ' + name, 'Found a village beside your territory.',
      {grain:3, wood:n.tech.includes('masonry')? 2:4}, adjacent(g,side,site) ? '' : 'Requires a neighboring city')
  }
  for (const choice of Object.keys(techs) as Tech[]) {
    if (n.tech.includes(choice) || (g.mode === 'winter' && choice === 'astronomy')) continue
    const t = techs[choice]
    add({type:'learn', choice}, t.name, t.text, {lore:t.cost},
      'needs' in t && !n.tech.includes(t.needs) ? 'Requires ' + techs[t.needs].name : '')
  }
  if (g.mode === 'crown' && !n.monument) {
    add({type:'tower'}, 'Raise the Star Tower', 'Win a scholarly victory at the end of the turn.',
      {wood:16, coin:18, lore:10}, n.tech.length === Object.keys(techs).length ? '' : 'Discover all seven technologies')
  }
  add({type:'buy'}, 'Buy grain', n.tech.includes('banking') ? 'Receive 7 grain' : 'Receive 4 grain', {coin:3})
  add({type:'sell'}, 'Sell timber', 'Receive 4 gold', {wood:3})
  if (side===0 && g.offer===g.turn) {
    add({type:'accept'}, 'Accept Veyr’s offer', 'Four turns of peace and free passage. Both houses earn 2 extra gold each turn.', {}, '', true)
    add({type:'decline'}, 'Decline', 'Keep the pass contested. This offer expires at turn end.', {}, '', true)
  } else if (!n.pact) add({type:'pact'}, 'Sign trade pact', 'Four turns of peace. Both sides gain 2 gold per turn and pay no tolls.',
    {coin:3}, g.peaceUntil >= g.turn ? 'Pact in force' : '')
  if (g.mode === 'crown') {
    add({type:'train'}, 'Raise guards', '+' + (n.tech.includes('engineering') ? 4 : 3) + ' guard across the realm.',
      {grain:4, coin:4}, n.trained ? 'Already trained this turn' : '')
    for (const site of owned(g, rival)) {
      if (!sight(g,side,site)) continue
      const power = defense(g, site), loss = Math.ceil(power/2)
      const block = g.peaceUntil >= g.turn ? 'Protected by the pact' :
        !adjacent(g,side,site) ? 'Requires a neighboring city' :
        n.stock.guard <= power ? 'Need ' + (power + 1) + ' guard to prevail' : ''
      add({type:'attack',site}, 'Claim ' + sites[site].name,
        'Defense ' + power + '. Lose ' + loss + ' guard. ' + (site < 2 ? 'Taking the capital wins.' : 'Keep all its buildings.'),
        {coin:4, guard:loss}, block)
    }
  }
  add({type:'end'},'End turn','Collect yields and let your rival act.',{},'',true)
  return list
}
