// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { addUnit } from '../src/earth/state.ts'
import { coord, neighbors } from '../src/earth/geography.ts'
import { automatic } from '../src/earth/rival.ts'
import { chooseJob } from '../src/earth/jobs.ts'

const center=coord(-97,40)
function setup() {
  let g=createGame(['egypt','japan'],0,undefined,'normal',false,true)
  const unit=addUnit(g,0,'settler',center).id
  g=applyCommand(g,0,{type:'found',unit})
  g.players[0].techs=['stone','farming','wheel']
  return g
}

test('mandate and marginal return prioritize productive sites before distance alone',()=>{
  const g=setup()
  const worker=addUnit(g,0,'worker',center)
  g.cities[0].mandate='growth'
  assert.equal(chooseJob(project(g,0),worker)?.choice,'farm')
  g.cities[0].mandate='industry'
  assert.equal(chooseJob(project(g,0),worker)?.choice,'mine')
  g.improvements[center+1]='mine'
  assert.equal(chooseJob(project(g,0),worker)?.choice,'farm')
  g.improvements[center-1]='farm'
  assert.equal(chooseJob(project(g,0),worker)?.choice,'road')
  g.improvements[center+2]='road'
  assert.equal(chooseJob(project(g,0),worker),undefined)
})

test('two distant workers reserve different sites and yields, hide jobs and release on a manual order',()=>{
  const g=setup()
  const a=addUnit(g,0,'worker',center+7), b=addUnit(g,0,'worker',center+7)
  a.auto=b.auto=true
  automatic(g,0)
  assert.ok(a.job&&b.job)
  assert.notEqual(a.job.tile,b.job.tile)
  assert.notEqual(a.job.choice,b.job.choice)
  addUnit(g,1,'explorer',a.tile+1)
  assert.ok(!('job' in project(g,1).units.find(u=>u.id===a.id)!))
  const next=applyCommand(g,0,{type:'wake',unit:a.id})
  assert.equal(next.units.find(u=>u.id===a.id)!.job,undefined)
  const saved=JSON.parse(JSON.stringify(g))
  for(let turn=0;turn<5;turn++) {
    for(const u of saved.units) u.moves=2
    automatic(saved,0)
  }
  assert.equal(saved.improvements[a.job.tile],a.job.choice)
  assert.equal(saved.improvements[b.job.tile],b.job.choice)
})

test('an unreachable assignment reopens and reports the need for intervention',()=>{
  for(const distance of [6,25]) {
    const g=setup()
    const worker=addUnit(g,0,'worker',center+distance)
    worker.auto=true
    worker.job={tile:center,choice:'farm'}
    if(distance===6) for(const t of neighbors(worker.tile)) addUnit(g,1,'worker',t)
    automatic(g,0)
    assert.equal(worker.job,undefined)
    assert.equal(worker.auto,false)
    const last=g.players[0].news.at(-1)!
    assert.equal(last.kind,'blocked')
    assert.equal(last.unit,worker.id)
  }
})
