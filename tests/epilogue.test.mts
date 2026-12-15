// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { campaignResult,campaignStats,hallRecords,passage,personalArchive,replayCamera,replayFrame,victoryReason } from '../src/earth/epilogue.ts'
import { neighbors, WIDTH } from '../src/earth/grid.ts'
import { setLanguage } from '../src/earth/i18n.ts'
import type { Memory } from '../src/earth/history.ts'
import type { RoomSummary } from '../src/earth/types.ts'

test('the replay grows from witnessed geography and records only this seat’s city transactions',()=>{
  const game=applyCommand(createGame(['finland','egypt'],0,undefined,'normal',false,true),0,{type:'found',unit:1})
  const v=project(game,0)
  const original=structuredClone(v.self.history![0])
  const tile=original.tile!,town=neighbors(tile)[2]
  const add=(e:Partial<Memory>)=>v.self.history!.push({...original,...e})
  add({audience:1,tile:15,ground:'mountains',params:{city:'Secret'}})
  add({turn:v.turn+5,tile:37,params:{city:'Future'}})
  add({tile:town,ground:'forest',district:['','','','','',''],params:{city:'New'},key:'capture',kind:'capture'})
  add({key:'lost',kind:'loss'})
  add({key:'capture',kind:'loss'})
  add({tile,params:{city:'Returned'},key:'capture',kind:'capture'})
  const before=structuredClone(v),history=personalArchive(v)
  assert.equal(history.length,5)
  assert.deepEqual(replayFrame(history,0).places.get(tile),{name:'Turku',held:true})
  assert.equal(replayFrame(history,0).places.has(town),false)
  assert.equal(replayFrame(history,1).places.get(town)?.held,true)
  assert.equal(replayFrame(history,2).places.get(tile)?.held,true)
  assert.equal(replayFrame(history,3).places.get(tile)?.held,false)
  const last=replayFrame(history,4)
  assert.equal(last.places.get(tile)?.name,'Returned')
  assert.ok(!last.ground.has(15)&&!last.ground.has(37))
  assert.deepEqual(v,before)
  assert.deepEqual(personalArchive(project(game,1)),[])
  assert.equal(replayFrame(Array(384).fill(original),65).partial,true)
})

test('district projection uses the short distance across the date line',()=>{
  const tiles=[WIDTH-1,0,1]
  const camera=replayCamera(tiles)
  assert.equal(camera.position(1).x-camera.position(WIDTH-1).x,64)
  assert.equal(camera.bounds.split(' ')[2],'128')
})

test('victory route handles legacy Mars and Earth outcomes, losses, ties and seat-local totals',()=>{
  const v=project(createGame(['finland','egypt'],0),0)
  assert.equal(campaignResult(v),undefined)
  v.winner=1
  v.reason='Last independent civilization on Earth.'
  assert.deepEqual(campaignStats(v).map(stat=>stat[1]),[0,0,0,0,v.explored.length,v.self.gold])
  assert.equal(campaignResult(v)?.won,false)
  assert.equal(campaignResult(v)?.mars,false)
  v.winner=0
  v.reason='Established a permanent colony on Mars. Simultaneous colonies. Science reserves tied. Earlier seat order decided the race.'
  assert.equal(campaignResult(v)?.mars,true)
  assert.equal(campaignResult(v)?.won,true)
  const event={turn:8,key:'victory',params:{civ:'Suomi',reason:v.reason},text:'Suomi wins. '+v.reason}
  assert.equal(passage(event),event.text)
  setLanguage('es')
  try {
    assert.match(passage(event),/Victoria de Suomi.*orden inicial/)
    assert.match(victoryReason(v.reason.replace(/Science reserves.+/,'The larger remaining science reserve decided the race.')),/mayor reserva/)
  } finally {setLanguage('en')}
})

test('Hall includes retained finished rooms for this user, even if the host changed or summary predates results',()=>{
  const room:RoomSummary={code:'ACEDCAFE',status:'finished',turn:211,players:[{user:'me',civ:'egypt'}],host:'me',bots:2,revision:0,
    result:{civ:'egypt',route:'mars'}}
  const records=hallRecords([room,{...room,status:'active'},{...room,players:[{user:'them',civ:'egypt'}]},
    {...room,result:undefined},{...room,result:{civ:'finland',route:'earth'}}],'me')
  assert.deepEqual(records.map(x=>x.won),[true,false,false])
  assert.ok(!JSON.stringify(records).includes('them'))
  assert.deepEqual(hallRecords([room],null),[])
})
