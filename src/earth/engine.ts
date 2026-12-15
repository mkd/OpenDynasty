// SPDX-License-Identifier: AGPL-3.0-only
import { ageIndex, ageKey, techAge } from './ages.ts'
import { botCharter } from './charter.ts'
import { settleExchanges, botCommerce } from './commerce.ts'
import { report } from './messages.ts'
import { checkTrade, recordTrade } from './trade.ts'
import { roster, usesCitizen } from './roster.ts'
import { civs, eras, production, techs } from './content.ts'
import { withWorld } from './geography.ts'
import { recipeError, supportedRecipe } from './frontier.ts'
import { nextOrder } from './plans.ts'
import { order, wakeWatch } from './orders.ts'
import { cost, currentBuild, growth, inheritanceScore, movement, progress } from './rules.ts'
import { automatic, runBot } from './rival.ts'
import { addUnit, check, news, observe, researchTarget, totals } from './state.ts'
import type { Command, Game, Kind } from './types.ts'
export { createGame, project } from './state.ts'

function harvest(g:Game,me:number) {
  const p=g.players[me]
  const {income,yields}=totals(g,me)
  p.gold+=income.gold
  p.faith+=income.faith
  p.science+=income.science
  for(const c of g.cities.filter(c=>c.owner===me)) {
    const supply=yields[c.id]
    const cap=p.techs.includes('biology')?20:12
    c.food=Math.min(growth(c),c.food+supply.food)
    if(c.food>=growth(c) && c.population<cap) { c.food-=growth(c);c.population++ }
    const key=currentBuild(c,p)
    if(key==='research') continue
    const item=production[key]
    c.production+=supply.production
    if(c.production<item.cost) continue
    if(usesCitizen(key) && c.population===1) {c.production=item.cost;continue}
    c.production-=item.cost
    delete c.purchased
    let recruitId:number|undefined
    if(item.category==='unit') {
      if(usesCitizen(key)) c.population--
      const recruit=addUnit(g,me,key as Kind,c.tile)
      recruitId=recruit.id
      recruit.trained=g.turn+1
      if(['migrate','trade'].includes(roster[recruit.kind].skill)) recruit.origin=c.id
    } else if(item.category==='project') {
      p.projects.push(key)
      if(g.modern&&p.projects.length===3) for(let j=0;j<g.players.length;j++)
        news(g,j,report('finalRace',{civ:civs[p.civ].name}),undefined,'build')
      for(let j=0;j<g.players.length;j++) if(j!==me) {
        const civ=civs[p.civ].name
        const update=p.living?report('rivalProject',{civ,item:item.name}):report('complete',{place:civ,item:item.name})
        news(g,j,update,undefined,'build')
      }
    } else c.buildings.push(key)
    news(g,me,report('complete',{place:c.name,item:item.name}),c.tile,recruitId?'recruit':'build',recruitId)
    nextOrder(g,c)
  }
  const target=researchTarget(p)
  if(target&&p.science>=cost(target)) {
    p.science-=cost(target)
    const entered=p.living&&techAge(target)>ageIndex(p)
    p.techs.push(target)
    if(entered) news(g,me,report('age',{era:ageKey(techAge(target)),tech:techs[target].name}))
    else if(!p.living&&g.modern&&techs[target].era>p.era) news(g,me,report('era',{era:eras[techs[target].era]}))
    p.era=Math.max(p.era,techs[target].era)
    news(g,me,report('discover',{tech:techs[target].name,effect:techs[target].effect}),undefined,'discovery')
    if(target===p.goal) p.goal='mars'
  }
  p.progress=progress(p)
}
function finish(g:Game) {
  const colonists=g.players.map((_,i)=>i).filter(i=>g.players[i].projects.includes('colony'))
  const living=g.players.map((_,i)=>i).filter(i=>!g.players[i].eliminated)
  if(colonists.length) {
    g.winner=colonists.sort((a,b)=>g.players[b].science-g.players[a].science)[0]
    g.reason='Established a permanent colony on Mars.'
    if(g.modern&&colonists.length>1) {
      const tied=g.players[colonists[0]].science===g.players[colonists[1]].science
      g.reason+=' Simultaneous colonies. '+(tied?'Science reserves tied. Earlier seat order decided the race.':'The larger remaining science reserve decided the race.')
    }
  } else if(living.length===1) {
    g.winner=living[0]
    g.reason='Last independent civilization on Earth.'
  }
}
function checkSurvival(g:Game) {
  if(g.frontier) checkTrade(g)
  if(g.exchanges?.length) settleExchanges(g)
  g.players.forEach((p,i)=>{
    if(p.eliminated||g.cities.some(c=>c.owner===i)||g.units.some(u=>u.owner===i&&roster[u.kind].skill==='found')) return
    p.eliminated=true
    g.units=g.units.filter(u=>u.owner!==i)
    g.relations.forEach((row,j)=>row[i]=g.relations[i][j]='peace')
    for(let j=0;j<g.players.length;j++) news(g,j,report('defeat',{civ:civs[p.civ].name}))
  })
  finish(g)
  if(g.winner===null&&g.players.every(p=>p.bot||p.eliminated)) {
    g.winner=g.players.map((_,i)=>i).filter(i=>!g.players[i].eliminated).sort((a,b)=>inheritanceScore(g.players[b])-inheritanceScore(g.players[a]))[0]
    g.reason='The last human civilization has fallen. The leading rival inherits Earth.'
  }
}
function resolveRound(g:Game) {
  for(let me=0;me<g.players.length;me++) {
    const p=g.players[me]
    if(p.eliminated) continue
    if(p.bot) {runBot(g,me);if(g.modern) { settleExchanges(g); botCommerce(g,me); botCharter(g,me) }}
    automatic(g,me)
    checkSurvival(g)
    if(g.winner!==null) return
  }
  for(let i=0;i<g.players.length;i++) if(!g.players[i].eliminated) harvest(g,i)
  if(g.frontier) recordTrade(g)
  if(g.exchanges?.length) settleExchanges(g,true)
  wakeWatch(g)
  finish(g)
  if(g.winner!==null) return
  g.turn++
  for(const p of g.players) p.ready=false
  for(const u of g.units) {
    const allowance=movement(u.kind,g.players[u.owner])
    if(u.moves===allowance || u.asleep || u.stance==='recover') u.hp=Math.min(100,u.hp+18)
    if(u.stance==='fortifying') u.stance='fortified'
    if(u.stance==='recover' && u.hp>=100) delete u.stance
    if(u.trained!==undefined && u.trained<g.turn) delete u.trained
    delete u.task
    u.moves=allowance
  }
  for(let i=0;i<g.players.length;i++) observe(g,i)
}
export function applyCommand(state:Game,me:number,input:unknown):Game {
  check(supportedRecipe(state),recipeError)
  return withWorld(state.mapSeed,()=>resolveCommand(state,me,input),state.players.length)
}
function resolveCommand(state:Game,me:number,input:unknown):Game {
  check(state.winner===null,'This campaign is over.')
  check(input && typeof input==='object' && !Array.isArray(input),'Choose an order.')
  const c=input as Command
  const g=structuredClone(state)
  // Only moves in this update are animated. Enemy projections omit the trail.
  for(const u of g.units) if(u.trail) delete u.trail
  const p=g.players[me]
  check(p && !p.bot,'This seat is not controlled by a player.')
  if(c.type==='retire') p.bot=true
  else {
    check(!p.eliminated && !p.ready,'Wait for the other civilizations.')
    if(c.type==='end') p.ready=true
    else order(g,me,c)
  }
  checkSurvival(g)
  if(g.winner===null && g.players.every(p=>p.ready||p.bot||p.eliminated)) resolveRound(g)
  if(g.modern&&g.winner!==null) {
    const civ=civs[g.players[g.winner].civ].name
    for(let i=0;i<g.players.length;i++) news(g,i,report('victory',{civ,reason:g.reason}))
  }
  return g
}
