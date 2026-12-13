// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { addUnit, news, observe } from '../src/earth/state.ts'
import { combatCue, mission, readyForOrders } from '../src/earth/duty.ts'
import { coord, terrain } from '../src/earth/geography.ts'
import { localDefense, movement } from '../src/earth/rules.ts'
import { migrateGame } from '../src/earth/migration.ts'
import { roster } from '../src/earth/roster.ts'
import type { Command, Game } from '../src/earth/types.ts'

// An uninterrupted east-west strip of land away from the starting homelands.
// Keep the original settlers so losses on the test field do not end a game.
const field=coord(-97,40)
function world(bot=false) {
  const g=bot ? createGame(['egypt'],1) : createGame(['egypt','japan'],0)
  g.units=g.units.filter(u=>u.kind==='settler')
  return g
}
const issue=(g:Game,c:Command,seat=0)=>applyCommand(g,seat,c)
const round=(g:Game)=>issue(issue(g,{type:'end'}),{type:'end'},1)
const reload=(g:Game)=>migrateGame(JSON.parse(JSON.stringify(g)))
function unit(g:Game,id:number) {
  const u=g.units.find(x=>x.id===id)
  assert.ok(u,'No unit '+id)
  return u
}
function found(g:Game,tile:number,owner=0) {
  const settler=addUnit(g,owner,'settler',tile)
  return issue(g,{type:'found',unit:settler.id},owner)
}
function declare(g:Game) {
  observe(g,0)
  observe(g,1)
  return issue(g,{type:'diplomacy',player:1,choice:'war'})
}

test('fortification needs an entire round, persists while holding and ends on a move',()=>{
  let g=world()
  const guard=addUnit(g,0,'militia',field)
  const attacker=addUnit(g,1,'warrior',field+1)
  g=declare(g)
  const fort=issue(g,{type:'fortify',unit:guard.id})
  assert.equal(unit(fort,guard.id).stance,'fortifying')
  assert.equal(unit(fort,guard.id).moves,0)
  assert.equal(localDefense(unit(fort,guard.id),fort.units),0)
  const ready=round(reload(fort))
  const defender=unit(ready,guard.id)
  assert.equal(defender.stance,'fortified')
  assert.equal(readyForOrders(defender),false)
  const bonus=Math.ceil(roster.militia.power*.35)+4
  assert.equal(localDefense(defender,ready.units),bonus)
  const attack={type:'move',unit:attacker.id,tile:field} as const
  const held=issue(ready,attack,1),early=issue(fort,attack,1)
  assert.ok(unit(held,guard.id).hp>unit(early,guard.id).hp)
  assert.equal(unit(held,guard.id).stance,'fortified')
  assert.equal(unit(held,attacker.id).task,'clash')
  const moved=issue(ready,{type:'move',unit:guard.id,tile:field-1})
  assert.equal(unit(moved,guard.id).stance,undefined)
  assert.equal(localDefense(unit(moved,guard.id),moved.units),0)
})

test('ineligible units, spent movement and orders for a foreign seat are rejected atomically',()=>{
  const g=world()
  const spent=addUnit(g,0,'warrior',field)
  spent.moves--
  const civilians=addUnit(g,0,'worker',field)
  const enemy=addUnit(g,1,'warrior',field+1)
  const flying=addUnit(g,0,'biplane',field)
  const embarked=addUnit(g,0,'warrior',terrain.indexOf('coast'))
  const original=structuredClone(g)
  for(const u of [spent,civilians,flying,embarked])
    assert.throws(()=>issue(g,{type:'fortify',unit:u.id}),/fresh combat/)
  for(const type of ['fortify','wait','recover','sentry','mission','wake'] as const)
    assert.throws(()=>issue(g,{type,unit:enemy.id}),/your units/)
  assert.throws(()=>issue(g,{type:'recover',unit:spent.id}),/healthy/)
  assert.throws(()=>issue(g,{type:'mission',unit:civilians.id}),/No special mission/)
  assert.deepEqual(g,original)
})

test('a sentry ignores peaceful neighbors, wakes once at range two and respects pending truces',()=>{
  let g=world()
  const watch=addUnit(g,0,'explorer',field)
  const neighbor=addUnit(g,1,'warrior',field+3)
  g=issue(g,{type:'auto',unit:watch.id})
  g=issue(g,{type:'sentry',unit:watch.id})
  assert.equal(unit(g,watch.id).auto,false)
  const step={type:'move',unit:neighbor.id,tile:field+2} as const
  const peaceful=issue(g,step,1)
  assert.equal(unit(peaceful,watch.id).stance,'sentry')
  const declared=declare(peaceful)
  assert.equal(unit(declared,watch.id).stance,undefined)
  const hostile=declare(g)
  assert.equal(unit(hostile,watch.id).stance,'sentry')
  const pending=issue(hostile,{type:'diplomacy',player:1,choice:'offer'})
  const alerted=issue(reload(pending),step,1)
  assert.ok(readyForOrders(unit(alerted,watch.id)))
  assert.throws(()=>issue(alerted,{type:'sentry',unit:watch.id}),/hostile/)
  const reports=round(alerted).players[0].news.filter(n=>n.text.includes('spotted'))
  assert.equal(reports.length,1)
  assert.equal(reports[0].tile,field)
})

test('a rival declaration during rollover wakes sentries even if no hostile unit moves',()=>{
  // Seat three becomes expansionist when it controls three cities. At its
  // diplomacy check it can declare war without issuing a single move.
  let g=createGame(['egypt','japan','norse','rome'],0)
  g.units=g.units.filter(u=>u.kind==='settler')
  g=found(g,field)
  for(const gap of [3,6,9]) g=found(g,field+gap,3)
  g.units=g.units.filter(u=>u.owner!==3)
  const watch=addUnit(g,0,'warrior',field)
  const visitor=addUnit(g,3,'caravan',field+2)
  observe(g,3)
  g.players[3].bot=true
  g.turn=23
  g=issue(g,{type:'sentry',unit:watch.id})
  for(const seat of [0,1,2]) g=issue(g,{type:'end'},seat)
  assert.equal(g.turn,24)
  assert.equal(g.relations[0][3],'war')
  assert.equal(unit(g,visitor.id).tile,visitor.tile)
  assert.ok(readyForOrders(unit(g,watch.id)))
  assert.equal(g.players[0].news.filter(event=>event.text.includes('spotted')).length,1)
})

test('a new garrison entering sight at harvest wakes a sentry before orders resume',()=>{
  let g=found(world(),field+2,1)
  const watch=addUnit(g,0,'warrior',field)
  g=declare(g)
  g=issue(g,{type:'sentry',unit:watch.id})
  const city=g.cities[0]
  city.production=roster.warrior.cost
  g=issue(g,{type:'build',city:city.id,choice:'warrior'},1)
  assert.equal(unit(g,watch.id).stance,'sentry')
  const next=round(g)
  assert.ok(next.units.some(u=>u.owner===1 && u.tile===city.tile && u.kind==='warrior'))
  assert.ok(readyForOrders(unit(next,watch.id)))
})

test('wait expires at rollover, wake cancels orders without restoring movement and recovery ends at full health',()=>{
  let g=world()
  const scout=addUnit(g,0,'explorer',field)
  g=issue(g,{type:'goto',unit:scout.id,tile:field+6})
  assert.equal(unit(g,scout.id).target,field+6)
  g=issue(g,{type:'wake',unit:scout.id})
  assert.equal(unit(g,scout.id).target,null)
  assert.equal(unit(g,scout.id).moves,0)
  assert.throws(()=>issue(g,{type:'wait',unit:scout.id}),/spent/)
  g=issue(round(g),{type:'wait',unit:scout.id})
  assert.equal(unit(g,scout.id).task,'wait')
  assert.equal(readyForOrders(unit(g,scout.id)),false)
  g=round(reload(g))
  assert.equal(unit(g,scout.id).task,undefined)
  assert.ok(readyForOrders(unit(g,scout.id)))
  unit(g,scout.id).hp=58
  g=issue(g,{type:'recover',unit:scout.id})
  for(const hp of [76,94,100]) {
    g=round(reload(g))
    const u=unit(g,scout.id)
    assert.equal(u.hp,hp)
    assert.equal(readyForOrders(u),hp===100)
    assert.equal(u.stance,hp===100?undefined:'recover')
  }
})

test('a real bot attack interrupts recovery and signals the defender even after the news rolls over',()=>{
  let g=world(true)
  const defender=addUnit(g,0,'warrior',field)
  defender.hp=92
  addUnit(g,1,'warrior',field+1)
  g=issue(declare(g),{type:'recover',unit:defender.id})
  const before=project(g,0).self
  const next=issue(reload(g),{type:'end'})
  assert.equal(next.turn,g.turn+1)
  assert.ok(unit(next,defender.id).hp<defender.hp)
  assert.ok(readyForOrders(unit(next,defender.id)))
  assert.equal(next.players[0].defenses,1)
  assert.equal(next.players[1].battles,1)
  assert.equal(combatCue(g.players[1],next.players[1]),'battle')
  for(let i=0;i<90;i++) news(next,0,'Later event')
  const after=project(reload(next),0).self
  assert.ok(after.news.every(n=>n.text==='Later event'))
  assert.equal(combatCue(before,after),'defend')
  assert.equal(combatCue(after,after),undefined)
  assert.equal(combatCue(before,{...after,defenses:4}),'defend')
})

test('a city changes hands once and a surviving garrison blocks occupation',()=>{
  const g=found(world(),field+1,1)
  const attacker=addUnit(g,0,'warrior',field)
  const defender=addUnit(g,1,'warrior',field+1)
  const war=declare(g)
  const attack={type:'move',tile:field+1,unit:attacker.id} as const
  const clash=issue(war,attack)
  assert.equal(clash.cities[0].owner,1)
  assert.equal(unit(clash,attacker.id).tile,field)
  assert.equal(combatCue(war.players[0],clash.players[0]),'battle')
  assert.equal(combatCue(war.players[1],clash.players[1]),'defend')
  const empty=structuredClone(war)
  empty.units=empty.units.filter(u=>u.id!==defender.id)
  const taken=issue(empty,attack)
  assert.equal(taken.cities[0].owner,0)
  assert.equal(unit(taken,attacker.id).moves,0)
  assert.equal(taken.players[0].captures,1)
  assert.equal(combatCue(empty.players[0],taken.players[0]),'capture')
  assert.equal(taken.players[1].losses,1)
  assert.equal(combatCue(empty.players[1],taken.players[1]),'defend')
  unit(war,defender.id).hp=1
  const fallen=issue(war,attack)
  assert.equal(fallen.players[0].battles,1)
  assert.equal(fallen.players[0].captures,1)
  assert.equal(fallen.players[1].losses,1)
  assert.equal(combatCue(war.players[0],fallen.players[0]),'capture')
  assert.equal(combatCue(war.players[1],fallen.players[1]),'defend')
})

test('a rival taking an undefended city during rollover still gives the owner an incoming cue',()=>{
  const g=found(world(true),field)
  addUnit(g,1,'warrior',field+1)
  const war=declare(g)
  const before=project(war,0).self
  const next=issue(war,{type:'end'})
  assert.equal(next.cities.find(c=>c.tile===field)?.owner,1)
  const after=project(reload(next),0).self
  assert.equal(after.losses,1)
  assert.equal(combatCue(before,after),'defend')
})

test('air and single-use attacks register combat without taking the defender’s city',()=>{
  for(const kind of ['biplane','missile'] as const) {
    const g=found(world(),field+1,1)
    const attacker=addUnit(g,0,kind,field)
    const move={type:'move',unit:attacker.id,tile:field+1} as const
    const war=declare(g)
    assert.throws(()=>issue(war,move),/out of reach/)
    const defender=addUnit(war,1,'warrior',field+1)
    defender.hp=1
    const next=issue(war,move)
    assert.ok(!next.units.some(x=>x.id===defender.id))
    assert.equal(next.cities[0].owner,1)
    assert.equal(next.players[1].defenses,1)
    if(kind==='biplane') assert.equal(unit(next,attacker.id).tile,field)
    else assert.ok(!next.units.some(u=>u.id===attacker.id))
  }
})

function train(kind:'caravan'|'migrant',population=2) {
  let g=found(found(world(),field),field+3)
  const home=g.cities[0]
  home.population=population
  home.production=roster[kind].cost
  g.players[0].techs=['pottery','writing']
  g=issue(g,{type:'build',city:home.id,choice:kind})
  return round(g)
}

test('trained caravans remember their origin, obey friendly delivery rules and pay once by hex distance',()=>{
  let g=train('caravan')
  const caravan=g.units.find(u=>u.kind==='caravan')!
  assert.equal(caravan.origin,g.cities[0].id)
  assert.equal(g.cities[0].population,2)
  const deliver={type:'mission',unit:caravan.id} as const
  assert.throws(()=>issue(g,deliver),/another friendly city/)
  g=issue(g,{type:'goto',unit:caravan.id,tile:field+3})
  assert.throws(()=>issue(g,deliver),/movement left/)
  g=round(reload(g))
  g=issue(g,{type:'move',unit:caravan.id,tile:field+3})
  const view=project(g,0)
  const quote=mission(unit(g,caravan.id),view.self,view.units,view.cities)
  const gold=roster.caravan.cost*2+9
  assert.equal(quote?.gold,gold)
  const paid=applyCommand(g,0,{...deliver,gold:9999,origin:0})
  assert.equal(paid.players[0].gold,g.players[0].gold+gold)
  assert.ok(!paid.units.some(u=>u.id===caravan.id))
  assert.throws(()=>issue(paid,deliver),/your units/)
  const far=found(g,field+18)
  unit(far,caravan.id).tile=field+18
  assert.equal(issue(far,deliver).players[0].gold-far.players[0].gold,roster.caravan.cost*2+50)
  far.cities.at(-1)!.owner=1
  assert.throws(()=>issue(far,deliver),/another friendly city/)
})

test('migration spends one citizen, preserves the last citizen and honors both population caps',()=>{
  const blocked=train('migrant',1)
  assert.ok(!blocked.units.some(u=>u.kind==='migrant'))
  assert.equal(blocked.cities[0].production,roster.migrant.cost)
  const g=train('migrant')
  const migrant=g.units.find(u=>u.kind==='migrant')!
  assert.equal(g.cities[0].population,1)
  assert.equal(migrant.origin,g.cities[0].id)
  const join={type:'mission',unit:migrant.id} as const
  assert.throws(()=>issue(g,join),/another friendly city/)
  migrant.tile=field+3
  const city=g.cities[1]
  city.population=12
  assert.throws(()=>issue(g,join),/capacity/)
  g.players[0].techs.push('biology')
  const joined=issue(reload(g),join)
  assert.equal(joined.cities[1].population,13)
  assert.ok(!joined.units.some(u=>u.id===migrant.id))
  city.population=20
  assert.throws(()=>issue(g,join),/capacity/)
})

test('delegations and surveys require a foreign city and award only their role’s resources',()=>{
  for(const kind of ['emissary','diplomat','spy'] as const) {
    const g=found(world(),field+2,1)
    const envoy=addUnit(g,0,kind,field)
    const send={type:'mission',unit:envoy.id} as const
    assert.throws(()=>issue(g,send),/foreign city/)
    const arrived=issue(g,{type:'move',unit:envoy.id,tile:field+1})
    const after=issue(arrived,send)
    const p=arrived.players[0],q=after.players[0],cost=roster[kind].cost
    assert.deepEqual([q.gold-p.gold,q.faith-p.faith,q.science-p.science],
      kind==='spy'?[0,0,5*cost]:[2*cost,cost,0])
    assert.ok(!after.units.some(u=>u.id===envoy.id))
    assert.equal(after.cities[0].owner,1)
  }
})

test('repairs heal only the local friendly stack, respect maximum health and consume the turn',()=>{
  const g=world()
  const repair=addUnit(g,0,'mechanic',field)
  const hurt=addUnit(g,0,'warrior',field)
  const away=addUnit(g,0,'worker',field+1)
  const rival=addUnit(g,1,'warrior',field-1)
  const mission={type:'mission',unit:repair.id} as const
  away.hp=rival.hp=33
  assert.throws(()=>issue(g,mission),/No damage/)
  hurt.hp=48
  repair.hp=86
  const resting=addUnit(g,0,'warrior',field)
  resting.hp=78
  const restingGroup=issue(issue(g,{type:'recover',unit:hurt.id}),{type:'recover',unit:resting.id})
  const fixed=issue(restingGroup,mission)
  assert.deepEqual([repair,hurt,away,rival].map(u=>unit(fixed,u.id).hp),[100,78,33,33])
  assert.equal(unit(fixed,hurt.id).stance,'recover')
  assert.equal(unit(fixed,resting.id).hp,100)
  assert.ok(readyForOrders(unit(fixed,resting.id)))
  assert.equal(unit(fixed,repair.id).moves,0)
  assert.equal(unit(fixed,repair.id).task,'repair')
  assert.throws(()=>issue(fixed,mission),/movement left/)
  assert.equal(unit(round(reload(fixed)),repair.id).task,undefined)
})

test('assignments, private origins and combat records survive a save without leaking to nearby opponents',()=>{
  let g=train('caravan')
  const caravan=g.units.find(u=>u.kind==='caravan')!
  addUnit(g,1,'explorer',field-1)
  const guard=addUnit(g,0,'militia',field),worker=addUnit(g,0,'worker',field)
  const scout=addUnit(g,0,'explorer',field),resting=addUnit(g,0,'warrior',field)
  g=issue(g,{type:'goto',unit:caravan.id,tile:field+3})
  g=issue(g,{type:'fortify',unit:guard.id})
  g=issue(g,{type:'wait',unit:worker.id})
  g=issue(g,{type:'auto',unit:scout.id})
  g=issue(g,{type:'sleep',unit:resting.id})
  g.players[0].battles=3
  g.players[0].defenses=1
  g.players[0].captures=2
  g.players[0].losses=1
  const saved=reload(g)
  const own=project(saved,0),other=project(saved,1)
  assert.deepEqual(own,project(g,0))
  assert.equal(unit(saved,guard.id).stance,'fortifying')
  assert.equal(unit(saved,worker.id).task,'wait')
  assert.equal(unit(saved,caravan.id).target,field+3)
  assert.equal(unit(saved,caravan.id).origin,g.cities[0].id)
  assert.equal(unit(saved,caravan.id).moves,0)
  assert.equal(unit(saved,scout.id).moves,movement('explorer',g.players[0]))
  for(const u of [guard,worker,caravan,scout,resting]) {
    assert.deepEqual(own.units.find(x=>x.id===u.id),unit(g,u.id))
    const visible=other.units.find(x=>x.id===u.id)
    assert.ok(visible)
    assert.equal(visible.auto,false)
    assert.equal(visible.asleep,false)
    assert.equal(visible.target,null)
    for(const key of ['task','origin','stance']) assert.ok(!(key in visible))
  }
  for(const key of ['battles','defenses','captures','losses']) assert.ok(!(key in other.players[0]))
  assert.deepEqual(round(saved),round(g))
})
