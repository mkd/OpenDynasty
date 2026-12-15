// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import './ignore-css.mts'
import { production, projects, techs } from '../src/earth/content.ts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { hoverDetails } from '../src/earth/hover.ts'
import { buildError } from '../src/earth/rules.ts'
import type { View } from '../src/earth/types.ts'
const { council, dateCard }=await import('../src/earth/council.ts')
const { openCity }=await import('../src/earth/city.ts')

const start=()=>applyCommand(createGame(['egypt','china'],0),0,{type:'found',unit:1,name:'Hill & Vale'})
const world=(v:View)=>council(v,{section:'world',tile:0,unit:null,route:false},[])

// Exercise the actual city sheet renderer without a browser or layout engine.
const dialog={innerHTML:'',setAttribute(){},addEventListener(){},showModal(){},
  querySelector:(selector:string)=>selector==='#city-name'?{}:null}
function citySheet(v:View) {
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>dialog,body:{append(){}}}})
  try {
    openCity(v,v.cities[0].id,()=>{},()=>{})
    return dialog.innerHTML
  } finally {
    if(descriptor) Object.defineProperty(globalThis,'document',descriptor)
    else Reflect.deleteProperty(globalThis,'document')
  }
}

test('World, production and orders agree on missing technologies and colony projects',()=>{
  const game=start(), p=game.players[0], city=game.cities[0]
  function blocked(id:string) {
    const v=project(game,0)
    const reason=buildError(city,id,p,game.cities)
    assert.ok(reason)
    assert.ok(world(v).includes(production[id].name+'</span><small>'+reason+'</small>'))
    assert.ok(citySheet(v).includes('<small class="cs-lock">'+reason+'</small>'))
    assert.throws(()=>applyCommand(game,0,{type:'build',city:city.id,choice:id}),{message:reason})
    return reason
  }
  for(const id of projects) assert.match(blocked(id),/Requires /)
  p.techs=Object.keys(techs)
  for(const key of projects.slice(0,3)) {
    const reason=blocked('colony')
    for(const id of projects.slice(0,3)) assert.equal(reason.includes(production[id].name),!p.projects.includes(id))
    p.projects.push(key)
  }
  const v=project(game,0)
  assert.ok(world(v).includes('Mars colony</span><small>Available</small>'))
  assert.ok(world(v).includes('Fusion core</span><small>Complete</small>'))
  const building=applyCommand(game,0,{type:'build',city:city.id,choice:'colony'})
  assert.match(world(project(building,0)),/In progress · Hill &amp; Vale/)
})

test('no World project is marked available before a city exists',()=>{
  const game=createGame(['egypt','china'],0)
  game.players[0].techs=Object.keys(techs)
  assert.doesNotMatch(world(project(game,0)),/Available/)
})

test('finishing the Mars path leaves both optional civics selectable until learned',()=>{
  let game=start()
  game.players[0].techs=Object.keys(techs).filter(t=>!['republic','parliament'].includes(t))
  game.players[0].goal='mars'
  game.players[0].science=10000
  game.cities[0].building='research'
  for(const [choice,summary] of [['republic','2 discoveries left'],['parliament','1 discovery left'],['','All discoveries complete']]) {
    const v=project(game,0)
    for(const html of [dateCard(v),citySheet(v),hoverDetails(v,v.cities[0].tile,null)!.html]) {
      assert.ok(html.includes(summary),summary)
      if(choice) assert.doesNotMatch(html,/All discoveries/)
    }
    if(!choice) break
    game=applyCommand(game,0,{type:'research',choice})
    assert.ok(dateCard(project(game,0)).includes(techs[choice].name))
    game=applyCommand(applyCommand(game,0,{type:'end'}),1,{type:'end'})
    assert.ok(game.players[0].techs.includes(choice))
  }
})
