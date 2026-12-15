// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { estimateProgram,programPanel } from '../src/earth/program.ts'
import { buildError } from '../src/earth/rules.ts'
import { nextTech,production,projects,techs } from '../src/earth/content.ts'

for(const choice of ['consortium','transport'] as const) test(choice+' can win without the other prerequisite',()=>{
  let g=createGame(['finland','egypt'],0,undefined,'normal',false,true)
  const play=(cmd:object)=>{g=applyCommand(g,0,cmd)}
  const end=()=>{play({type:'end'});g=applyCommand(g,1,{type:'end'})}
  play({type:'found',unit:1})
  play({type:'program',choice})
  const v=project(g,0)
  const plan=estimateProgram(v,choice)
  assert.ok(plan.turns>0&&Number.isFinite(plan.turns))
  assert.ok(plan.steps.includes(choice==='transport'?'transport':'parliament'))
  assert.ok(!plan.steps.includes(choice==='transport'?'parliament':'transport'))
  play({type:'research',choice:'mars'})
  g.players[0].science=100000
  for(let n=0;n<Object.keys(techs).length&& !g.players[0].techs.includes('mars');n++) end()
  assert.equal(project(g,0).self.progress,75)
  const spare=choice==='transport'?'parliament':'transport'
  assert.ok(nextTech(spare,g.players[0].techs,choice))
  assert.throws(()=>play({type:'program',choice}),/before discovering/)
  for(const key of projects){
    const c=g.cities[0]
    assert.equal(buildError(c,key,g.players[0],g.cities),'')
    play({type:'build',city:c.id,choice:key})
    g.cities[0].production=production[key].cost
    end()
  }
  assert.equal(g.winner,0)
  assert.equal(project(g,0).self.progress,100)
})

import { duration } from '../src/earth/calendar.ts'
import { setLanguage } from '../src/earth/i18n.ts'

test('flight options use the current date and distinguish new airport service from known research',()=>{
  const make=(rules:true|'living')=>project(applyCommand(
    createGame(['finland','egypt'],0,undefined,'normal',false,rules),0,{type:'found',unit:1}),0)
  const v=make('living')
  v.turn=98
  const display=(view=v)=>programPanel(view,(_cmd,label,hint)=>label+' '+hint)
  assert.ok(display().includes(duration(estimateProgram(v,'transport').turns,v.turn)))
  assert.match(display(),/Airports add 4 science/)
  assert.doesNotMatch(display(make(true)),/Airports/)
  try {
    setLanguage('es')
    assert.match(display(),/Transporte mundial.*aeropuertos/)
  } finally {setLanguage('en')}
  v.self.techs.push('transport')
  assert.match(display(),/Prerequisite already researched/)
  assert.doesNotMatch(display(),/Airports/)
})
