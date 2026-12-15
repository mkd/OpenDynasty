// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { civs, projects, techs, year } from '../src/earth/content.ts'
import { coord, distance, land, neighbors, terrain, WIDTH } from '../src/earth/geography.ts'
import { radius } from '../src/earth/rules.ts'
import type { Command, Game, Kind } from '../src/earth/types.ts'

const end = {type:'end'} as const
const issue = (g:Game, c:Command, seat=0) => applyCommand(g,seat,c)
const round = (g:Game) => issue(issue(g,end),end,1)
const reload = (g:Game):Game => JSON.parse(JSON.stringify(g))
function unit(g:Game,kind:Kind,owner=0) {
  const match=g.units.find(u=>u.kind===kind && u.owner===owner)
  assert.ok(match, 'Expected a '+kind+' belonging to seat '+owner)
  return match
}
function found(g:Game,seat=0) {
  return issue(g,{type:'found',unit:unit(g,'settler',seat).id},seat)
}
function until(g:Game,done:(state:Game)=>boolean,maxRounds=100) {
  for(let i=0;i<maxRounds && !done(g);i++) g=round(g)
  assert.ok(done(g),'Objective not reached by turn '+g.turn)
  return g
}
const egypt = () => createGame(['egypt','china'],0)

test('the calendar advances a century per turn across the BC to AD boundary',()=>{
  assert.equal(year(1),'10,000 BC')
  assert.equal(year(2),'9,900 BC')
  assert.equal(year(80),'2,100 BC')
  assert.equal(year(100),'100 BC')
  assert.equal(year(101),'1 AD')
  assert.equal(year(102),'101 AD')
  assert.equal(year(121),'2,001 AD')
})

test('each civilization opens on Earth in 10,000 BC with four distinct starting roles',()=>{
  for(const name of Object.keys(civs)) {
    const g=createGame([name],1)
    assert.equal(g.turn,1)
    assert.equal(year(g.turn),'10,000 BC')
    assert.deepEqual(g.players.map(p=>p.bot),[false,true])
    assert.equal(g.players[0].civ,name)
    assert.equal(g.cities.length,0)
    for(const seat of [0,1]) {
      const owned=g.units.filter(u=>u.owner===seat)
      assert.deepEqual(owned.map(u=>u.kind).sort(),['explorer','settler','warrior','worker'])
      assert.equal(new Set(owned.map(u=>u.tile)).size,4)
      assert.ok(owned.every(u=>land(u.tile)&&u.moves>0))
    }
    const start=unit(g,'settler').tile, sight=project(g,0).visible
    assert.ok(radius(start,2).every(t=>sight.includes(t)))
    const settled=found(g)
    assert.equal(settled.cities[0].tile,start)
    assert.equal(settled.cities[0].name,civs[name].cities[0])
    assert.ok(!settled.units.some(u=>u.owner===0 && u.kind==='settler'))
  }
})

test('malformed, foreign, inaccessible and duplicate orders cannot mutate the world',()=>{
  for(const [names,bots] of [[[],2],[['egypt'],0],[['egypt'],16],[['bad'],1],[['rome','rome'],0]] as const) {
    assert.throws(()=>createGame([...names],bots))
  }
  const g=found(found(egypt()),1)
  const original=reload(g)
  const worker=unit(g,'worker').id
  for(const input of [null, [], {}, {type:'win'}, {type:'found',unit:worker},
    {type:'move',unit:worker,tile:unit(g,'worker',1).tile}, {type:'goto',unit:worker,tile:-1},
    {type:'move',unit:worker,tile:1.2}, {type:'sleep',unit:unit(g,'warrior',1).id},
    {type:'auto',unit:unit(g,'warrior').id}, {type:'build',city:g.cities[1].id,choice:'worker'},
    {type:'build',city:g.cities[0].id,choice:'colony'}, {type:'research',choice:'constructor'},
    {type:'government',choice:'democracy'}, {type:'religion',choice:'River Covenant'},
    {type:'diplomacy',player:1,choice:'war'}]) {
    assert.throws(()=>applyCommand(g,0,input),JSON.stringify(input))
  }
  assert.deepEqual(g,original)
  const waiting=issue(g,end)
  assert.equal(waiting.turn,g.turn)
  assert.throws(()=>issue(waiting,end))
  assert.throws(()=>issue(waiting,{type:'sleep',unit:worker}))
  assert.equal(issue(waiting,end,1).turn,g.turn+1)
  assert.deepEqual(issue(reload(waiting),end,1),round(g))
})

test('a square corner now requires two hex steps, including on an automatic route',()=>{
  const g=egypt(), settler=unit(g,'settler')
  const destination=settler.tile+WIDTH+1
  assert.ok(land(destination))
  assert.equal(distance(settler.tile,destination),2)
  assert.throws(()=>issue(g,{type:'move',unit:settler.id,tile:destination}),/out of reach/)
  const routed=issue(g,{type:'goto',unit:settler.id,tile:destination})
  const halfway=unit(routed,'settler')
  assert.ok(neighbors(settler.tile).includes(halfway.tile))
  assert.ok(neighbors(halfway.tile).includes(destination))
  assert.equal(halfway.target,destination)
  const arrived=until(reload(routed),s=>unit(s,'settler').target===null,2)
  assert.equal(unit(arrived,'settler').tile,destination)
})

test('sight follows complete hex rings for scouts, regular units and cities',()=>{
  const g=egypt()
  for(const kind of ['warrior','explorer'] as const) {
    const u=unit(g,kind)
    const view=project({...g,units:[u]},0)
    assert.deepEqual(new Set(view.visible),new Set(radius(u.tile,kind==='explorer'?4:2)))
  }
  const settled=found(g)
  const view=project({...settled,units:[]},0)
  assert.deepEqual(new Set(view.visible),new Set(radius(settled.cities[0].tile,3)))
})

test('a queued route survives reload and a settler cannot both move and found in one opening turn',()=>{
  const g=egypt()
  const settler=unit(g,'settler')
  const move=issue(g,{type:'move',unit:settler.id,tile:settler.tile+WIDTH})
  assert.equal(unit(move,'settler').moves,0)
  assert.throws(()=>found(move))
  assert.equal(found(round(move)).cities[0].tile,settler.tile+WIDTH)
  const goal=settler.tile+3*WIDTH
  const routed=issue(g,{type:'goto',unit:settler.id,tile:goal})
  assert.equal(unit(routed,'settler').target,goal)
  const arrived=until(reload(routed),state=>unit(state,'settler').target===null,5)
  assert.equal(unit(arrived,'settler').tile,goal)
  assert.deepEqual(arrived,until(routed,state=>unit(state,'settler').target===null,5))
})

test('cities grow, train a settler and resume autonomous production after expansion',()=>{
  const g=found(egypt()), capital=g.cities[0]
  const training=issue(g,{type:'build',city:capital.id,choice:'settler'})
  const done=until(training,s=>s.units.some(u=>u.owner===0&&u.kind==='settler'))
  assert.equal(done.cities[0].building,'governor')
  assert.throws(()=>found(done))
  const goal=capital.tile+3*WIDTH
  const travel=issue(done,{type:'goto',unit:unit(done,'settler').id,tile:goal})
  const reached=until(travel,s=>unit(s,'settler').tile===goal)
  const expanded=found(reached)
  assert.equal(expanded.cities.length,2)
  assert.notEqual(expanded.cities[1].name,capital.name)
  assert.equal(distance(expanded.cities[1].tile,capital.tile),3)
  assert.ok(project(expanded,0).income.science>project(reached,0).income.science)
  const grown=until(expanded,s=>s.cities[0].buildings.includes('granary'))
  assert.ok(grown.cities[0].population>1)
})

test('farm orders require Agriculture and improve the forecast only for nearby cities',()=>{
  const g=found(egypt()), worker=unit(g,'worker')
  const farm={type:'improve',unit:worker.id,choice:'farm'} as const
  assert.throws(()=>issue(g,farm))
  const learned=until(g,s=>s.players[0].techs.includes('farming'))
  const done=issue(learned,farm)
  assert.equal(done.improvements[worker.tile],'farm')
  assert.equal(unit(done,'worker').moves,0)
  assert.ok(project(done,0).income.food>project(learned,0).income.food)
  assert.throws(()=>issue(done,farm))
  assert.deepEqual(project(done,1).improvements,{})
})

test('automation explores new tiles and workers seek usable land beyond a desert',()=>{
  const g=until(found(egypt()),s=>s.players[0].techs.includes('farming'))
  const worker=unit(g,'worker')
  const desert=neighbors(worker.tile).find(i=>terrain[i]==='desert')
  assert.ok(desert!==undefined)
  const moved=issue(g,{type:'move',unit:worker.id,tile:desert})
  const auto=issue(issue(moved,{type:'auto',unit:worker.id}),{type:'auto',unit:unit(g,'explorer').id})
  const later=until(auto,s=>Object.keys(s.improvements).length>0,5)
  assert.ok(project(later,0).explored.length>project(g,0).explored.length)
  assert.equal(later.improvements[desert],undefined)
  assert.equal(unit(issue(later,{type:'wake',unit:worker.id}),'worker').auto,false)
})

test('research follows dependencies, reforms have a cooldown and founding a faith is permanent',()=>{
  let g=issue(found(egypt()),{type:'research',choice:'law'})
  g=until(g,s=>s.players[0].techs.includes('law') && s.players[0].faith>=25)
  const known=g.players[0].techs
  for(const [index,id] of known.entries()) {
    for(const required of techs[id].requires) assert.ok(known.slice(0,index).includes(required))
  }
  assert.throws(()=>issue(g,{type:'research',choice:'law'}))
  const faith=g.players[0].faith
  const previous=project(g,0).income
  g=issue(g,{type:'government',choice:'monarchy'})
  assert.ok(project(g,0).income.production>previous.production)
  assert.throws(()=>issue(g,{type:'government',choice:'clan'}))
  g=issue(g,{type:'religion',choice:'The Open Sky'})
  assert.ok(project(g,0).income.science>previous.science)
  assert.ok(g.players[0].faith<faith)
  g=until(g,s=>s.players[0].faith>=40 && s.turn>=s.players[0].policyTurn)
  assert.throws(()=>issue(g,{type:'religion',choice:'River Covenant'}))
  assert.equal(issue(g,{type:'government',choice:'clan'}).players[0].government,'clan')
})

test('rush funding and festivals each spend resources once and resolve at harvest',()=>{
  let g=issue(found(egypt()),{type:'research',choice:'lore'})
  const city=g.cities[0].id
  assert.throws(()=>issue(g,{type:'festival',city}))
  g=until(g,s=>s.players[0].techs.includes('lore') && s.players[0].faith>=70 && s.players[0].gold>=50)
  g=issue(g,{type:'religion',choice:'River Covenant'})
  g=issue(g,{type:'build',city,choice:'worker'})
  const saved=g.players[0], population=g.cities[0].population
  const workers=g.units.filter(u=>u.owner===0 && u.kind==='worker').length
  const paid=issue(issue(g,{type:'festival',city}),{type:'rush',city})
  assert.ok(paid.players[0].faith<saved.faith && paid.players[0].gold<saved.gold)
  assert.equal(paid.cities[0].population,population)
  assert.throws(()=>issue(paid,{type:'festival',city}))
  assert.throws(()=>issue(paid,{type:'rush',city}))
  const done=round(paid)
  assert.equal(done.cities[0].population,population+1)
  assert.equal(done.units.filter(u=>u.owner===0 && u.kind==='worker').length,workers+1)
})

// The new grid puts Athens outside Rome's initial sight. Establish contact
// overland using normal orders instead of assuming they start as neighbors.
function meet(g:Game) {
  const capital=g.cities.find(c=>c.owner===0)!
  const target=neighbors(capital.tile).find(t=>land(t)&&!g.units.some(u=>u.tile===t))!
  const scout=unit(g,'explorer',1)
  const travel=issue(g,{type:'goto',unit:scout.id,tile:target},1)
  return until(travel,state=>unit(state,'explorer',1).tile===target)
}

test('players see no distant armies, private orders, settlement queues or enemy stockpiles',()=>{
  const distant=found(found(egypt()),1)
  const own=project(distant,0)
  assert.ok(own.units.every(u=>u.owner===0))
  assert.ok(own.cities.every(c=>c.owner===0))
  assert.equal('gold' in own.players[1],false)
  assert.equal('goal' in own.players[1],false)
  const near=meet(found(createGame(['rome','greece'],0)))
  const g=issue(near,{type:'build',city:near.cities[0].id,choice:'warrior'})
  const visible=project(g,1)
  assert.equal(visible.cities[0].building,'')
  assert.equal(project(g,0).cities[0].building,'warrior')
  const seen=visible.units.find(u=>u.owner===0)
  assert.ok(seen)
  const sleeping=issue(g,{type:'sleep',unit:seen.id})
  assert.deepEqual(project(sleeping,1),visible)
  assert.equal(unit(sleeping,seen.kind).asleep,true)
})

test('diplomacy requires a response and grants or removes bilateral benefits',()=>{
  const g=meet(found(found(createGame(['rome','greece'],0)),1))
  const offer={type:'diplomacy',player:1,choice:'offer'} as const
  const accept={type:'diplomacy',player:0,choice:'accept'} as const
  const proposed=issue(g,offer)
  assert.equal(proposed.relations[1][0],'offered')
  assert.throws(()=>issue(proposed,{...accept,player:1}))
  const allies=issue(reload(proposed),accept,1)
  for(const seat of [0,1]) {
    assert.equal(project(allies,seat).relations[1-seat],'allied')
    assert.ok(project(allies,seat).income.science>project(g,seat).income.science)
  }
  const conflict=issue(issue(allies,{...offer,choice:'cancel'}),{...offer,choice:'war'})
  const truce=issue(issue(conflict,offer),accept,1)
  assert.equal(truce.relations[0][1],'peace')
  assert.equal(truce.relations[1][0],'peace')
  assert.deepEqual(project(truce,0).income,project(g,0).income)
})

test('taking the last city after a clash eliminates its owner and preserves its founding identity',()=>{
  let g=found(createGame(['rome','greece'],0),1)
  const {tile,founder,name}=g.cities[0]
  // Keep the worker's city unwalled regardless of the travel time to Athens.
  g=issue(g,{type:'build',city:g.cities[0].id,choice:'research'},1)
  const worker=unit(g,'worker',1), scout=unit(g,'explorer',1), warrior=unit(g,'warrior')
  g=issue(g,{type:'move',unit:scout.id,tile:worker.tile},1)
  g=issue(g,{type:'move',unit:worker.id,tile},1)
  g=issue(g,{type:'goto',unit:warrior.id,tile:scout.tile})
  g=until(g,s=>unit(s,'warrior').tile===scout.tile,30)
  const enter={type:'move',unit:warrior.id,tile} as const
  assert.throws(()=>issue(g,enter))
  g=issue(g,{type:'diplomacy',player:1,choice:'war'})
  const won=issue(g,enter)
  assert.equal(won.cities[0].owner,0)
  assert.equal(won.cities[0].founder,founder)
  assert.equal(won.cities[0].name,name)
  assert.ok(unit(won,'warrior').hp<warrior.hp)
  assert.ok(won.players[1].eliminated)
  assert.ok(!won.units.some(u=>u.owner===1))
  assert.equal(won.winner,0)
  assert.throws(()=>issue(won,end))
})

test('a bot founds cities, explores, expands and researches using the shared turn boundary',()=>{
  let g=found(createGame(['egypt'],1))
  assert.throws(()=>issue(g,end,1))
  const memory=g.players[1].explored.length
  g=issue(g,end)
  assert.ok(g.cities.some(c=>c.owner===1))
  assert.deepEqual(issue(g,end),issue(reload(g),end))
  for(let i=0;i<80 && g.cities.length<3;i++) g=issue(g,end)
  assert.ok(g.cities.filter(c=>c.owner===1).length>1)
  assert.ok(g.players[1].explored.length>memory)
  assert.ok(g.players[1].techs.length>0)
})

test('a civilization can reach Mars from the initial year through legal commands only',()=>{
  let g=issue(found(egypt()),{type:'research',choice:'mars'})
  const build=(choice:string):Command=>({type:'build',city:g.cities[0].id,choice})
  g=until(g,s=>s.players[0].techs.includes('mars'),3000)
  assert.ok(g.players[0].techs.includes('fusion'))
  assert.deepEqual(Object.keys(techs).filter(t=>!g.players[0].techs.includes(t)),['republic','parliament'])
  assert.equal(project(g,0).self.progress,75)
  assert.throws(()=>issue(g,build('colony')))
  for(const id of projects) {
    assert.equal(g.winner,null)
    assert.ok(project(g,1).players[0].progress<100)
    g=issue(g,build(id))
    assert.throws(()=>issue(g,{type:'rush',city:g.cities[0].id}))
    const pending=issue(g,end)
    const resumed=issue(reload(pending),end,1)
    assert.deepEqual(resumed,issue(pending,end,1))
    g=until(resumed,s=>s.players[0].projects.includes(id),500)
  }
  assert.equal(g.winner,0)
  assert.match(g.reason,/Mars/)
  assert.equal(g.players[0].progress,100)
  assert.equal(project(g,1).players[0].progress,100)
  const legacy=reload(g)
  legacy.players[0].progress=95
  assert.equal(project(legacy,0).self.progress,100)
  assert.equal(legacy.players[0].progress,95)
  assert.throws(()=>issue(reload(g),end))
})

test('the last human falling still awards Earth by all discoveries, not the Mars display',()=>{
  const g=createGame(['egypt'],2)
  g.units=g.units.filter(u=>u.owner!==0)
  g.players[1].techs=Object.keys(techs).filter(t=>!['republic','parliament'].includes(t))
  g.players[2].techs=Object.keys(techs).filter(t=>t!=='mars')
  const {players}=project(g,0)
  assert.ok(players[1].progress>players[2].progress)
  const final=issue(g,end)
  assert.match(final.reason,/last human/)
  assert.equal(final.winner,2)
})

test('navigation routes units across the date line, keeping a straight course in open water',()=>{
  let g=egypt()
  const u=unit(g,'explorer')
  const equator=terrain.length/2
  u.tile=equator+WIDTH-2
  const target=equator+3
  assert.throws(()=>issue(g,{type:'goto',unit:u.id,tile:target}),/No route/)
  g.players[0].techs.push('sailing','navigation')
  g=issue(g,{type:'goto',unit:u.id,tile:target})
  assert.equal(unit(g,'explorer').tile,equator+1)
  assert.equal(unit(g,'explorer').target,target)
  g=round(round(g))
  assert.equal(unit(g,'explorer').tile,target)
  assert.equal(unit(g,'explorer').target,null)
})

test('Japan can expand on foot across Honshu and sail to its other main islands',()=>{
  let g=found(createGame(['japan','egypt'],0))
  g=issue(g,{type:'build',city:g.cities[0].id,choice:'settler'})
  g=until(g,s=>s.units.some(u=>u.owner===0 && u.kind==='settler'))
  const target=coord(139.7,35.7)
  const travel=issue(g,{type:'goto',unit:unit(g,'settler').id,tile:target})
  g=found(until(travel,s=>unit(s,'settler').tile===target))
  assert.equal(g.cities.length,2)
  assert.ok(!g.players[0].techs.includes('sailing'))
  const scout=unit(g,'explorer')
  const visit=(tile:number):Command=>({type:'goto',unit:scout.id,tile})
  const islands=[coord(141,43),coord(134,33.7),coord(130,32)]
  for(const tile of islands) assert.throws(()=>issue(g,visit(tile)),/No route/)
  const study=issue(g,{type:'research',choice:'sailing'})
  const embarked=until(study,s=>s.players[0].techs.includes('sailing'))
  for(const tile of islands) {
    const trip=issue(embarked,visit(tile))
    const arrived=until(trip,s=>unit(s,'explorer').tile===tile,15)
    assert.equal(unit(arrived,'explorer').target,null)
  }
})

test('rival settlement goals do not depend on seat order',()=>{
  let g=found(createGame(['egypt'],3))
  for(let turn=0;turn<70;turn++) g=issue(g,end)
  const counts=g.players.map((_,seat)=>g.cities.filter(c=>c.owner===seat).length)
  assert.deepEqual(counts,[1,5,5,5])
})
