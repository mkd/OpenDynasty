// SPDX-License-Identifier: AGPL-3.0-only
import { civs, nextTech } from './content.ts'
import { WIDTH, coord, land, nearestTile, neighbors, terrain, distance } from './geography.ts'
import { cityIncome, movement, radius, progress } from './rules.ts'
import type { Game, Empire, Kind, Leader, Unit, View, Yield } from './types.ts'

export function check(value:unknown, message:string):asserts value {
  if(!value) throw new Error(message)
}
export function news(g:Game,owner:number,text:string,tile?:number) {
  const events=g.players[owner].news
  events.push(tile===undefined ? {turn:g.turn,text} : {turn:g.turn,text,tile})
  if(events.length>80) events.shift()
}
export function addUnit(g:Game,owner:number,kind:Kind,tile:number) {
  const unit:Unit={id:g.nextId++,owner,kind,tile,hp:100,moves:movement(kind,g.players[owner]),target:null,auto:false,asleep:false}
  g.units.push(unit)
  return unit
}
function empire(civ:string,bot:boolean):Empire {
  return {civ,bot,ready:false,eliminated:false,government:'clan',religion:'',era:0,progress:0,gold:15,faith:0,
    goal:'farming',techs:[],science:0,projects:[],news:[],founded:0,explored:[],contacts:[],policyTurn:0}
}
export function visible(g:Game,owner:number) {
  const seen=new Set<number>()
  function reveal(tile:number,r:number) {
    for(const i of radius(tile,r)) if(r===2 || distance(tile,i)<r || Math.hypot(
      Math.min(Math.abs(tile%WIDTH-i%WIDTH),WIDTH-Math.abs(tile%WIDTH-i%WIDTH)),Math.floor(tile/WIDTH)-Math.floor(i/WIDTH))<=r+.4) seen.add(i)
  }
  for(const u of g.units) if(u.owner===owner) reveal(u.tile,u.kind==='explorer'?4:2)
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
      news(g,a,'First contact with '+civs[g.players[b].civ].name+'. Diplomacy is open.')
    }
  }
}
export function origin(civ:string) {
  const location=civs[civ], center=coord(location.lon,location.lat)
  return nearestTile(center,i=>land(i)&&terrain[i]!=='mountains')
}
export function createGame(humans:string[],bots:number):Game {
  const count=humans.length+bots
  check(humans.length && count>=2 && count<=8 && Number.isInteger(bots) && bots>=0,'A game needs two to eight participants.')
  check(humans.every(c=>Object.hasOwn(civs,c)) && new Set(humans).size===humans.length,'Choose different civilizations.')
  const names=[...humans]
  // Place some neighbors close enough for early diplomacy, others overseas.
  const pool=Object.keys(civs).filter(c=>!names.includes(c))
  while(names.length<count) {
    const gap=(c:string)=>Math.min(...names.map(other=>distance(origin(other),origin(c))))
    const aim=names.length%2===1?10:50
    pool.sort((a,b)=>Math.abs(gap(a)-aim)-Math.abs(gap(b)-aim))
    names.push(pool.shift()!)
  }
  const game:Game={version:2,turn:1,winner:null,reason:'',units:[],cities:[],improvements:{},nextId:1,
    players:names.map((name,i)=>empire(name,i>=humans.length)),relations:names.map(()=>names.map(()=>'peace'))}
  const starts=names.map(origin)
  names.forEach((name,i)=>{
    const start=starts[i]
    addUnit(game,i,'settler',start)
    const free=(t:number)=>land(t)&&!starts.includes(t)&&!game.units.some(u=>u.tile===t)
    const tiles=[...neighbors(start),...radius(start,2).filter(t=>distance(start,t)===2)]
    for(const kind of ['worker','explorer','warrior'] as const) {
      const tile=tiles.find(free)??start
      addUnit(game,i,kind,tile)
    }
    news(game,i,'Settle your first city to begin research. Your homeland is '+civs[name].region+'.',start)
  })
  for(let i=0;i<count;i++) observe(game,i)
  return game
}
export function totals(g:Game,me:number) {
  const self=g.players[me]
  const income:Yield={food:0,production:0,science:0,gold:0,faith:0}
  const yields:Record<number,Yield>={}
  for(const city of g.cities) if(city.owner===me) {
    const value=cityIncome(city,self,g.improvements)
    yields[city.id]=value
    for(const key of Object.keys(income) as (keyof Yield)[]) income[key]+=value[key]
  }
  const alliances=g.relations[me].filter(x=>x==='allied').length
  income.gold+=2*alliances
  income.science+=Math.ceil(income.science*.1*alliances)
  return {income,yields}
}
export function project(g:Game,me:number):View {
  check(g.players[me],'No such seat.')
  const sight=visible(g,me), self=g.players[me]
  const players:Leader[]=g.players.map(p=>({
    civ:p.civ,bot:p.bot,ready:p.ready,eliminated:p.eliminated,era:p.era,
    government:p.government,religion:p.religion,progress:progress(p)
  }))
  const units=g.units.filter(u=>sight.has(u.tile)).map(u=>u.owner===me?u:{...u,target:null,auto:false,asleep:false})
  const cities=g.cities.filter(c=>sight.has(c.tile)).map(c=>c.owner===me?c:{...c,building:'',buildings:[],food:0,production:0})
  const improvements=Object.fromEntries(Object.entries(g.improvements).filter(([id])=>sight.has(+id)))
  return {me,turn:g.turn,winner:g.winner,reason:g.reason,players,self,units,cities,improvements,visible:[...sight],explored:self.explored,
    relations:g.relations[me],...totals(g,me)}
}
export function researchTarget(p:Empire) {
  return nextTech(p.goal,p.techs)||nextTech('mars',p.techs)
}
