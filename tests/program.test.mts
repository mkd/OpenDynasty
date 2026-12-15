// SPDX-License-Identifier: AGPL-3.0-only
import test from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand,createGame,project } from '../src/earth/engine.ts'
import { estimateProgram } from '../src/earth/program.ts'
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
