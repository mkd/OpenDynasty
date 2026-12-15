// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ages, cities, themes, construction, discoveries, recruits, endings,
  describeUpdate, sceneNotes, echoTheme, phraseNotes } from '../src/earth/cuebook.ts'
import type { Audition, Soundscape } from '../src/earth/audio.ts'
import { scorePreviews, soundLibrary, updateListener } from '../src/earth/sound-panel.ts'
import { setLanguage, term } from '../src/earth/i18n.ts'
import { civs, techs, production } from '../src/earth/content.ts'
import { createGame, project, applyCommand } from '../src/earth/engine.ts'
import { kinds, roster } from '../src/earth/roster.ts'
import { bars, playlist, scoreBar } from '../src/earth/music.ts'
import { freshEvents } from '../src/earth/events.ts'

const detail={civ:'finland',age:5}
test('each of 106 event phrases has distinctive musical content and a real trigger',()=>{
  assert.deepEqual(new Set(Object.keys(themes)),new Set(Object.keys(civs)))
  assert.deepEqual(new Set(Object.keys(discoveries)),new Set(Object.keys(techs)))
  assert.deepEqual(new Set(Object.keys(construction)),new Set(Object.keys(production)
    .filter(id=>production[id].category!=='unit')))
  assert.deepEqual(new Set(Object.keys(recruits)),new Set(kinds.map(kind=>roster[kind].form)))
  assert.equal(ages.length,8)
  assert.equal(cities.length,8)
  const scores=new Set<string>()
  for(const book of [themes,discoveries,construction,recruits,ages,cities,endings]) {
    for(const entry of Object.values(book)) {
      const phrase=phraseNotes(entry,.15,.25)
      assert.match(entry[1],/^[0-9mb_-]+$/)
      assert.ok(phrase.every((n,i)=>n.key>30 && n.key<90 && n.level>0 && n.level<.4 &&
        Math.abs(n.pan)<1 && n.at>=(phrase[i-1]?.at??0) && n.length>0 && n.length<4))
      const code=JSON.stringify(phrase.map(n=>[n.voice,n.key,n.at]))
      assert.ok(!scores.has(code),entry.join(' '))
      scores.add(code)
    }
  }
  assert.equal(scores.size,106)
  const first=sceneNotes('found',{...detail,age:0,first:true})!
  assert.ok(first.length>sceneNotes('found',{...detail,age:0})!.length)
  assert.deepEqual(sceneNotes('victory',{...detail,mars:true}),sceneNotes('launch',detail))
  assert.ok(sceneNotes('victory',detail)!.length<sceneNotes('launch',detail)!.length)
  assert.equal(sceneNotes('complete',detail),undefined)
  assert.equal(sceneNotes('turn',detail),undefined)
})

test('four in-key home answers per piece leave the rest of each track untouched',()=>{
  for(const id of playlist) {
    let echoes=0
    for(let i=0;i<bars;i++) {
      const bar=scoreBar(i,0,id)
      const before=bar.notes.slice()
      echoTheme(i,bar,detail)
      if(before.length===bar.notes.length) continue
      echoes++
      const tones=new Set(before.filter(n=>n.voice==='strings').map(n=>n.key%12))
      for(const n of bar.notes.filter(n=>!before.includes(n))) {
        assert.ok(tones.has(n.key%12))
        assert.ok(n.at>=0 && n.at<bar.length)
      }
    }
    assert.equal(echoes,4,id)
  }
})

test('only fresh reports in the current seat designate a building, recruit or visible source',()=>{
  const game=applyCommand(createGame(['finland'],1,17,'normal',true,true),0,{type:'found',unit:1})
  const town=game.cities.find(c=>c.owner===0)!
  const empire=game.players[0]
  assert.equal(empire.founded,1)
  town.building='granary'
  town.production=16
  empire.techs.push('farming')
  empire.goal='pottery'
  empire.science=24
  const before=project(game,0)
  const next=applyCommand(game,0,{type:'end'})
  const view=project(next,0)
  const events=freshEvents(before,view)
  const d=describeUpdate(view,before,events)
  assert.equal(d.completed,'granary')
  assert.equal(d.tech,'pottery')
  assert.equal(d.where?.complete,town.tile)
  const hidden=describeUpdate({...view,visible:[]},before,events)
  assert.equal(hidden.where?.complete,undefined)
  assert.equal(describeUpdate(view,view,events).completed,undefined)
  assert.equal(describeUpdate(view,undefined,events).tech,undefined)
  assert.equal(describeUpdate(view,{...before,me:1},events).tech,undefined)
  assert.equal(describeUpdate(view,before,events.map(item=>({...item,audience:1}))).completed,undefined)
  const city=next.cities.find(c=>c.owner===0)!
  city.building='worker'
  city.production=15
  const after=project(applyCommand(next,0,{type:'end'}),0)
  assert.equal(describeUpdate(after,view,freshEvents(view,after)).recruit,'worker')
})

test('local labels name the three previews in both languages',t=>{
  t.after(()=>setLanguage('en'))
  for(const [language,labels] of [['en',['City','Discovery','Mars launch']],
    ['es',['Ciudad','Descubrimiento','Lanzamiento a Marte']]] as const) {
    setLanguage(language)
    for(const label of labels) assert.ok(scorePreviews().includes(label))
  }
})

test('all 150 sounds are available by name in English and Spanish',t=>{
  t.after(()=>setLanguage('en'))
  for(const language of ['en','es'] as const) {
    setLanguage(language)
    const groups=soundLibrary()
    assert.equal(groups.length,9)
    assert.equal(groups.flatMap(g=>g.clips).length,150)
    assert.match(scorePreviews(),language==='es'?/Biblioteca sonora/:/Sound library/)
    assert.equal(groups[2].clips[0].label,term('Egypt'))
    for(const [i,group] of groups.entries()) {
      assert.equal(new Set(group.clips.map(c=>c.label)).size,group.clips.length,group.name)
      for(const clip of group.clips) {
        assert.ok(clip.label && clip.label.trim().length>0)
        assert.equal(clip.sound.ambient,i===0)
      }
    }
  }
})

test('selecting a library group changes its fader and refresh keeps the chosen sound',t=>{
  class Item {
    text:string
    constructor(label:string){this.text=label}
  }
  const original=Object.getOwnPropertyDescriptor(globalThis,'Option')
  Object.defineProperty(globalThis,'Option',{value:Item,configurable:true})
  t.after(()=>{
    if(original) Object.defineProperty(globalThis,'Option',original)
    else Reflect.deleteProperty(globalThis,'Option')
  })
  class List {
    options:Item[]=[]
    selectedIndex=0
    add(value:Item){this.options.push(value)}
    replaceChildren(){this.options=[];this.selectedIndex=0}
    onchange=()=>{}
  }
  const group=new List(),cue=new List()
  const play={onclick:()=>{},disabled:false}
  const controls:Record<string,object>={
    '#sound-group':group,'#sound-cue':cue,'#sound-audition':play,'#sound-channel':{},
    '#listening':{},'[data-do="pin-sound"]':{setAttribute(){}},'[data-do="follow-sound"]':{setAttribute(){}}
  }
  const panel={querySelector:(key:string)=>controls[key]} as unknown as HTMLElement
  const played:Audition[]=[]
  let ambient=true
  const score={
    listener:{},canPreview:(sound:Audition)=>sound.ambient===ambient,
    preview:(sound:Audition)=>played.push(sound)
  } as unknown as Soundscape
  updateListener(panel,score)
  assert.equal(group.options.length,9)
  assert.equal(cue.options.length,20)
  assert.equal(play.disabled,false)
  play.onclick()
  assert.deepEqual(played,[soundLibrary()[0].clips[0].sound])
  group.selectedIndex=2
  group.onchange()
  assert.equal(cue.options.length,25)
  assert.equal(play.disabled,true)
  ambient=false
  cue.selectedIndex=8
  updateListener(panel,score)
  assert.equal(play.disabled,false)
  assert.equal(cue.selectedIndex,8)
  assert.equal(group.options.length,9)
  play.onclick()
  assert.deepEqual(played[1],soundLibrary()[2].clips[8].sound)
})
