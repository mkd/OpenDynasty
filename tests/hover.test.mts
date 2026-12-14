// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { cardPosition, hoverDetails } from '../src/earth/hover.ts'

function campaign() {
  const game=createGame(['japan','egypt'],0)
  return applyCommand(game,0,{type:'found',unit:game.units[0].id,name:'Hill & Vale'})
}

test('quick orders follow available movement, threats, duties and turn ownership',()=>{
  const v=project(campaign(),0)
  const u=v.units.find(x=>x.kind==='warrior')!
  const card=()=>hoverDetails(v,u.tile,u.id)!
  const buttons=()=>card().actions.map(a=>a.type)
  assert.match(card().html,/Warrior/)
  assert.match(card().html,/Japan/)
  assert.match(card().html,/Ready/)
  assert.deepEqual(buttons(),['select','route','sentry','fortify'])
  u.moves--
  assert.deepEqual(buttons(),['select','route','sentry'])
  u.stance='sentry'
  assert.match(card().html,/Sentry/)
  assert.deepEqual(buttons(),['select','wake'])
  delete u.stance
  v.relations[1]='war'
  v.units.push({...u,id:99,owner:1})
  assert.deepEqual(buttons(),['select','route'])
  v.self.ready=true
  assert.deepEqual(buttons(),['select'])
})

test('city cards show growth, research, production forecasts and funding',()=>{
  const initial=campaign(), city=initial.cities[0].id, tile=initial.cities[0].tile
  const first=hoverDetails(project(initial,0),tile,null)!
  assert.match(first.html,/Hill &amp; Vale/)
  assert.match(first.html,/Population 1 · Grows in 4 turns/)
  assert.match(first.html,/Research · Agriculture/)
  assert.deepEqual(first.actions,[{type:'city',city}])
  const building=applyCommand(initial,0,{type:'build',city,choice:'warrior'})
  const order=hoverDetails(project(building,0),tile,null)!
  assert.match(order.html,/Warrior/)
  assert.match(order.html,/6 turns/)
  assert.match(order.html,/0 \/ 16 production/)
  assert.match(order.html,/48 gold to fund/)
  building.players[0].gold=100
  const paid=applyCommand(building,0,{type:'rush',city})
  const ready=hoverDetails(project(paid,0),tile,null)!
  assert.match(ready.html,/Fully funded/)
  assert.match(ready.html,/1 turn</)
})

test('city and garrison pages retain their own selection and orders',()=>{
  const v=project(campaign(),0)
  const city=v.cities[0]
  for(const u of v.units) u.tile=city.tile
  const details=hoverDetails(v,city.tile,null)!
  assert.equal(details.id,city.id)
  assert.match(details.html,/3 units/)
  for(const u of v.units) {
    const page=hoverDetails(v,city.tile,u.id)!
    assert.equal(page.id,u.id)
    assert.deepEqual(page.actions[0],{type:'select',unit:u.id})
    assert.ok(page.html.includes('data-show="'+city.id+'"'))
    assert.match(page.html,/Next unit on this hex/)
  }
})

test('foreign orders never appear and hidden hexes have no cards',()=>{
  const v=project(campaign(),0)
  const c=v.cities[0], u=v.units.find(x=>x.kind==='warrior')!
  // Even if a stale client retained these values, do not interpret them as
  // public details. The server already redacts orders in normal play.
  c.owner=u.owner=1
  c.building='market'
  u.stance='fortified'
  const city=hoverDetails(v,c.tile,null)!, unit=hoverDetails(v,u.tile,null)!
  assert.match(city.html,/Egypt/)
  assert.match(unit.html,/Egypt/)
  assert.doesNotMatch(city.html,/Market|Grows in|Research|production|gold to fund/)
  assert.doesNotMatch(unit.html,/Fortif|Ready|Go to|Sentry/)
  assert.deepEqual(city.actions,[])
  assert.deepEqual(unit.actions,[])
  v.visible=[]
  assert.equal(hoverDetails(v,u.tile,null),undefined)
  assert.equal(hoverDetails(v,c.tile,null),undefined)
})

test('hover panels flip at map edges and avoid the source hex and city banner',()=>{
  const card={width:278,height:212}, board={width:940,height:600}
  for(const width of [26,100,245]) for(const x of [0,265,580,939]) for(const y of [0,300,599]) {
    const p=cardPosition({x,y},width,true,card,board)
    assert.ok(p.fits)
    assert.ok(p.x>=10 && p.y>=10)
    assert.ok(p.x+card.width<=board.width-10 && p.y+card.height<=board.height-10)
    assert.ok(p.x>x+width/2 || p.x+card.width<x-width/2 || p.y>y+width/2 || p.y+card.height<y-width/2)
    assert.ok(p.tip>=16)
  }
  assert.equal(cardPosition({x:178,y:150},120,false,card,{width:360,height:300}).fits,false)
})
