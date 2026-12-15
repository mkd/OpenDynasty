// SPDX-License-Identifier: AGPL-3.0-only
import assert from 'node:assert/strict'
import test from 'node:test'
import { production, projects, techs } from '../src/earth/content.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { completionTurn, forecast, growthTime } from '../src/earth/forecast.ts'
import { usesCitizen } from '../src/earth/roster.ts'
import { rushCost } from '../src/earth/rules.ts'

function harbor() {
  const game=applyCommand(createGame(['japan','egypt'],0),0,{type:'found',unit:1})
  game.players[0].techs=Object.keys(techs)
  return game
}

test('one city forecast matches every unit, building and space project through growth',()=>{
  const start=harbor()
  const view=project(start,0), city=view.cities[0]
  const eta=forecast(view,city)
  assert.equal(eta.research,undefined)
  assert.deepEqual(forecast(project(start,1),city),{})
  for(const choice of Object.keys(production)) {
    const snapshot=structuredClone(start)
    if(choice==='colony') snapshot.players[0].projects=projects.slice(0,3)
    let game=applyCommand(snapshot,0,{type:'build',city:city.id,choice})
    for(let i=1;i<=eta[choice];i++) {
      game=applyCommand(applyCommand(game,0,{type:'end'}),1,{type:'end'})
      assert.equal(game.cities[0].building,i===eta[choice]?'governor':choice,choice+' on turn '+i)
    }
    assert.equal(game.turn,completionTurn(start.turn,eta[choice],choice),choice)
    assert.ok(eta[choice]>0)
  }
})

test('funding fills the meter immediately but a citizen cannot leave until the city grows',()=>{
  const start=harbor()
  start.players[0].gold=500
  for(const choice of Object.keys(production).filter(usesCitizen)) {
    const city=start.cities[0].id
    let game=applyCommand(start,0,{type:'build',city,choice})
    game=applyCommand(game,0,{type:'rush',city})
    const view=project(game,0), c=view.cities[0]
    assert.equal(c.production,production[choice].cost)
    assert.equal(view.self.gold,500-c.production*3)
    const eta=forecast(view,c)[choice]
    assert.equal(eta,growthTime(c,view.yields[city]))
    for(let i=1;i<=eta;i++) {
      game=applyCommand(applyCommand(game,0,{type:'end'}),1,{type:'end'})
      assert.equal(game.cities[0].building,i===eta?'governor':choice)
    }
    assert.equal(game.cities[0].population,1)
  }
})

test('city and server quote the same price and exclude research and space projects',()=>{
  const game=harbor()
  const city=game.cities[0]
  city.production=7
  game.players[0].gold=500
  assert.equal(rushCost(city,'research'),null)
  for(const key of projects) assert.equal(rushCost(city,key),null)
  for(const key of ['warrior','granary','carrier']) {
    const price=rushCost(city,key)
    assert.equal(price,(production[key].cost-7)*3)
    const selected=applyCommand(game,0,{type:'build',city:city.id,choice:key})
    const funded=applyCommand(selected,0,{type:'rush',city:city.id})
    assert.equal(funded.players[0].gold,500-price!)
    assert.equal(rushCost(funded.cities[0],key),0)
    assert.throws(()=>applyCommand(funded,0,{type:'rush',city:city.id}))
  }
})

test('switching a funded order refunds exactly once and cannot buy space projects',()=>{
  const game=harbor()
  const c=game.cities[0], city=c.id
  c.production=7
  game.players[0].gold=500
  const chosen=applyCommand(game,0,{type:'build',city,choice:'carrier'})
  const funded=applyCommand(chosen,0,{type:'rush',city})
  assert.equal(forecast(project(funded,0),funded.cities[0]).carrier,1)
  const expected=forecast(project(chosen,0),chosen.cities[0])[projects[0]]
  assert.equal(forecast(project(funded,0),funded.cities[0])[projects[0]],expected)
  const switched=applyCommand(funded,0,{type:'build',city,choice:projects[0]})
  assert.equal(switched.players[0].gold,500)
  assert.equal(switched.cities[0].production,7)
  const again=applyCommand(switched,0,{type:'build',city,choice:'worker'})
  assert.equal(again.players[0].gold,500)
  const delivered=applyCommand(applyCommand(funded,0,{type:'end'}),1,{type:'end'})
  assert.equal(delivered.cities[0].purchased,undefined)
  const after=applyCommand(delivered,0,{type:'build',city,choice:'worker'})
  assert.equal(after.players[0].gold,delivered.players[0].gold)
})
