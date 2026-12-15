// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newsText, setLanguage, term } from '../src/earth/i18n.ts'
import { report } from '../src/earth/messages.ts'
import { production, governments, religions, techs } from '../src/earth/content.ts'
import { resourceEffect } from '../src/earth/resources.ts'
import { pace, remaining } from '../src/earth/clock.ts'
import { fieldGuide } from '../src/earth/help.ts'
import { createGame, applyCommand, project } from '../src/earth/engine.ts'
import { waitForAbsent } from '../server/turns.mjs'
import { announce } from '../src/earth/trade.ts'
import { civicPanel } from '../src/earth/charter-panel.ts'
import { exchangePanel } from '../src/earth/exchange-panel.ts'
import { hoverDetails } from '../src/earth/hover.ts'
import { orderList, report as unitReport } from '../src/earth/unitlist.ts'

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

test('the field guide distinguishes managed accounts from guest campaigns in each language',t=>{
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  assert.match(fieldGuide(true),/guarda tus mundos en tu cuenta/)
  assert.doesNotMatch(fieldGuide(true),/guest|invitado|Move across|Other civilizations/)
  assert.match(fieldGuide(false),/14 días/)
  assert.match(fieldGuide(false),/la colonia de Marte/)
  assert.match(fieldGuide(false),/Máquina de vapor.*Infraestructura/)
  assert.match(fieldGuide(false),/dos eras.*descuento/)
  assert.match(fieldGuide(false),/período de cortesía/)
  setLanguage('en')
  assert.match(fieldGuide(false),/14-day guest/)
})

test('map cards, orders and alerts use the current language without changing authored city names',t=>{
  const game=applyCommand(createGame(['finland'],1,17,'normal',true,true),0,{type:'found',unit:1,name:'Library & Mine'})
  const view=project(game,0)
  const original=JSON.stringify(view)
  const town=view.cities[0], unit=view.units.find(x=>x.owner===0&&x.kind==='worker')!
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  const card=hoverDetails(view,town.tile,null)!.html
  assert.match(card,/Library &amp; Mine/)
  assert.match(card,/Abrir ciudad/)
  assert.match(card,/Población 1/)
  assert.doesNotMatch(card,/Open city|gold to fund|On this hex/)
  assert.match(hoverDetails(view,unit.tile,unit.id)!.html,/Mostrar todas las órdenes/)
  assert.doesNotMatch(orderList(view,null),/Give orders|awaiting orders|Moves|Health/)
  const announcement=unitReport(view,[{...unit,trained:view.turn,tile:town.tile}])
  assert.match(announcement,/Trabajador disponible en Library &amp; Mine/)
  assert.match(announcement,/Cerrar aviso/)
  setLanguage('en')
  assert.match(hoverDetails(view,town.tile,null)!.html,/Open city/)
  assert.equal(JSON.stringify(view),original)
})

test('server notices, validation and diplomacy retain precise numbers and unknown errors',t=>{
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  assert.equal(term('Incorrect account name or password.'),'Nombre de cuenta o contraseña incorrectos.')
  assert.equal(term('Another player chose that civilization.'),'Otro jugador ha elegido esa civilización.')
  assert.equal(term('Choose a city name of up to 32 characters.'),'Elige un nombre de hasta 32 caracteres para la ciudad.')
  assert.match(term('Use a password of 12–128 characters.'),/12 a 128 caracteres/)
  assert.match(term('You need 2 more gold.'),/2 de oro/)
  assert.equal(term('Wait until turn 24 to negotiate.'),'Espera al turno 24 para negociar.')
  assert.equal(term('Wait until turn 42 before another diplomatic offer.'),'Espera al turno 42 para proponer otro acuerdo diplomático.')
  assert.equal(term('Unknown error in Library.'),'Unknown error in Library.')
  assert.equal(term('toString'),'toString')
  const victory=report('victory',{civ:'Finland',reason:'Established a permanent colony on Mars. Simultaneous colonies. Science reserves tied. Earlier seat order decided the race.'})
  assert.match(newsText(victory),/Victoria de Finlandia.*Marte.*empataron/)
  setLanguage('en')
  assert.equal(newsText(victory),victory.text)
  assert.equal(term('Incorrect account name or password.'),'Incorrect account name or password.')
})

test('new turn reminders and frontier notices switch language while preserving English fallbacks',t=>{
  const start=createGame(['finland','rome'],0,17,'normal',false,'living')
  const next=waitForAbsent(applyCommand(start,0,{type:'end'}))
  const ready=next.players[0].news.at(-1)!
  const waiting=next.players[1].news.at(-1)!
  const trade=createGame(['finland'],1,17,'normal',true,'living')
  announce(trade,'The offer lapsed. Propose your own terms when talks reopen.')
  const event=trade.players[0].news.at(-1)!
  const state=JSON.stringify([ready,waiting,event])
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  assert.match(newsText(ready),/turno 1.*conservaron su plaza/)
  assert.match(newsText(waiting),/turno 1.*Conservas tu plaza/)
  assert.match(newsText(event),/La oferta ha caducado/)
  assert.equal(newsText({text:event.text}),event.text)
  setLanguage('en')
  assert.equal(newsText(waiting),'Turn 1 deadline and grace period ended. Your unissued orders waited. You keep your seat.')
  assert.equal(newsText(event),trade.trade!.reason)
  assert.equal(state,JSON.stringify([ready,waiting,event]))
})

test('v2 campaigns keep text-only turn reminders and frontier notices',()=>{
  const game=waitForAbsent(createGame(['finland','rome'],0,17,'normal',false,true))
  const trade=createGame(['finland'],1,17,'normal',true,true)
  announce(trade,'A trading city changed hands. The agreement ended.')
  for(const g of [game,trade]) for(const player of g.players) {
    const event=player.news.at(-1)!
    assert.equal(event.key,undefined)
    assert.equal(event.params,undefined)
    assert.equal(newsText(event),event.text)
  }
})

test('a custom name matching a built-in tradition stays literal, including after reload',t=>{
  const adopt=(living:boolean,name?:string)=>{
    const start=createGame(['finland'],1,17,'normal',false,living?'living':true)
    const town=applyCommand(start,0,{type:'found',unit:1,name:'Library'})
    const game=applyCommand(town,0,{type:'tradition',choice:'forge',name})
    return project(JSON.parse(JSON.stringify(game)),0)
  }
  const old=adopt(false), builtIn=adopt(true), named=adopt(true,'Hill guilds')
  assert.deepEqual(old.self.heritage,{name:'Hill guilds',choice:'forge'})
  assert.deepEqual(old.self.news.at(-1)?.params,{name:'Hill guilds'})
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  for(const v of [old,named,builtIn]) {
    const expected=v===builtIn?'Gremios de las colinas':'Hill guilds'
    assert.equal(newsText(v.self.news.at(-1)!),'Se estableció la tradición de '+expected+'.')
    assert.ok(civicPanel(v,()=>'(action)').includes('Tradición · '+expected))
  }
})

test('public rival projects localize the civilization without interpreting the owner’s city name',t=>{
  const complete=(living:boolean)=>{
    const game=applyCommand(createGame(['rome','finland'],0,17,'normal',false,living?'living':true),0,{type:'found',unit:1,name:'Rome'})
    game.players[0].techs=Object.keys(techs)
    game.cities[0].production=production.orbit.cost
    const building=applyCommand(game,0,{type:'build',city:game.cities[0].id,choice:'orbit'})
    return applyCommand(applyCommand(building,0,{type:'end'}),1,{type:'end'})
  }
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  const game=complete(true)
  const mine=game.players[0].news.find(n=>n.key==='complete')!
  const other=game.players[1].news.find(n=>n.key==='rivalProject')!
  assert.equal(newsText(mine),'Rome completó Astillero orbital.')
  assert.equal(newsText(other),'Roma completó Astillero orbital.')
  assert.equal(mine.text,other.text)
  const old=complete(false).players[1].news.find(n=>n.key==='complete')!
  assert.deepEqual(old.params,{place:'Rome',item:'Orbital shipyard'})
  assert.equal(newsText(old),newsText(mine))
})

test('exchange offers translate the partner and leave the identical city name in place',t=>{
  const game=applyCommand(createGame(['finland','rome'],0,17,'normal',false,'living'),0,{type:'found',unit:1,name:'Rome'})
  game.players[0].contacts=[1]
  const view=project(game,0)
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  const panel=exchangePanel(view,(_,name)=>name)
  assert.match(panel,/Proponer a Roma/)
  assert.match(panel,/<b>Rome<\/b>/)
  assert.match(panel,/Mercancías/)
})
