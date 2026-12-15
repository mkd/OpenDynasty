// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { origin } from '../src/earth/geography.ts'
import { setLanguage } from '../src/earth/i18n.ts'
import { forecast } from '../src/earth/forecast.ts'
import { addUnit } from '../src/earth/state.ts'
import type { Command } from '../src/earth/types.ts'
import './ignore-css.mts'
const { council }=await import('../src/earth/council.ts')
const { catalogue }=await import('../src/earth/city.ts')

test('Trireme remains discoverable while locked and Ships points to an eligible port',()=>{
  const g=applyCommand(createGame(['egypt','japan'],0,undefined,'normal',false,'living'),0,{type:'found',unit:1})
  const c=g.cities[0]
  const html=(filter:'all'|'sea',city=c)=>{
    const v=project(g,0)
    return catalogue(v,city,filter,forecast(v,city),false)
  }
  assert.match(html('all'),/choose:trireme"[^>]+disabled/)
  assert.match(html('sea'),/Requires Sailing/)
  assert.doesNotMatch(html('sea'),/choose:warrior/)
  g.players[0].techs=['pottery','sailing']
  assert.match(html('all'),/No adjacent water for a harbor/)
  assert.match(html('sea'),/choose:trireme"[^>]+disabled/)
  const port={...c,id:g.nextId++,tile:origin('finland'),name:'A & B'}
  g.cities.push(port)
  assert.ok(html('sea').includes('data-city-ui="port:'+port.id+'"'))
  assert.match(html('sea'),/A &amp; B/)
  assert.match(html('sea',port),/Ships start in the garrison/)
  assert.match(html('all',port),/choose:trireme" aria-pressed="false">/)
  try {
    setLanguage('es')
    assert.match(html('sea'),/Trirreme/)
    assert.match(html('sea'),/Barcos/)
    assert.match(html('sea'),/La ciudad no está junto al agua/)
  } finally {setLanguage('en')}
})

test('buy a Trireme, select it in port, sail into friendly waters and avoid hostile stacks',()=>{
  let g=createGame(['japan','egypt'],0,undefined,'normal',false,'living')
  const s={unit:1,tile:g.units[0].tile,section:'land',route:false} as const
  assert.match(council(project(g,0),s,[]),/Coastal site/)
  g=applyCommand(g,0,{type:'found',unit:1})
  const c=g.cities[0], city=c.id
  g.players[0].techs=['pottery','sailing']
  g.players[0].gold=100
  g=applyCommand(g,0,{type:'build',city,choice:'trireme'})
  g=applyCommand(g,0,{type:'rush',city})
  assert.equal(g.units.some(u=>u.kind==='trireme'),false)
  g=applyCommand(applyCommand(g,0,{type:'end'}),1,{type:'end'})
  const u=g.units.find(x=>x.kind==='trireme')!
  assert.equal(u.tile,c.tile)
  const actions:Command[]=[]
  const panel=()=>council(project(g,0),{...s,unit:u.id},actions)
  assert.match(panel(),/Sail · /)
  const moves=actions.filter(a=>a.type==='move')
  assert.equal(moves.length,1)
  const move=moves[0]
  if(move.type!=='move') throw Error('Expected move')
  try {
    setLanguage('es')
    assert.match(panel(),/Zarpar · /)
  } finally {setLanguage('en')}
  const harbor=structuredClone(g)
  addUnit(g,0,'boat',move.tile)
  assert.match(panel(),/Sail · /)
  g=applyCommand(g,0,move)
  const sailed=g.units.find(x=>x.id===u.id)!
  assert.equal(sailed.tile,move.tile)
  assert.equal(sailed.moves,u.moves-1)
  assert.doesNotMatch(panel(),/Sail · /)
  g=harbor
  addUnit(g,1,'boat',move.tile)
  g.relations[0][1]=g.relations[1][0]='war'
  assert.match(panel(),/Water exits occupied/)
  assert.doesNotMatch(panel(),/Sail · /)
})
