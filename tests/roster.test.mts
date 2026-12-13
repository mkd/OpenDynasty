// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextTech, production, techs } from '../src/earth/content.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { land, neighbors, terrain } from '../src/earth/geography.ts'
import { stepToward } from '../src/earth/orders.ts'
import { runBot } from '../src/earth/rival.ts'
import { kinds, roster, usesCitizen, type Kind } from '../src/earth/roster.ts'
import { availableMoves, buildError, cost, growth, movement, passable } from '../src/earth/rules.ts'
import { addUnit } from '../src/earth/state.ts'
import type { Game, Unit } from '../src/earth/types.ts'

// Keep the other human seat alive. No starting units share the test harbor.
function capital(civ='japan') {
  const start=createGame([civ,'rome'],0)
  const settler=start.units.find(u=>u.owner===0 && u.kind==='settler')!
  const g=applyCommand(start,0,{type:'found',unit:settler.id})
  g.units=g.units.filter(u=>u.owner!==0)
  return g
}
const train=(g:Game,choice:Kind)=>applyCommand(g,0,{type:'build',city:g.cities[0].id,choice})
const round=(g:Game)=>applyCommand(applyCommand(g,0,{type:'end'}),1,{type:'end'})
const move=(g:Game,u:Unit,tile:number,type:'move'|'goto'='move')=>applyCommand(g,0,{type,unit:u.id,tile})
const moves=(g:Game,u:Unit)=>availableMoves(u,g.players[0],g.units,g.cities,g.relations[0],g.improvements)

test('all 90 units unlock through the research tree and train at their listed costs',()=>{
  assert.equal(kinds.length,90)
  assert.deepEqual(Object.keys(production).filter(k=>production[k].category==='unit').sort(),[...kinds].sort())
  assert.deepEqual(kinds.filter(k=>!roster[k].requires).sort(),['explorer','settler','warrior','worker'])
  assert.deepEqual(kinds.filter(usesCitizen).sort(),['migrant','nomad','pioneer','seed','settler'])
  const start=capital()
  for(const kind of kinds) {
    const meta=roster[kind], g=structuredClone(start), p=g.players[0], c=g.cities[0]
    assert.ok(meta.moves>0 && meta.sight>0 && meta.cost>0,kind)
    assert.equal(production[kind].cost,meta.cost,kind)
    // Learn the prerequisites first, then verify the final discovery is
    // enforced by both the order preview and the authoritative server.
    for(const goal of [meta.domain==='sea'?'sailing':'',meta.requires]) {
      if(!goal || p.techs.includes(goal)) continue
      assert.ok(Object.hasOwn(techs,goal),kind)
      let step=nextTech(goal,p.techs)
      while(step!==goal) {
        assert.ok(step && !p.techs.includes(step),kind)
        p.techs.push(step)
        step=nextTech(goal,p.techs)
      }
      if(goal===meta.requires) {
        assert.equal(buildError(c,kind,p,g.cities),'Requires '+techs[goal].name,kind)
        assert.throws(()=>train(g,kind),/Requires/,kind)
      }
      p.techs.push(goal)
    }
    assert.equal(buildError(c,kind,p,g.cities),'',kind)
    c.population=3
    c.production=meta.cost-1
    const queued=train(g,kind)
    const output=project(queued,0).yields[c.id].production
    const finished=round(queued), town=finished.cities[0]
    const recruits=finished.units.filter(u=>u.owner===0)
    assert.equal(recruits.length,1,kind)
    const u=recruits[0]
    assert.equal(u.kind,kind)
    assert.equal(u.tile,c.tile,kind)
    assert.equal(u.moves,movement(kind,finished.players[0]),kind)
    assert.equal(u.origin,['migrate','trade'].includes(meta.skill)?c.id:undefined,kind)
    assert.equal(town.production,output-1,kind)
    assert.equal(town.population,usesCitizen(kind)?2:3,kind)
    assert.equal(town.building,'governor',kind)
  }
})

test('fully funded settlers and migrants wait for growth and leave one citizen behind',()=>{
  for(const kind of kinds.filter(usesCitizen)) {
    const g=capital(), city=g.cities[0]
    g.players[0].techs=Object.keys(techs)
    city.production=roster[kind].cost
    const waiting=round(train(g,kind))
    assert.equal(waiting.cities[0].population,1,kind)
    assert.equal(waiting.cities[0].building,kind)
    assert.ok(!waiting.units.some(u=>u.owner===0),kind)
    waiting.cities[0].food=growth(city)-1
    const ready=round(waiting)
    assert.equal(ready.cities[0].population,1,kind)
    assert.equal(ready.units.find(u=>u.owner===0)?.kind,kind)
  }
})

test('every ship needs sailing and a navigable shoreline, including late research vessels',()=>{
  const inland=capital('egypt'), port=capital()
  inland.players[0].techs=Object.keys(techs)
  port.players[0].techs=Object.keys(techs).filter(t=>t!=='sailing')
  const ships=kinds.filter(k=>roster[k].domain==='sea')
  assert.equal(ships.length,20)
  for(const kind of ships) {
    assert.throws(()=>train(inland,kind),/harbor/,kind)
    assert.throws(()=>train(port,kind),/Sailing/,kind)
  }
})

test('completing Sailing unlocks a working coastal route for a newly trained scout',()=>{
  const g=capital(), p=g.players[0]
  p.techs=['pottery']
  p.science=cost('sailing')-1
  assert.throws(()=>train(g,'boat'),/Sailing/)
  const learned=round(applyCommand(g,0,{type:'research',choice:'sailing'}))
  assert.ok(learned.players[0].techs.includes('sailing'))
  learned.cities[0].production=roster.boat.cost-1
  const ready=round(train(learned,'boat'))
  const boat=ready.units.find(u=>u.owner===0 && u.kind==='boat')!
  const sea=neighbors(boat.tile).find(i=>terrain[i]==='coast')!
  const next=neighbors(sea).find(i=>terrain[i]==='coast')!
  const sailed=move(ready,boat,next,'goto')
  const arrived=sailed.units.find(u=>u.id===boat.id)!
  assert.equal(arrived.tile,next)
  assert.equal(arrived.target,null)
  assert.equal(arrived.moves,boat.moves-2)
})

test('sea units can leave and return to friendly ports, but cannot take land shortcuts',()=>{
  const g=capital(), home=g.cities[0].tile
  const coast=neighbors(home).find(i=>terrain[i]==='coast')!
  const inland=neighbors(home).find(land)!
  g.players[0].techs=['pottery','sailing']
  const ship=addUnit(g,0,'boat',home)
  assert.deepEqual(moves(g,ship),[coast])
  assert.throws(()=>move(g,ship,inland),/out of reach/)
  assert.throws(()=>move(g,ship,inland,'goto'),/No route/)
  const sailed=move(g,ship,coast,'goto')
  const atSea=sailed.units.find(u=>u.id===ship.id)!
  assert.equal(atSea.tile,coast)
  assert.ok(moves(sailed,atSea).includes(home))
  const docked=move(sailed,atSea,home,'goto')
  assert.equal(docked.units.find(u=>u.id===ship.id)?.tile,home)
})

test('an enemy ship blocks automatic passage through the only harbor exit',()=>{
  const g=capital(), home=g.cities[0].tile
  const coast=neighbors(home).find(i=>terrain[i]==='coast')!
  const beyond=neighbors(coast).find(i=>terrain[i]==='coast')!
  g.players[0].techs=['pottery','sailing']
  const escort=addUnit(g,0,'trireme',home), civilian=addUnit(g,0,'boat',home)
  assert.equal(stepToward(g,escort,beyond),coast)
  const rival=addUnit(g,1,'boat',coast)
  assert.ok(!moves(g,escort).includes(coast))
  assert.throws(()=>move(g,escort,coast),/occupied/)
  g.relations[0][1]=g.relations[1][0]='war'
  assert.ok(moves(g,escort).includes(coast))
  assert.ok(!moves(g,civilian).includes(coast))
  for(const target of [coast,beyond]) assert.throws(()=>move(g,escort,target,'goto'),/No route/)
  const battle=move(g,escort,coast)
  assert.equal(battle.units.find(u=>u.id===escort.id)?.tile,coast)
  assert.ok(!battle.units.some(u=>u.id===rival.id))
})

test('coastal travel, ocean navigation and air routes obey separate terrain rules',()=>{
  const g=capital(), p=g.players[0]
  const coast=terrain.findIndex((kind,i)=>kind==='coast' && neighbors(i).some(t=>terrain[t]==='ocean'))
  const ocean=neighbors(coast).find(i=>terrain[i]==='ocean')!
  const ice=terrain.indexOf('ice')
  const walker=addUnit(g,0,'worker',coast)
  const ship=addUnit(g,0,'boat',coast)
  const flyer=addUnit(g,0,'sensor',coast)
  assert.ok(!passable(coast,p,walker.kind))
  assert.ok(passable(ice,p,flyer.kind))
  assert.ok(!passable(ice,p,ship.kind))
  assert.equal(move(g,flyer,ocean,'goto').units.find(u=>u.id===flyer.id)?.tile,ocean)
  p.techs.push('sailing')
  assert.ok(passable(coast,p,walker.kind))
  for(const u of [walker,ship]) {
    assert.ok(!moves(g,u).includes(ocean))
    assert.throws(()=>move(g,u,ocean,'goto'),/No route/)
  }
  p.techs.push('navigation')
  for(const u of [walker,ship]) {
    assert.ok(moves(g,u).includes(ocean))
    assert.equal(move(g,u,ocean,'goto').units.find(x=>x.id===u.id)?.tile,ocean)
  }
})

test('air units may challenge a garrison but cannot occupy a foreign city',()=>{
  const start=capital()
  const settler=start.units.find(u=>u.owner===1 && u.kind==='settler')!
  const g=applyCommand(start,1,{type:'found',unit:settler.id})
  const town=g.cities.find(c=>c.owner===1)!
  g.relations[0][1]=g.relations[1][0]='war'
  const source=neighbors(town.tile).find(t=>!g.units.some(u=>u.tile===t))!
  const air=addUnit(g,0,'biplane',source)
  const scout=addUnit(g,0,'sensor',source)
  assert.throws(()=>move(g,air,town.tile),/occupied/)
  const defender=addUnit(g,1,'militia',town.tile)
  defender.hp=1
  assert.throws(()=>move(g,scout,town.tile),/occupied/)
  const next=move(g,air,town.tile)
  assert.ok(!next.units.some(u=>u.id===defender.id))
  assert.equal(next.units.find(u=>u.id===air.id)?.tile,source)
  assert.equal(next.cities.find(c=>c.id===town.id)?.owner,1)
})

test('a rival with a threatened capital recruits from its unlocked land roster',()=>{
  function choice(known:string[]) {
    const g=capital('egypt'), p=g.players[0]
    p.bot=true
    p.techs=known
    g.relations[0][1]=g.relations[1][0]='war'
    runBot(g,0)
    const kind=g.cities[0].building as Kind
    assert.ok(roster[kind]?.combat)
    assert.equal(roster[kind].domain,'land')
    assert.equal(buildError(g.cities[0],kind,p,g.cities),'')
    return kind
  }
  assert.equal(choice([]),'warrior')
  assert.notEqual(choice(['pottery','wheel','farming','stone','metal']),'warrior')
})
