// SPDX-License-Identifier: AGPL-3.0-only
import {
  buildings, houses, labels, priorities, resources, scenarios, sites, techs,
  type City, type Command, type Game, type Mode, type Nation, type Option,
  type Save, type Side,
} from './rules.ts'
import { income, renown, sight, toll } from './economy.ts'
import { options } from './orders.ts'
import { rivalOrder } from './rival.ts'
export { options, income }

function nation():Nation {
  return {
    stock:{ grain:3, wood:4, coin:3, lore:0, guard:2 }, capital:-1, known:[0,1,2], tech:[],
    road:false, sent:0, shipped:false, orders:2, monument:false, pact:false, trained:false,
  }
}
export function start(seed:number, mode:Mode='winter'):Game {
  if (!Number.isSafeInteger(seed) || seed<0 || seed>0xffffffff || (mode!=='winter' && mode!=='crown'))
    throw new Error('Invalid campaign settings')
  let state = seed
  function roll(limit:number) {
    state = (Math.imul(state,1664525) + 1013904223) >>> 0
    return Math.floor((state/4294967296)*limit)
  }
  return {
    seed, mode, version:1, commands:[], turn:1, cities:sites.map(()=>null), nations:[nation(),nation()],
    log:[], peaceUntil:0, offer:0, result:null,
    spoils:sites.map(()=>resources[roll(4)]),
    climate:Array.from({length:scenarios[mode].turns+1},(_,i)=>i<2 || roll(2)===0 ? 0 : roll(5)),
  }
}

function log(g:Game, text:string) { g.log.push({turn:g.turn, text}) }
function settle(g:Game, owner:Side, id:number) {
  const city:City = { owner, founder:owner, founded:g.turn, priority:'grain', buildings:[], builders:[] }
  g.cities[id] = city
  if (id<2) g.nations[owner].capital = id
  if (sight(g,0,id)) log(g, houses[owner] + ' founded ' + sites[id].name + '.')
}
function resolve(g:Game, side:Side, opt:Option) {
  const c = opt.command, n = g.nations[side], s = n.stock
  const who = houses[side], other = g.nations[side === 0 ? 1 : 0]
  if (!opt.free) n.orders--
  for (const r of resources) s[r] -= opt.cost[r] || 0
  switch (c.type) {
    case 'found':
      settle(g,0,c.site)
      settle(g,1,1-c.site)
      break
    case 'priority':
      g.cities[c.site]!.priority = c.choice
      if (!side) log(g, sites[c.site].name + ' · ' + priorities[c.choice] + ' until further orders.')
      break
    case 'explore': {
      const find = g.spoils[c.site]
      n.known.push(c.site)
      s[find] += 3
      if (!side) log(g, 'Scouts reached ' + sites[c.site].name + ' and found 3 ' + labels[find].toLowerCase() + '.')
      break
    }
    case 'settle': settle(g,side,c.site); break
    case 'build':
      g.cities[c.site]!.buildings.push(c.choice)
      g.cities[c.site]!.builders.push(side)
      if (sight(g,0,c.site)) log(g, sites[c.site].name + ' completed ' + buildings[c.choice].name.toLowerCase() + '.')
      break
    case 'learn':
      n.tech.push(c.choice)
      log(g, who + ' discovered ' + techs[c.choice].name + '.')
      break
    case 'road':
      n.road = true
      log(g, who + ' opened a route to Alder.')
      break
    case 'ship': {
      const amount = opt.cost.grain!
      n.sent += amount
      n.shipped = true
      other.stock.coin += toll(g,side)
      log(g, who + ' delivered ' + amount + ' grain to Alder.' + (toll(g,side) ? ' Highgate collected 1 gold.' : ''))
      break
    }
    case 'train':
      s.guard += n.tech.includes('engineering') ? 4 : 3
      log(g, who + ' raised guards.')
      break
    case 'attack':
      g.cities[c.site]!.owner = side
      if (sight(g,0,c.site)) log(g, who + ' took ' + sites[c.site].name + '. Its districts survived.')
      break
    case 'tower':
      n.monument = true
      log(g, who + ' raised the Star Tower.')
      break
    case 'sell': s.coin+=4; if (!side) log(g,'Sold timber for 4 gold.'); break
    case 'buy': s.grain+=n.tech.includes('banking') ? 7 : 4; if (!side) log(g,opt.text + ' from the market.'); break
    case 'accept':
      g.peaceUntil = g.turn+3
      g.offer = 0
      log(g, 'You accepted peace with Veyr through turn ' + g.peaceUntil + '.')
      break
    case 'decline':
      g.offer = 0
      log(g, 'You refused the pact. The frontier remains open.')
      break
    case 'pact':
      n.pact = true
      if (side===1) {
        g.offer = g.turn+1
        log(g, 'House Veyr offers a trade pact. You have one turn to decide.')
        break
      }
      g.peaceUntil = g.turn+3
      log(g, who + ' signed a trade pact through turn ' + g.peaceUntil + '.')
      break
  }
}

function finish(g:Game, final:boolean) {
  const [a,b] = g.nations
  const scenario = scenarios[g.mode]
  const captured = g.nations.findIndex((n,i) => g.cities[n.capital]?.owner !== i)
  if (captured >= 0) g.result = {winner:captured === 1 ? 0 : 1, reason:sites[g.nations[captured].capital].name + ' fell. One dynasty now holds both capitals.'}
  else if (!final) return
  else if (a.monument || b.monument) g.result = {winner:a.monument ? 0:1, reason:'The Star Tower charts the heavens.'}
  else if (Math.max(a.sent,b.sent)>=scenario.target) {
    const diff = a.sent - b.sent || renown(g,0) - renown(g,1)
    g.result = { winner: diff>0 ? 0 : diff<0 ? 1 : null, reason:a.sent!==b.sent ?
      'Alder awarded the charter to ' + houses[diff>0?0:1] + ' for supplying the most grain.' :
      diff ? 'With deliveries tied, Alder chose the house with more renown.' : 'The houses tied in deliveries and renown.' }
  } else if (g.turn >= scenario.turns) {
    if (g.mode === 'winter') g.result = {winner:null, reason:'Frost closed the roads. Neither house filled the granary.'}
    else {
      const diff = renown(g,0)-renown(g,1)
      g.result = {winner:diff>0?0:diff<0?1:null,reason:'The council weighed both dynasties by their renown.'}
    }
  }
  if (g.result) log(g,g.result.reason)
}
function endTurn(g:Game) {
  if (g.offer===g.turn) { g.offer=0; log(g,'Veyr’s offer expired.') }
  const rival = g.nations[1]
  g.cities[rival.capital]!.priority = rival.stock.grain < 4 ? 'grain' :
    rival.stock.wood < 4 ? 'wood' : rival.stock.coin < 4 ? 'coin' : 'lore'
  while (rival.orders>0) {
    const pick = rivalOrder(g)
    if (!pick) break
    resolve(g,1,pick)
    if (pick.command.type === 'attack' && pick.command.site < 2) break
  }
  for (const side of [0,1] as const) {
    const n = g.nations[side], growth = income(g,side)
    for (const r of resources) n.stock[r] += growth[r]
    n.shipped = n.trained = false
    n.orders = 2
  }
  finish(g,true)
  if (!g.result) {
    g.turn++
    if (g.turn===g.peaceUntil+1 && g.peaceUntil) log(g, 'The pact expired. Tolls and claims resume.')
  }
}

function matches(actual:unknown, expected:object) {
  return !!actual && typeof actual === 'object' && !Array.isArray(actual) &&
    Object.keys(actual).length === Object.keys(expected).length &&
    Object.entries(expected).every(([k,v])=>Object.hasOwn(actual,k) && (actual as Record<string,unknown>)[k] === v)
}
function apply(g:Game, input:unknown) {
  const chosen = options(g).find(o=>matches(input,o.command))
  if (!chosen || chosen.reason) throw new Error(chosen?.reason || 'Illegal order')
  const c = chosen.command
  // A priority only affects production at turn end. Keep at most one change
  // per city between paid orders, even if the player experiments for hours.
  if (c.type==='priority') {
    for (let i=g.commands.length-1;i>=0;i--) {
      const prior = g.commands[i]
      if (prior.type!=='priority') break
      if (prior.site!==c.site) continue
      const original = g.commands.slice(0,i).reverse().find(x=>x.type==='priority' && x.site===c.site)
      g.log.splice(g.log.length - (g.commands.length-i), 1)
      g.commands.splice(i,1)
      if (c.choice === (original?.type==='priority' ? original.choice : 'grain')) {
        g.cities[c.site]!.priority = c.choice
        return
      }
      break
    }
  }
  g.commands.push(c)
  if (c.type==='end') endTurn(g)
  else {
    resolve(g,0,chosen)
    if (c.type==='attack') finish(g,false)
  }
}
export function act(g:Game, command:Command):Game {
  const copy = structuredClone(g)
  apply(copy,command)
  return copy
}
export function save(g:Game):Save {
  return {version:g.version,seed:g.seed,mode:g.mode,commands:structuredClone(g.commands)}
}
export function restore(input:unknown):Game {
  const data = input as Save
  if (!data || data.version!==1 || Object.keys(data).length!==4 || data.mode === undefined ||
     !Array.isArray(data.commands) || data.commands.length>1024) throw new Error('Unsupported or damaged campaign')
  const game = start(data.seed,data.mode)
  for (const command of data.commands) apply(game,command)
  return game
}
