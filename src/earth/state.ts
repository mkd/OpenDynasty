// SPDX-License-Identifier: AGPL-3.0-only
import { remember } from './history.ts'
import { commerceBonus, portfolio } from './commerce.ts'
import { report, type Message } from './messages.ts'
import { tradeIncome } from './trade.ts'
import { roster } from './roster.ts'
import { civs, nextTech } from './content.ts'
import { land, neighbors, distance, origin, withWorld } from './geography.ts'
import { campaignRecipe, frontierRequirement, frontierSites, recipeError, supportedRecipe, validFrontier } from './frontier.ts'
import { improvementClaims } from './claims.ts'
import { resourceAt } from './resources.ts'
import { cityIncome, movement, radius, progress } from './rules.ts'
import { MAX_PLAYERS, validDifficulty, type Difficulty } from './types.ts'
import type { Game, Empire, EventKind, Kind, Leader, Unit, View, Yield } from './types.ts'

export function check(value:unknown, message:string):asserts value {
  if(!value) throw new Error(message)
}
// Seat-local sequence numbers reveal nothing about activity behind the fog.
// The last ID survives the ring buffer wrapping and database round trips.
export function news(g:Game,owner:number,message:string|Message,tile?:number,kind:EventKind='report',unit?:number) {
  const events=g.players[owner].news
  const id=(events.at(-1)?.id??0)+1
  events.push({id,audience:owner,turn:g.turn,...(typeof message==='string'?{text:message}:message),kind,
    ...(tile===undefined?{}:{tile}),...(unit===undefined?{}:{unit})})
  if(g.modern) remember(g,owner,events.at(-1)!)
  if(events.length>80) events.shift()
}
export function addUnit(g:Game,owner:number,kind:Kind,tile:number) {
  const unit:Unit={id:g.nextId++,owner,kind,tile,hp:100,moves:movement(kind,g.players[owner]),target:null,auto:false,asleep:false}
  g.units.push(unit)
  return unit
}
function empire(civ:string,bot:boolean):Empire {
  return {civ,bot,ready:false,eliminated:false,government:'clan',religion:'',era:0,progress:0,gold:100,faith:0,
    goal:'farming',techs:[],science:0,projects:[],news:[],founded:0,explored:[],contacts:[],policyTurn:0}
}
export function visible(g:Game,owner:number) {
  const seen=new Set<number>()
  function reveal(tile:number,r:number) {
    for(const i of radius(tile,r)) seen.add(i)
  }
  for(const u of g.units) if(u.owner===owner) reveal(u.tile,roster[u.kind].sight)
  for(const c of g.cities) if(c.owner===owner) reveal(c.tile,3)
  return seen
}
// Exploration only appends during one command. Reuse its lookup across
// automated moves without storing duplicate indexes in saves or views.
const memories=new WeakMap<number[],Set<number>>()
export function exploredTiles(p:Empire) {
  let memory=memories.get(p.explored)
  if(!memory) {
    memory=new Set(p.explored)
    memories.set(p.explored,memory)
  }
  return memory
}
export function observe(g:Game,owner:number) {
  const p=g.players[owner]
  const sight=visible(g,owner)
  const memory=exploredTiles(p)
  for(const i of sight) if(!memory.has(i)) {
    memory.add(i)
    p.explored.push(i)
  }
  for(const position of [...g.units,...g.cities]) {
    const other=position.owner
    if(other===owner||!sight.has(position.tile)||p.contacts.includes(other)) continue
    for(const [a,b] of [[owner,other],[other,owner]]) {
      g.players[a].contacts.push(b)
      for(const scout of g.units) if(scout.owner===a&&scout.seeking) {
        delete scout.seeking
        scout.target=null
        scout.auto=false
      }
      news(g,a,report('contact',{civ:civs[g.players[b].civ].name}),undefined,'contact')
    }
  }
}
export { origin }
export function createGame(humans:string[],bots:number,mapSeed?:number,difficulty:Difficulty='normal',frontier=false,rules:boolean|'living'=false):Game {
  const count=humans.length+bots
  check(humans.length && count>=2 && count<=MAX_PLAYERS && Number.isInteger(bots) && bots>=0,'A game needs 2 to '+MAX_PLAYERS+' participants.')
  check(humans.every(c=>Object.hasOwn(civs,c)) && new Set(humans).size===humans.length,'Choose different civilizations.')
  check(validDifficulty(difficulty),'Choose Easy, Normal or Hard.')
  check(validFrontier(frontier,humans.length,bots,mapSeed),frontierRequirement)
  return withWorld(mapSeed,()=>startCampaign(humans,count,difficulty,mapSeed,frontier,rules),count)
}
function startCampaign(humans:string[],count:number,difficulty:Difficulty,mapSeed?:number,frontier=false,rules:boolean|'living'=false):Game {
  const modern=!!rules
  const names=[...humans]
  // Place some neighbors close enough for early diplomacy, others overseas.
  const pool=Object.keys(civs).filter(c=>!names.includes(c))
  while(names.length<count) {
    if(mapSeed!==undefined) {
      // Geography is assigned by seat. Vary rival identities independently.
      const pick=(Math.imul(mapSeed+names.length,0x9e3779b1)>>>0)%pool.length
      names.push(pool.splice(pick,1)[0])
      continue
    }
    const gap=(c:string)=>Math.min(...names.map(other=>distance(origin(other),origin(c))))
    const aim=names.length%2===1?10:50
    pool.sort((a,b)=>Math.abs(gap(a)-aim)-Math.abs(gap(b)-aim))
    names.push(pool.shift()!)
  }
  const game:Game={version:2,hex:true,...campaignRecipe(mapSeed,frontier,rules),difficulty,turn:1,winner:null,reason:'',units:[],cities:[],improvements:{},nextId:1,
    players:names.map((name,i)=>empire(name,i>=humans.length)),relations:names.map(()=>names.map(()=>'peace'))}
  if(modern) { game.modern=true; for(const p of game.players) p.modern=true }
  if(rules==='living') for(const p of game.players) p.living=true
  if(mapSeed!==undefined) game.mapSeed=mapSeed
  const sites=frontier?frontierSites(modern):undefined
  if(sites) game.frontier={...sites.frontier}
  const starts=sites?[sites.frontier.harbor,sites.rival]:names.map((name,i)=>origin(name,i))
  names.forEach((name,i)=>{
    const start=starts[i]
    addUnit(game,i,'settler',start)
    const free=(t:number)=>land(t)&&!starts.includes(t)&&!game.units.some(u=>u.tile===t)
    // Keep the starting resources in view when several hexes are free.
    const adjacent=neighbors(start).sort((a,b)=>Number(!!resourceAt(a))-Number(!!resourceAt(b)))
    const tiles=[...adjacent,...radius(start,2).filter(t=>distance(start,t)===2)]
    for(const kind of ['worker','explorer','warrior'] as const) {
      const tile=tiles.find(free)??start
      addUnit(game,i,kind,tile)
    }
    if(sites) news(game,i,report('seek'),sites.frontier.crossing)
    news(game,i,mapSeed===undefined?report('settle',{region:civs[name].region}):report('explore'),start)
  })
  for(let i=0;i<count;i++) observe(game,i)
  return game
}
export function totals(g:Game,me:number) {
  return withWorld(g.mapSeed,()=>sumIncome(g,me),g.players.length)
}
function sumIncome(g:Game,me:number,claims=g.modern?improvementClaims(g.cities,me):undefined) {
  const self=g.players[me]
  const income:Yield={food:0,production:0,science:0,gold:0,faith:0}
  const yields:Record<number,Yield>={}
  for(const city of g.cities) if(city.owner===me) {
    const value=cityIncome(city,self,g.improvements,claims)
    yields[city.id]=value
    for(const key of Object.keys(income) as (keyof Yield)[]) income[key]+=value[key]
  }
  const alliances=g.relations[me].filter(x=>x==='allied').length
  income.gold+=2*alliances
  if(g.frontier) income.gold+=tradeIncome(g,me)
  if(g.modern) {
    const partnership=commerceBonus(g,me,income.science)
    income.gold+=partnership.trade.gold
    income.science+=partnership.science+partnership.trade.science
    return {income,yields,partnership}
  }
  income.science+=Math.ceil(income.science*.1*alliances)
  return {income,yields}
}
export function project(g:Game,me:number):View {
  check(supportedRecipe(g),recipeError)
  return withWorld(g.mapSeed,()=>playerView(g,me),g.players.length)
}
function playerView(g:Game,me:number):View {
  check(g.players[me],'No such seat.')
  const sight=visible(g,me), self=g.players[me]
  const players:Leader[]=g.players.map(p=>({
    civ:p.civ,bot:p.bot,ready:p.ready,eliminated:p.eliminated,era:p.era,
    government:p.government,religion:p.religion,progress:progress(p)
  }))
  const units=g.units.filter(u=>sight.has(u.tile)).map(u=>u.owner===me?u:{
    id:u.id,owner:u.owner,kind:u.kind,tile:u.tile,hp:u.hp,moves:u.moves,target:null,auto:false,asleep:false})
  const cities=g.cities.filter(c=>sight.has(c.tile)).map(c=>{
    if(c.owner===me) return c
    const {id,owner,founder,tile,name,population,founded}=c
    return {id,owner,founder,tile,name,population,founded,building:'',buildings:[],food:0,production:0,purchased:undefined}
  })
  const claims=g.modern?improvementClaims(g.cities,me):undefined
  const improvements=Object.fromEntries(Object.entries(g.improvements).filter(([id])=>sight.has(+id)))
  return {...(g.mapSeed===undefined?{}:{mapSeed:g.mapSeed}),difficulty:g.difficulty??'normal',me,turn:g.turn,winner:g.winner,reason:g.reason,players,
    ...(g.modern?{modern:true,claims,milestones:g.players.map(p=>p.projects.slice()),exchanges:portfolio(g,me)}:{}),
    ...(g.frontier?{frontier:{...g.frontier}}:{}),
    ...(g.frontier&&g.trade?{trade:g.trade}:{}),
    self:{...self,news:self.news.slice(),progress:players[me].progress},units,cities,improvements,visible:[...sight],explored:self.explored,
    relations:g.relations[me],...sumIncome(g,me,claims)}
}
export function researchTarget(p:Empire) {
  return nextTech(p.goal,p.techs,p.program)||nextTech('mars',p.techs,p.program)
}
