// SPDX-License-Identifier: AGPL-3.0-only
// Run node tests/campaign-matrix.mjs [--check] [--baseline] from a checkout.
// --baseline prints exactly the original 25 columns. --check verifies those
// fields against the 104 reference campaigns measured at a58ad37.
import { createHash } from 'node:crypto'
const hash=createHash('sha256')
const baseline=process.argv.includes('--baseline')
const groups = new Map()
const expected='cea44e65f74544e0e84ad3d6e2eda209d7739d2d93bd05445904ea149417e4a5'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const load = name => import(pathToFileURL(resolve('src/earth',name+'.ts')).href)
const { createGame, applyCommand } = await load('engine')
const { civs, year } = await load('content')
const { runBot } = await load('rival')
const { withWorld } = await load('geography')

const pilotNames = ['End turn only', 'Worker and explorer automated', 'Hard bot controls seat zero']
const encode = fields => fields.map(x => {
  const s = String(x ?? '')
  return /[",\n]/.test(s) ? '"' + s.replaceAll('"','""') + '"' : s
}).join(',')
function csv(...fields) {
  const values=encode(fields.slice(0,25))
  hash.update(values+'\n')
  console.log(baseline?values:encode(fields))
}
csv('Pilot','Civilization','Rivals','Difficulty','Map','Winner','Turn','Date','First contact turn','Final contacts','Observed wars','Battles','Captures','Winner projects','Winner allies','Winner gold','Winner faith','Winner cities','Winner explored hexes','Rival units at turn boundaries','Winner entered era 2','Winner entered era 3','Winner entered era 4','Winner entered era 5','Winner entered era 6','Seed','Seat','Rules','Map recipe','Alliance pairs','Observed activities','Outcome')
function run(pilot,civ,n,level,seed) {
  let game=createGame([civ],n,seed,level)
  const issue = c => {game=applyCommand(game,0,c)}
  if(pilot!==2) issue({type:'found',unit:1})
  if(pilot===1) for (const unit of [2,3]) issue({type:'auto',unit})
  const kinds=new Set(), wars=new Set(), entry=game.players.map(()=>({}))
  const alliances=new Set(), actions=new Set()
  let first
  while(game.winner===null && game.turn<=350) {
    // Let seat 0 remain a human for game-over checks, but choose its actions
    // using the standard policy before each End Turn. This is a fixed seat,
    // fixed order experiment. It does not mirror roles or estimate win rates.
    if(pilot===2) withWorld(seed,()=>runBot(game,0),n+1)
    issue({type:'end'})
    for (const u of game.units) if(u.owner!==0) kinds.add(u.kind)
    if(game.players[0].contacts.length) first??=game.turn
    game.relations.forEach((v,a)=>v.forEach((r,b)=>{
      if(r==='allied' && a<b) alliances.add([a,b].join(','))
      if(r==='war' && a<b) wars.add([a,b].join(','))
    }))
    game.players.forEach((p,i)=>{
      entry[i][p.era]??=game.turn
      for(const event of p.news) if(event.kind) actions.add(event.kind)
    })
  }
  if(game.winner===null) throw Error('Unfinished by the baseline turn cap.')
  const w=game.winner, winner=game.players[w]
  const sum=key=>game.players.reduce((n,p)=>n+(p[key]??0),0)
  csv(pilotNames[pilot],civ,n,level,seed===undefined?'Earth':'New World '+seed,
    winner.civ,game.turn,year(game.turn),first,game.players[0].contacts.length,
    wars.size,sum('battles'),sum('captures'),winner.projects.length,
    game.relations[w].filter(x=>x==='allied').length,winner.gold,winner.faith,
    game.cities.filter(c=>c.owner===w).length,winner.explored.length,
    [...kinds].join(' / '),...[1,2,3,4,5].map(i=>entry[w][i]),
    seed,0,game.rulesVersion??'legacy',game.mapVersion??'legacy',
    alliances.size,[...actions].sort().join(' / '),game.reason)
  const group=groups.get(pilot)??{runs:0,metBy20:0,neverMet:0,alliances:0,mars:0}
  group.runs++
  if(first<=20) group.metBy20++
  if(first===undefined) group.neverMet++
  if(alliances.size) group.alliances++
  if(winner.projects.includes('colony')) group.mars++
  groups.set(pilot,group)
}
for(const pilot of [0,1]) for(const n of [1,3,15]) for(const level of ['hard','normal','easy'])
  for(const seed of [undefined,17,123]) run(pilot,'finland',n,level,seed)
for(const civ of Object.keys(civs)) for(const seed of [undefined,17]) run(2,civ,3,'hard',seed)

for (const [pilot,stats] of groups) console.error(pilotNames[pilot],JSON.stringify(stats))
if(process.argv.includes('--check') && hash.digest('hex')!==expected)
  throw new Error('Legacy results changed. Compare --baseline with OD011-campaigns.csv.')
