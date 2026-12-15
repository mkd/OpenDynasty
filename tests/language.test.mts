// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { count, newsText, setLanguage } from '../src/earth/i18n.ts'
import { year } from '../src/earth/content.ts'
import { report } from '../src/earth/messages.ts'

test('names stay literal when changing the language of a saved report',()=>{
  const game=createGame(['finland'],1,17,'normal',true)
  const founded=applyCommand(game,0,{type:'found',unit:1,name:'Library'})
  const saved=JSON.parse(JSON.stringify(founded))
  const notes=project(saved,0).self.news
  const last=notes.at(-1)!
  assert.equal(last.key,'found')
  assert.deepEqual(last.params,{city:'Library'})
  setLanguage('es')
  try {
    assert.match(newsText(last),/^Se fundó Library\./)
    assert.match(newsText(notes[0]),/Feria del Río/)
    assert.equal(newsText(report('complete',{place:'Library',item:'Library'})),'Library completó Biblioteca.')
    assert.equal(newsText({text:'Saved in 0.9'}),'Saved in 0.9')
    assert.equal(newsText({key:'unknown',params:{},text:'Future'}),'Future')
    assert.equal(newsText({key:'rename',params:{city:'Madrid'},text:'Old format'}),'Old format')
    assert.equal(year(1),'10.000 a. C.')
    assert.equal(year(101),'1 d. C.')
    assert.equal(count(0,'turn','turns','turno','turnos'),'0 turnos')
    assert.equal(count(1,'turn','turns','turno','turnos'),'1 turno')
    assert.deepEqual(saved,founded)
  } finally {setLanguage('en')}
  assert.equal(newsText(last),'Library founded. The governor will manage construction.')
  assert.equal(year(1),'10,000 BC')
})
