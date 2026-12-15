// SPDX-License-Identifier: AGPL-3.0-only
// node tests/economy-trials.mjs > economy.csv
// Run only in this process. No checkout, save or production rule is modified.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createHash } from 'node:crypto'

const earth=path=>new URL('../src/earth/'+path+'.ts',import.meta.url).href
const models=['classic','tiered','joint']
const policies=['conserve','spend']
const trial=globalThis.__economyTrial={model:'joint',spend:false}
function once(source,find,replace) {
  assert.equal(source.split(find).length,2,'Update benchmark hook for '+find)
  return source.replace(find,replace)
}
// Select the model at the canonical formula's default argument, so the
// projection, bots and harvest all get the same answer, including rounding.
// Keep the usual depot decision for every opponent under both policies.
const hooks=registerHooks({load(url,context,next) {
  const result=next(url,context)
  if(url===earth('commerce')) {
    const source=once(String(result.source),"'classic'='joint'","'classic'=globalThis.__economyTrial.model")
    result.source=once(source,'if(active(r)&&p.gold>=60','if((me!==0||globalThis.__economyTrial.spend)&&active(r)&&p.gold>=60')
  }
  return result
}})
const {createGame,applyCommand,project}=await import(earth('engine'))
const {withWorld}=await import(earth('geography'))
const {alliance,botCommerce,investment,settleExchanges}=await import(earth('commerce'))
const {botCharter}=await import(earth('charter'))
const {runBot}=await import(earth('rival'))
const {order}=await import(earth('orders'))
const {growth,strength}=await import(earth('rules'))
const {alternatives}=await import(earth('upgrades'))
const {roster}=await import(earth('roster'))
const {civs}=await import(earth('content'))
hooks.deregister()

function pilot(g,stats) {
  const p=g.players[0]
  runBot(g,0)
  settleExchanges(g)
  const gold=p.gold
  botCommerce(g,0)
  stats.depots+=(gold-p.gold)/investment
  // Follow the same founding tradition and dedication in both arms. Reserve
  // policy stops here. Only the spend arm uses assemblies after dedication.
  if(!p.heritage||!p.patron||trial.spend) {
    const faith=p.faith
    botCharter(g,0)
    if(faith-p.faith===60) stats.assemblies++
  }
  if(!trial.spend) return
  const v=project(g,0)
  const homes=v.cities.filter(c=>c.owner===0)
  // One available retraining per turn. Require a stronger unit and retain
  // enough gold for a new depot. Never divert a moving unit or civilian.
  for(const u of v.units) {
    if(u.owner!==0||!roster[u.kind].combat||u.target!==null||!homes.some(c=>c.tile===u.tile)) continue
    const option=alternatives(v,u).find(o=>!o.problem&&p.gold>=o.price+investment&&
      strength({...u,kind:o.kind},p)>strength(u,p))
    if(!option) continue
    order(g,0,{type:'upgrade',unit:u.id,choice:option.kind})
    stats.retraining+=option.price
    stats.upgrades++
    break
  }
  if(!p.patron||p.faith<40) return
  const cap=p.techs.includes('biology')?20:12
  const wait=c=>(growth(c)-c.food)/v.yields[c.id].food
  const slow=homes.filter(c=>c.population<cap&&wait(c)>1).sort((a,b)=>wait(b)-wait(a))[0]
  if(slow) {
    order(g,0,{type:'festival',city:slow.id})
    stats.festivals++
  }
}
function snapshot(g) {
  let science=0,allies=0,joint=0,bonus=0,alive=0
  g.players.forEach((p,i)=>{
    if(p.eliminated) return
    const v=project(g,i)
    const a=v.partnership
    const base=Object.values(v.yields).reduce((sum,y)=>sum+y.science,0)
    assert.equal(a.science,alliance(base,a.allies,a.joint,trial.model).science)
    assert.equal(v.income.science,base+a.science+a.trade.science)
    alive++
    science+=v.income.science
    allies+=a.allies
    joint+=a.joint
    bonus+=a.science
  })
  return {alive,pairs:allies/2,linkedPairs:joint/2,science,bonus}
}
function play(original,model,policy) {
  let g=structuredClone(original)
  trial.model=model
  trial.spend=policy==='spend'
  const stats={depots:0,upgrades:0,retraining:0,festivals:0,assemblies:0}
  const seats=g.players.length
  let sample
  while(g.winner===null&&g.turn<=350) {
    if(g.turn===80) sample=snapshot(g)
    withWorld(g.mapSeed,()=>pilot(g,stats),seats)
    g=applyCommand(g,0,{type:'end'})
  }
  assert.ok(sample,'The comparison must precede victory')
  assert.notEqual(g.winner,null,'Unfinished at turn 350')
  if(!trial.spend) assert.equal(Object.values(stats).reduce((n,v)=>n+v,0),0)
  const winner=g.players[g.winner],player=g.players[0]
  return {map:g.mapSeed??'Earth',seats,model,policy,...sample,
    turn:g.turn,winner:winner.civ,seat:g.winner,mars:Number(winner.projects.includes('colony')),
    gold:player.gold,faith:player.faith,winnerGold:winner.gold,winnerFaith:winner.faith,...stats}
}

const groups=new Map()
const hash=createHash('sha256')
let header=true
function record(group,civ,seats,seed,rules) {
  const start=createGame([civ],seats-1,seed,'normal',false,true)
  for(const model of rules) for(const policy of policies) {
    const row={group,civ,...play(start,model,policy)}
    if(header) {console.log(Object.keys(row).join(','));header=false}
    const line=Object.values(row).join(',')
    hash.update(line+'\n')
    console.log(line)
    const key=[group,seats,model,policy].join('/')
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(row)
  }
}
const maps=[undefined,17,123]
for(const seats of [2,8,16]) for(const seed of maps) record('main','finland',seats,seed,models)
// Exercise each starting bonus without choosing favorable starting locations.
// The first civilization listed for each gift plays the same three duels.
const gifts=new Set()
for(const [civ,{gift}] of Object.entries(civs)) if(!gifts.has(gift)) {
  gifts.add(gift)
  for(const seed of maps) record('gifts',civ,2,seed,['joint'])
}
for(const [key,rows] of groups) {
  const mean=key=>Number((rows.reduce((sum,r)=>sum+r[key],0)/rows.length).toFixed(1))
  const metrics=['pairs','linkedPairs','science','bonus','turn','gold','faith','depots','upgrades','festivals','assemblies']
  const result=Object.fromEntries(metrics.map(k=>[k,mean(k)]))
  console.error(key,JSON.stringify({...result,wins:rows.filter(r=>r.seat===0).length,runs:rows.length}))
}
console.error('CSV data rows SHA-256',hash.digest('hex'))
