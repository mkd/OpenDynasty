// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { coord, tilePosition } from '../src/earth/geography.ts'
import { addUnit } from '../src/earth/state.ts'
import { fields, settlements, places, forces } from '../src/earth/directory.ts'

test('find the next completion, a stalled build and a city in a ten-city empire',()=>{
  let g=createGame(['egypt','japan'],0,undefined,'normal',false,true)
  for(let n=0;n<10;n++){
    const unit=addUnit(g,0,'settler',coord(-97,40)+n*3)
    g=applyCommand(g,0,{type:'found',unit:unit.id})
  }
  g.cities[5].building='settler'
  g.cities[4].building='worker'
  g.cities[4].production=100
  g.cities[4].name='Málaga Vieja'
  const v=project(g,0)
  assert.equal(settlements(v,'completion',false,'')[0].name,'Málaga Vieja')
  assert.equal(settlements(v,'problem',true,'')[0].id,g.cities[5].id)
  assert.equal(places(v,'MALAGA')[0].tile,g.cities[4].tile)
  for(const key of fields)assert.equal(settlements(v,key,false,'').length,10)
  assert.equal(settlements(v,'name',true,'vieja malaga').length,1)
  assert.deepEqual(settlements(v,'completion',false,''),settlements(project(g,0),'completion',false,''))
})
test('locate sentries and travelers without publishing rival destinations or unseen positions',()=>{
  const g=createGame(['egypt','japan'],0,undefined,'normal',false,true)
  const [watch,route]=g.units.filter(u=>u.owner===0)
  watch.stance='sentry'
  route.target=coord(-97,40)
  const v=project(g,0)
  assert.deepEqual(forces(v,'','sentry').map(u=>u.id),[watch.id])
  assert.equal(forces(v,tilePosition(route.target),'travel')[0].id,route.id)
  const enemy=g.units.find(u=>u.owner===1)!
  v.units.push({...enemy,target:route.target})
  assert.equal(forces(v,'','foreign').length,0)
  v.units.at(-1)!.tile=watch.tile
  assert.equal(forces(v,'','foreign')[0].destination,'')
  assert.equal(forces(v,tilePosition(route.target),'foreign').length,0)
})

test('Spanish status and role search leave a custom place name intact',async()=>{
  const {setLanguage}=await import('../src/earth/i18n.ts')
  const g=createGame(['finland'],1,17,'normal',true,true)
  const v=project(applyCommand(g,0,{type:'found',unit:1,name:'Learning'}),0)
  try {
    setLanguage('es')
    assert.equal(settlements(v,'name',false,'aprendizaje')[0].name,'Learning')
    assert.equal(forces(v,'exploración','all')[0].kind,'explorer')
  } finally {setLanguage('en')}
})

test('empire shortcuts count only my units and eligible city orders',async()=>{
  const {empireTotals}=await import('../src/earth/directory.ts')
  const g=createGame(['finland'],1,17,'normal',true,true)
  const v=project(applyCommand(g,0,{type:'found',unit:1,name:'Pori'}),0)
  const c=v.cities.find(c=>c.owner===v.me)!
  c.building='worker'
  c.production=100
  const u=v.units.find(u=>u.owner===v.me)!
  u.hp=30
  v.units.push({...u,owner:1})
  let summary=empireTotals(v)
  assert.equal(summary.population,c.population)
  assert.equal(summary.wounded,1)
  assert.equal(summary.ready,forces(v,'','ready').length)
  assert.equal(summary.due,1)
  assert.equal(settlements(v,'completion',false,'','due')[0].name,'Pori')
  v.self.ready=true
  v.yields[c.id].production=0
  summary=empireTotals(v)
  assert.equal(summary.ready,0)
  assert.equal(summary.concern,1)
  assert.equal(summary.due,0)
  assert.equal(settlements(v,'problem',false,'','concern')[0].completion,Infinity)
})

test('timeline chapters search the private archive or fall back to legacy news',async()=>{
  const {chronicle}=await import('../src/earth/directory.ts')
  const v=project(createGame(['finland'],1,17,'normal',true,true),0)
  const origin={turn:1,kind:'found' as const,text:'Pori'}
  v.self.news=[origin]
  delete v.self.history
  assert.deepEqual(chronicle(v,'pori','cities'),[origin])
  v.self.history=[{turn:2,kind:'contact',text:'Envoys'},{turn:3,key:'government',text:'Assembly'},{turn:4,key:'age',text:'Modern age'}]
  assert.equal(chronicle(v,'','cities').length,0)
  assert.equal(chronicle(v,'','relations')[0].turn,2)
  assert.deepEqual(chronicle(v,'','council').map(e=>e.turn),[3,4])
})
