// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import './ignore-css.mts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { addUnit } from '../src/earth/state.ts'
import { upgradeQuote, alternatives } from '../src/earth/upgrades.ts'
import { unitRow } from '../src/earth/unitlist.ts'
const { council }=await import('../src/earth/council.ts')

function fixture(modern=true) {
  const g=applyCommand(createGame(['egypt','japan'],0,undefined,'normal',false,modern),0,{type:'found',unit:1})
  const p=g.players[0],u=addUnit(g,0,'warrior',g.cities[0].tile)
  u.hp=63
  u.stance='fortified'
  return {g,p,u}
}
test('upgrading a stationed unit charges the displayed amount once and clears orders',()=>{
  const {g,p,u}=fixture()
  p.techs.push('metal')
  const v=project(g,0)
  const quote=upgradeQuote(u,'legion',p,g.cities)
  assert.deepEqual(quote,{price:33,problem:'',cancelled:'fortified'})
  assert.match(unitRow(v,u),/Upgrade from/)
  const html=council(v,{section:'land',unit:u.id,tile:u.tile,route:false},[])
  assert.match(html,/Cancels fortified/)
  assert.match(html,/Legion · 33 gold/)
  assert.ok(!html.includes('Attack / Defense / Moves'))
  assert.ok(html.replace(/<[^>]*>/g,'').includes('11/11/2 → 16/16/2'))
  assert.ok(html.includes('aria-label="Attack 16, defense 16, moves per turn 2"'))
  const order={type:'upgrade',unit:u.id,choice:'legion',price:0}
  const paid=applyCommand(g,0,order)
  assert.equal(paid.players[0].gold,p.gold-quote.price)
  assert.deepEqual(paid.units.find(x=>x.id===u.id),{id:u.id,owner:0,kind:'legion',tile:u.tile,hp:63,moves:0,asleep:false,target:null,auto:false})
  assert.throws(()=>applyCommand(paid,0,order))
  assert.equal(paid.players[0].gold,67)
})
test('unavailable upgrades are explained and cannot bypass treasury, ownership or city restrictions',()=>{
  const {g,p,u}=fixture()
  const buy=(choice:unknown)=>applyCommand(g,0,{type:'upgrade',unit:u.id,choice})
  assert.throws(()=>buy('trireme'),/domain/)
  assert.throws(()=>buy('legion'),/Metallurgy/)
  assert.throws(()=>buy('settler'),/role/)
  assert.throws(()=>buy('constructor'),/Unknown/)
  assert.throws(()=>buy(['legion']),/Unknown/)
  p.techs.push('metal')
  p.gold=32
  assert.throws(()=>buy('legion'),/1 more gold/)
  p.gold=33
  g.cities[0].owner=1
  assert.throws(()=>buy('legion'),/friendly city/)
  assert.throws(()=>applyCommand(g,1,{type:'upgrade',unit:u.id,choice:'legion'}),/one of your units/)
  assert.equal(p.gold,33)
  assert.equal(u.stance,'fortified')
})
test('civil upgrades preserve origin, automation can be cancelled, and legacy orders remain closed',()=>{
  const {g,p,u}=fixture()
  p.techs.push('engineering','transport')
  const worker=addUnit(g,0,'worker',u.tile)
  worker.auto=true
  assert.equal(upgradeQuote(worker,'engineer',p,g.cities).cancelled,'Automation')
  const cargo=addUnit(g,0,'caravan',u.tile)
  cargo.origin=g.cities[0].id
  const next=applyCommand(g,0,{type:'upgrade',unit:cargo.id,choice:'freight'})
  assert.equal(next.units.find(x=>x.id===cargo.id)!.origin,cargo.origin)
  const legacy=fixture(false)
  assert.deepEqual(alternatives(project(legacy.g,0),legacy.u),[])
  assert.throws(()=>applyCommand(legacy.g,0,{type:'upgrade',unit:legacy.u.id,choice:'legion'}),/new campaign/)
})

import { comparison, successor } from '../src/earth/upgrades.ts'
import { roster, kinds } from '../src/earth/roster.ts'
import { techs } from '../src/earth/content.ts'
import { strength } from '../src/earth/rules.ts'

test('two ages of same-role progress discount a voluntary refit and preserve the original choice',()=>{
  const g=applyCommand(createGame(['egypt','japan'],0,undefined,'normal',false,'living'),0,{type:'found',unit:1})
  const p=g.players[0],city=g.cities[0]
  p.techs=['engineering']
  p.era=2
  const crew=addUnit(g,0,'worker',city.tile)
  const v=project(g,0)
  assert.equal(successor(v,city,'worker'),'engineer')
  assert.equal(successor(v,city,'engineer'),undefined)
  assert.match(comparison(v,crew,'engineer'),/Save 13 gold/)
  assert.equal(upgradeQuote(crew,'engineer',p,g.cities).price,26)
  p.gold=25
  const command={type:'upgrade',unit:crew.id,choice:'engineer',price:0}
  assert.throws(()=>applyCommand(g,0,command),/Need 1 more gold/)
  p.gold=26
  const paid=applyCommand(g,0,command)
  assert.equal(paid.players[0].gold,0)
  assert.equal(paid.units.find(u=>u.id===crew.id)?.kind,'engineer')
  assert.equal(applyCommand(g,0,{type:'build',city:city.id,choice:'worker'}).cities[0].building,'worker')
  p.techs.push('robotics')
  assert.equal(successor(project(g,0),city,'worker'),'exosuit')
  assert.equal(successor(v,{...city,owner:1},'worker'),undefined)
})

test('every suggested successor preserves role, mobility, sight and actual strength',()=>{
  const g=applyCommand(createGame(['finland','egypt'],0,undefined,'normal',false,'living'),0,{type:'found',unit:1})
  const c=g.cities[0],p=g.players[0]
  p.era=5
  p.techs=Object.keys(techs)
  const v=project(g,0)
  let pairs=0
  for(const kind of kinds) {
    const next=successor(v,c,kind)
    if(!next) continue
    const a=roster[kind],b=roster[next]
    pairs++
    assert.equal(b.skill,a.skill)
    assert.equal(b.domain,a.domain)
    assert.ok(b.moves>=a.moves && b.sight>=a.sight)
    assert.ok(strength({kind:next},p)>=strength({kind},p))
    assert.ok(b.cost>a.cost)
  }
  assert.ok(pairs>15)
})
