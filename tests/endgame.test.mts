// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import './ignore-css.mts'
import { applyCommand, createGame, project } from '../src/earth/engine.ts'
import { personalArchive, replayFrame } from '../src/earth/epilogue.ts'
import { setLanguage,term } from '../src/earth/i18n.ts'
import type { View } from '../src/earth/types.ts'
const { finalStats, openOutcome, replayArtwork }=await import('../src/earth/endgame.ts')

function ending(mars:boolean) {
  const game=applyCommand(createGame(['finland','egypt'],0,undefined,'easy',false,true),0,
    {type:'found',unit:1,name:'River & Home'})
  game.winner=mars?0:1
  game.reason=mars?'Established a permanent colony on Mars.':'Last independent civilization on Earth.'
  if(mars) game.players[0].projects=['orbit','reactor','habitat','colony']
  return project(game,0)
}

// Exercise dialog content with the actual client entry point, avoiding any
// dependency on a browser for the title, controls and archive regression tests.
function cover(v:View,live:boolean) {
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document')
  let background=''
  const screen={innerHTML:'',style:{setProperty(key:string,value:string){if(key==='--od-image')background=value}},addEventListener(){},querySelector(){return null}}
  const box={setAttribute(){},addEventListener(){},append(){},showModal(){}}
  const doc={baseURI:'https://example.invalid/games/opendynasty/',createElement:(tag:string)=>tag==='dialog'?box:screen,body:{append(){}}}
  const api={user:'me',async list(){return []},async read(){throw new Error('unexpected network request')}}
  Object.defineProperty(globalThis,'document',{configurable:true,value:doc})
  try {
    openOutcome(v,api,live?()=>{}:undefined)
    const asset=v.self.projects.includes('colony')?'panoramas/mars.webp':'concepts/living-antiquity.png'
    assert.equal(background,'url("'+doc.baseURI+asset+'")')
    return screen.innerHTML
  } finally {
    if(descriptor) Object.defineProperty(globalThis,'document',descriptor)
    else Reflect.deleteProperty(globalThis,'document')
  }
}

test('live outcomes have map and worlds actions, archives retain the current world',()=>{
  const mars=ending(true),earth=ending(false)
  const html=cover(mars,true),archive=cover(earth,false)
  for(const key of ['Suomi','A home on Mars','Inspect Earth','Return to worlds','Replay flight','Hall of Fame','Campaign statistics','Territory replay'])
    assert.ok(html.includes(key),key)
  assert.match(archive,/A world united/)
  assert.match(archive,/The campaign ends/)
  assert.match(archive,/Hall of Fame/)
  assert.doesNotMatch(archive,/Inspect Earth|Replay flight|Return to worlds/)
  assert.match(finalStats(mars),/Space projects<\/dt><dd>4/)
  assert.match(finalStats(earth),/Space projects<\/dt><dd>0/)
  setLanguage('es')
  try {
    assert.match(cover(mars,true),/Un hogar en Marte/)
    assert.match(cover(earth,false),/Salón de la fama/)
    assert.ok(cover(earth,false).includes(term('Egypt')+' · Ganador'))
    assert.match(finalStats(mars),/Proyectos espaciales/)
  } finally {setLanguage('en')}
})

test('district names are escaped in both text and SVG. Missing terrain has an empty state',()=>{
  const v=ending(true),history=personalArchive(v),first=history[0]
  first.params!.city='<script> & Home'
  const html=replayArtwork(replayFrame(history,0))
  assert.doesNotMatch(html,/<script>/)
  assert.match(html,/<title>&lt;script&gt; &amp; Home<\/title>/)
  assert.match(html,/Last recorded holdings · 1 · &lt;script&gt; &amp; Home/)
  delete first.ground
  assert.match(replayArtwork(replayFrame(history,0)),/No known terrain yet/)
})
