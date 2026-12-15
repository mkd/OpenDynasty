// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newsText, setLanguage, term } from '../src/earth/i18n.ts'
import { report } from '../src/earth/messages.ts'
import { production, governments, religions, techs } from '../src/earth/content.ts'
import { resourceEffect } from '../src/earth/resources.ts'

test('all discoveries, production cards, governments and beliefs have Spanish descriptions',t=>{
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  const details=[...Object.values(production).map(row=>row.detail),
    ...Object.values(governments).map(row=>row.effect),...Object.values(religions),
    ...Object.values(techs).map(row=>row.effect)]
  for(const detail of details) {
    assert.notEqual(term(detail),detail,detail)
    assert.doesNotMatch(term(detail),/undefined|base moves| sight| strength/)
  }
  assert.equal(term(production.settler.detail),'Funda una ciudad. Formar esta unidad cuesta un habitante. 1 movimiento básico · 2 de visión')
  assert.equal(resourceEffect('iron'),'+1 producción · +1 defensa')
  assert.equal(term('Earn 80 gold and 40 faith and retire this unit.'),'Gana 80 de oro y 40 de fe y retira esta unidad.')
  assert.equal(term('Need 24 more gold.'),'Faltan 24 de oro.')
  assert.equal(term('Earned in Library'),'Earned in Library')
})

test('queued production translates prerequisites and item labels without interpreting city names',t=>{
  const event=report('queueBatch',{city:'Rome',items:'Library (Already scheduled), Mars colony (Finish Orbital shipyard, Fusion core, and Living habitat first)'})
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  assert.equal(newsText(event),'Rome omitió Biblioteca (Ya está en la cola), Colonia de Marte (Completa primero Astillero orbital, Núcleo de fusión y Hábitat).')
  assert.equal(newsText(report('capture',{civ:'Rome',city:'Rome'})),'Roma conquistó Rome.')
  setLanguage('en')
  assert.equal(newsText(event),event.text)
})

import { pace, remaining } from '../src/earth/clock.ts'
test('a language switch changes countdown labels without changing a host deadline',t=>{
  const clock={minutes:5,graceMs:60000,deadline:50000}
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  assert.equal(pace(clock),'5 min + 1 min de cortesía')
  assert.equal(remaining(clock,1000),'Turno 0:49')
  assert.equal(remaining(clock,50000),'Cortesía 1:00')
  assert.equal(remaining(clock,110000),'Resolviendo el turno…')
  assert.equal(remaining({...clock,remainingMs:1000},110000),'Reloj en pausa')
  setLanguage('en')
  assert.equal(remaining(clock,50000),'Grace 1:00')
})

import { fieldGuide } from '../src/earth/help.ts'
test('the field guide distinguishes managed accounts from guest campaigns in each language',t=>{
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  assert.match(fieldGuide(true),/guarda tus mundos en tu cuenta/)
  assert.doesNotMatch(fieldGuide(true),/guest|invitado|Move across|Other civilizations/)
  assert.match(fieldGuide(false),/14 días/)
  assert.match(fieldGuide(false),/la colonia de Marte/)
  setLanguage('en')
  assert.match(fieldGuide(false),/14-day guest/)
})
