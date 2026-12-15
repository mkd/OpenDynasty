// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lobby, waiting, filterNations } from '../src/earth/lobby.ts'
import { setLanguage } from '../src/earth/i18n.ts'

test('the Spanish launch screen covers private rooms, search by city and bonus, and the archive',()=>{
  const flags=['finland','norse','sweden'].map(civ=>({dataset:{civ},hidden:false}))
  const panels=Object.fromEntries(['setup-heading','settings','homeland','roster','no-match'].map(k=>[k,{innerHTML:''}]))
  const old=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:{},getElementById:(id:string)=>panels[id],querySelectorAll:()=>flags}})
  try {
    setLanguage('es')
    lobby('finland','solo',[],3,'',false,[],17,'normal',true)
    assert.match(panels.homeland.innerHTML,/Semilla 17/)
    assert.match(panels.settings.innerHTML,/Generar otro mapa/)
    filterNations('ciencia hämeenlinna')
    assert.deepEqual(flags.map(f=>f.hidden),[false,true,true])
    lobby('finland','host',[],0,'',false,[])
    assert.match(panels.settings.innerHTML,/Sin límite/)
    assert.match(panels.settings.innerHTML,/Tiempo por turno/)
    assert.match(panels.settings.innerHTML,/todos pulsen Fin del turno/)
    lobby('finland','host',[],0,'',false,[],undefined,'normal',false,5)
    assert.match(panels.settings.innerHTML,/1 min de cortesía/)
    lobby('finland','join',[],0,'"<foo>',false,[])
    assert.doesNotMatch(panels.settings.innerHTML,/<foo>/)
    const room={code:'12345678',host:'Amber',players:[{user:'Amber',civ:'finland'}],turn:1,
      revision:1,status:'lobby' as const,bots:0}
    waiting({...room,view:null},'Amber')
    assert.match(panels.roster.innerHTML,/15 plazas libres/)
    assert.match(panels.settings.innerHTML,/Esperando a un rival/)
    lobby('finland','resume',[room],0,'',false,[])
    assert.match(panels.settings.innerHTML,/Salón de la fama/)
    assert.match(panels.roster.innerHTML,/Sin bots/)
    const visible=()=>panels.roster.innerHTML.replace(/<[^>]*>/g,'')
    assert.doesNotMatch(visible(),/12345678/)
    const named={...room,title:'León & "Luna"'}
    lobby('finland','resume',[named,{...named,code:'87654321'}],0,'',false,[])
    assert.match(visible(),/León &amp; &quot;Luna&quot; · 2/)
    assert.doesNotMatch(visible(),/12345678|87654321/)
    assert.match(panels.settings.innerHTML,/>Cargar</)
    waiting({...named,view:null},'Amber')
    assert.match(panels['setup-heading'].innerHTML,/León &amp; &quot;Luna&quot;/)
    assert.match(panels.roster.innerHTML,/<strong>12345678<\/strong>/)
  } finally {
    if(old) Object.defineProperty(globalThis,'document',old)
    else Reflect.deleteProperty(globalThis,'document')
    setLanguage('en')
  }
})
