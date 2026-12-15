// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { bridgeSpan, connections, exchangeLinks } from '../src/earth/corridors.ts'
import { WIDTH, neighbors } from '../src/earth/grid.ts'

function example() {
  const view=project(applyCommand(createGame(['finland'],1),0,{type:'found',unit:1}),0)
  const city=view.cities[0]
  city.population=14
  city.buildings=['market','factory','institute']
  city.tile=2*WIDTH-1
  view.improvements={[WIDTH]:'road',[WIDTH+1]:'road',[WIDTH+6]:'road'}
  view.claims={[city.tile]:city.id,[WIDTH]:city.id,[WIDTH+1]:city.id}
  view.self.techs=['steam','transport','physics','electricity']
  view.self.living=true
  return view
}

test('two connected roads support a railway across the seam with one visible train per edge',()=>{
  const v=example()
  const network=connections(v)
  assert.deepEqual(network.services.get(v.cities[0].id),{links:2,production:4,gold:2,science:4})
  assert.equal(network.roads.length,2)
  assert.deepEqual(network.roads.map(r=>r.surface),['rail','rail'])
  assert.deepEqual(network.roads.find(r=>r.endsInCity)?.delta,{x:-1,y:0})
  assert.deepEqual([...network.standalone],[WIDTH+6])
})

test('old campaigns and disconnected districts never inherit the rail service',()=>{
  const v=example()
  v.self.living=undefined
  assert.ok(connections(v).roads.every(r=>r.surface==='paved'))
  v.self.living=true;v.claims={}
  const links=connections(v)
  assert.ok(links.roads.every(r=>r.surface==='dirt'))
  assert.equal(links.services.get(v.cities[0].id)?.science,0)
})

test('no arc reveals a missing, captured or unconfirmed exchange endpoint',()=>{
  const v=example(),home=v.cities[0]
  const trade={from:0,to:1,home:home.id,away:77,id:81,origin:'A',destination:'B',until:10,cargo:'books' as const,boosted:[],paid:0}
  v.exchanges=[trade]
  assert.equal(connections(v).exports.size,0)
  v.exchanges=[{...trade,started:0}]
  assert.equal(connections(v).exports.get(home.id),1)
  assert.deepEqual(exchangeLinks(v),[])
  const away={...home,id:77,tile:WIDTH+6}
  v.cities.push(away)
  assert.deepEqual(exchangeLinks(v),[])
  away.owner=1
  assert.deepEqual(exchangeLinks(v),[{from:home.tile,delta:{x:7,y:0},id:81}])
})

test('bridges span actual projected water within the length of an edge',()=>{
  const d={x:1,y:0}
  assert.equal(bridgeSpan(2,d,{hasWater:()=>false},1),undefined)
  const span=bridgeSpan(2,d,{hasWater:(_tile,x)=>x>=.6&&x<.95},.8)!
  assert.ok(span.start<.6)
  assert.equal(span.finish,.8)
})

test('two adjoining roads isolated from the factory retain their paved surface',()=>{
  const v=example(),city=v.cities[0]
  const west=city.tile-2
  const side=neighbors(west).find(t=>!neighbors(city.tile).includes(t)&&t<WIDTH)!
  v.improvements[west]=v.improvements[side]='road'
  v.claims![west]=v.claims![side]=city.id
  const network=connections(v)
  const pair=network.roads.find(link=>link.from===side&&link.to===west)
  assert.equal(pair?.surface,'paved')
  v.improvements[city.tile-1]='road'
  v.claims![city.tile-1]=city.id
  assert.equal(connections(v).roads.find(link=>link.from===side&&link.to===west)?.surface,'rail')
})
