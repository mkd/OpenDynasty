// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { infrastructure, infrastructureHint, infrastructurePanel } from '../src/earth/infrastructure.ts'
import { improvementForecast } from '../src/earth/forecast.ts'
import { addUnit } from '../src/earth/state.ts'
import { chooseJob } from '../src/earth/jobs.ts'
import { coord, distance } from '../src/earth/geography.ts'
import { setLanguage } from '../src/earth/i18n.ts'

const tile=coord(-97,40)
function junction(rules:true|'living'='living'){
  const initial=createGame(['egypt','japan'],0,undefined,'normal',false,rules)
  const unit=addUnit(initial,0,'settler',tile).id
  const g=applyCommand(initial,0,{type:'found',unit})
  const c=g.cities[0],p=g.players[0]
  p.techs=['wheel','steam','electricity','physics','transport','flight','stone','printing']
  p.goal='computers'
  c.population=3
  c.buildings=['market','factory','institute']
  c.building='orbit'
  return g
}

test('linking an isolated road enables services and the worker forecast matches the actual harvest',()=>{
  const g=junction()
  const c=g.cities[0],p=g.players[0]
  g.improvements[tile+2]='road'
  const unit=addUnit(g,0,'worker',tile+1).id
  const v=project(g,0)
  assert.equal(infrastructure(c,p,g.improvements,v.claims).links,0)
  const [preview]=improvementForecast(v,tile+1,'road')
  const built=applyCommand(g,0,{type:'improve',choice:'road',unit})
  const linked=project(built,0)
  const earned=linked.yields[c.id]
  assert.deepEqual(earned,preview.after)
  assert.equal(earned.production-v.income.production,4)
  assert.equal(earned.gold-v.income.gold,3)
  assert.equal(earned.science-v.income.science,4)
  const next=applyCommand(applyCommand(built,0,{type:'end'}),1,{type:'end'})
  assert.equal(next.cities[0].production,earned.production)
  assert.equal(next.players[0].gold-p.gold,earned.gold)
  assert.equal(next.players[0].science-p.science,earned.science)
  const replacement=improvementForecast(linked,tile+1,'mine')[0]
  assert.equal(earned.production-replacement.after.production,3)
  assert.equal(earned.science-replacement.after.science,4)
  assert.match(infrastructurePanel(linked,c),/Airport.*\+4 science/)
  try {
    setLanguage('es')
    assert.match(infrastructureHint(p,'transport'),/aeropuerto/)
    assert.match(infrastructurePanel(linked,c),/Tren de mercancías/)
  } finally {setLanguage('en')}
})

test('links are capped by capacity, population and city assignment and unavailable on prior saves',()=>{
  const g=junction()
  const c=g.cities[0],p=g.players[0]
  g.improvements[tile-1]=g.improvements[tile+1]=g.improvements[tile+2]='road'
  const claims={...project(g,0).claims}
  assert.equal(infrastructure(c,p,g.improvements,claims).links,2)
  claims[tile+1]=c.id+1
  assert.deepEqual(infrastructure(c,p,g.improvements,claims),{links:1,production:2,gold:2,science:0})
  assert.equal(infrastructure({...c,population:1},p,g.improvements).links,1)
  assert.equal(infrastructure(c,{...p,techs:['steam']},g.improvements).gold,0)
  assert.equal(infrastructure(c,{...p,techs:['steam','transport']},g.improvements).science,0)
  assert.equal(infrastructure(c,{...p,techs:['steam','physics']},g.improvements).science,0)
  const old=junction(true)
  old.improvements={...g.improvements}
  assert.equal(infrastructurePanel(project(old,0),c),'')
  assert.equal(infrastructureHint(old.players[0],'steam'),'')
  assert.equal(project(g,0).income.production-project(old,0).income.production,4)
})

test('automated crews prefer a network connection over an isolated road at their feet',()=>{
  const g=junction()
  const crew=addUnit(g,0,'worker',tile-2)
  const job=chooseJob(project(g,0),crew)!
  assert.equal(job.choice,'road')
  assert.equal(distance(job.tile,tile),1)
})

test('each district remembers its own disclosure and lists only unmet service requirements',()=>{
  const g=junction()
  const c=g.cities[0],p=g.players[0]
  p.techs=['steam','electricity']
  g.improvements[tile+1]=g.improvements[tile+2]='road'
  c.buildings=['market','factory']
  c.population=1
  const v=project(g,0)
  const panel=infrastructurePanel(v,c)
  assert.match(panel,new RegExp('data-section="infrastructure-'+c.id+'"'))
  assert.match(panel,/Still needed · Global transport · Modern physics · Research institute · Two residents/)
  assert.doesNotMatch(panel,/road link|Still needed · Electricity/)
  assert.equal(infrastructurePanel(v,{...c,owner:1}),'')
})

test('crews reserve room for services as a city grows and stop planning after two links',()=>{
  function crew(rules:true|'living') {
    const g=junction(rules)
    const c=g.cities[0],p=g.players[0]
    p.techs=['stone','wheel']
    c.buildings=[]
    c.building='walls'
    const u=addUnit(g,0,'worker',tile)
    const job=()=>chooseJob(project(g,0),u)
    return {g,c,job}
  }
  const {g,c,job}=crew('living')
  assert.equal(crew(true).job()?.choice,'mine')
  c.population=2
  assert.equal(job()?.choice,'mine')
  c.population=3
  assert.equal(job()?.choice,'road')
  g.improvements[tile]='road'
  assert.equal(job()?.choice,'road')
  g.improvements[tile+1]='road'
  assert.equal(job()?.choice,'mine')
  assert.deepEqual(g.improvements,{[tile]:'road',[tile+1]:'road'})
})
