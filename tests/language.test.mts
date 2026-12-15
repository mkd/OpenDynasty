// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { tradePanel } from '../src/earth/tradeui.ts'
import { count, newsText, setLanguage, term } from '../src/earth/i18n.ts'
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

test('River Fair terms and receipts change language while city names and orders stay literal',()=>{
  let game=createGame(['finland'],1,17,'normal',true,true)
  game=applyCommand(game,0,{type:'found',unit:1,name:'River & Pine'})
  game=applyCommand(game,0,{type:'seek',unit:3})
  while(game.turn<20&&!game.trade?.offer) game=applyCommand(game,0,{type:'end'})
  assert.equal(game.trade?.offer?.from,1)
  const show=()=>tradePanel(project(game,0),(_,label)=>term(label))
  const original=show()
  assert.match(original,/River Fair · Trade offer/)
  setLanguage('es')
  try {
    assert.match(show(),/Feria del Río · Oferta comercial/)
    assert.match(show(),/Propuesta de la Feria del Río/)
    assert.match(show(),/River &amp; Pine/)
    assert.match(show(),/10 cosechas · peaje de 1 de oro/)
    assert.match(show(),/Aceptar el paso/)
    setLanguage('en')
    assert.equal(show(),original)
    setLanguage('es')
    game=applyCommand(game,0,{type:'trade',choice:'accept'})
    assert.match(show(),/10 cosechas restantes/)
    game=applyCommand(game,0,{type:'end'})
    assert.match(show(),/Ganancias 2 de oro · Rival 1 de oro/)
    game=applyCommand(game,0,{type:'trade',choice:'close'})
    assert.match(show(),/Paso cerrado/)
    assert.match(show(),/Desviar la ruta/)
  } finally {setLanguage('en')}
})

test('income, technology requirements and launch milestones use Spanish while city names stay literal',async()=>{
  await import('./ignore-css.mts')
  const {council,summary}=await import('../src/earth/council.ts')
  const game=createGame(['finland'],1,17,'normal',true,true)
  const v=project(applyCommand(game,0,{type:'found',unit:1,name:'Library'}),0)
  v.milestones=[[],['orbit','reactor','habitat']]
  setLanguage('es')
  try {
    assert.match(summary(v),/Library/)
    assert.match(summary(v),/Las alianzas aportan/)
    const world=council(v,{section:'world',tile:0,unit:null,route:false},[])
    assert.match(world,/Requiere Ingeniería planetaria/)
    assert.match(world,/Hitos públicos/)
    assert.match(world,/Astillero orbital · Núcleo de fusión · Hábitat/)
    assert.match(world,/Última ventana de lanzamiento/)
  } finally {setLanguage('en')}
})

test('short purchase receipts preserve the saved report and literal names',t=>{
  t.after(()=>setLanguage('en'))
  const event=report('funded',{city:'Library',item:'Library'})
  const saved=JSON.stringify(event)
  assert.equal(newsText(event),'Library bought Library.')
  assert.equal(newsText({text:event.text}),event.text)
  assert.equal(newsText({...event,params:{city:'Library'}}),event.text)
  setLanguage('es')
  assert.equal(newsText(event),'Library compró Biblioteca.')
  assert.equal(newsText({text:event.text}),event.text)
  assert.equal(JSON.stringify(event),saved)
})
