// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshEvents } from '../src/earth/events.ts'
import { setLanguage } from '../src/earth/i18n.ts'
import { milestoneBatch, motifs, cueTitle } from '../src/earth/milestones.ts'
import { captionControls, showCaption, clearCaption, toggleCaptions } from '../src/earth/captions.ts'
import { prefs } from '../src/earth/preferences.ts'
import type { News, View } from '../src/earth/types.ts'

function view(...news:News[]):View {
  return {turn:7,me:0,relations:['','peace'],self:{era:1,news,projects:[]},winner:null} as unknown as View
}
function item(kind:News['kind'],id=1):News {
  return {turn:7,kind,id,audience:0,text:'Seat-local report '+id}
}

test('each milestone has its own short phrase, different from order acknowledgements',()=>{
  const patterns=new Set<string>()
  for(const [key,notes] of Object.entries(motifs)) {
    assert.ok(captionControls().includes('value="'+key+'"'))
    assert.ok(notes.length>=3)
    assert.ok(notes.every(([,k,delay,length,level,pan])=>k>0 && k<100 &&
      delay>=0 && length>0 && delay+length<=2.1 && level<.4 && Math.abs(pan)<.5))
    patterns.add(notes.map(([voice,key,delay])=>voice+key+'@'+delay).join('/'))
  }
  assert.equal(patterns.size,5)
  for(const [kind,cue] of [['loss','loss'],['arrival','arrival'],['build','complete'],
    ['contact','diplomacy'],['diplomacy','diplomacy']] as const) {
    const event=item(kind)
    const result=milestoneBatch(view(),view(event),[event])!
    assert.equal(result.cue,cue)
    assert.equal(result.title,cueTitle(cue))
    assert.equal(result.detail,event.text)
  }
  const next=view()
  next.self.era=2
  assert.equal(milestoneBatch(view(),next,[])?.cue,'era')
  assert.equal(milestoneBatch(next,next,[]),undefined)
})

test('one catch-up batch produces one cue with grouped captions, excludes other seats and does not replay',()=>{
  const old=item('diplomacy')
  const before=view(old)
  const newer=[item('build',2),item('build',3),item('arrival',4),item('loss',5),item('trade',6)]
  const after=view(old,...newer)
  after.turn+=6
  after.self.era++
  const fresh=freshEvents(before,after)
  const other={...item('defend',7),audience:1}
  const batch=milestoneBatch(before,after,[old,...fresh,other])!
  assert.equal(batch.cue,'loss')
  assert.equal(batch.detail,newer[3].text)
  assert.equal(batch.title,'Loss · New era · Trade · Completed ×2 · Arrival')
  assert.equal(milestoneBatch(after,after,fresh),undefined)
  assert.equal(milestoneBatch(null,after,fresh),undefined)
  assert.equal(milestoneBatch(after,before,fresh),undefined)
})

test('diplomacy distinguishes war from peace and the final outcome takes priority',()=>{
  const event=item('diplomacy')
  const before=view()
  const war=view(event)
  war.relations[1]='war'
  assert.equal(milestoneBatch(before,war,[event])?.response,'tension')
  const peace=view(item('diplomacy',2))
  assert.equal(milestoneBatch(war,peace,peace.self.news)?.response,'resolution')
  peace.winner=0
  peace.self.projects=['colony']
  peace.reason='Established a permanent colony on Mars.'
  const outcome=milestoneBatch(war,peace,peace.self.news)!
  assert.equal(outcome.cue,'victory')
  assert.match(outcome.title,/Arrival/)
  peace.winner=1
  assert.equal(milestoneBatch(war,peace,[])?.cue,'loss')
})

test('Spanish captions use the localized news and preserve literal names',t=>{
  setLanguage('es')
  t.after(()=>setLanguage('en'))
  const event={...item('build'),key:'complete',params:{place:'Library',item:'Market'}}
  const result=milestoneBatch(view(),view(event),[event])!
  assert.equal(result.title,'Obra terminada')
  assert.equal(result.detail,'Library completó Mercado.')
  const won=view()
  won.winner=won.me
  won.reason='Established a permanent colony on Mars.'
  assert.equal(milestoneBatch(view(),won,[])?.detail,'Se fundó una colonia permanente en Marte.')
})

test('muted and reduced-motion captions appear immediately, replace one another and respect local preference',t=>{
  class Element {
    className=''
    classList={add:(name:string)=>{this.className+=' '+name}}
    textContent=''
    dataset:Record<string,string>={}
    children:Element[]=[]
    append(child:Element){this.children.push(child)}
    remove(){host.children=host.children.filter(el=>el!==this)}
    setAttribute(){}
  }
  const host=new Element(),pref=new Map<string,string>()
  let timers=0
  const motion=prefs.reduceMotion
  Object.assign(globalThis,{
    document:{querySelector:()=>null,getElementById:()=>host,createElement:()=>new Element()},
    window:{clearTimeout(){},setTimeout(){return ++timers}},
    localStorage:{getItem:(key:string)=>pref.get(key),setItem:(key:string,val:string)=>pref.set(key,val)}
  })
  t.after(()=>{
    prefs.reduceMotion=motion
    clearCaption()
    for(const key of ['window','document','localStorage']) Reflect.deleteProperty(globalThis,key)
  })
  pref.set('od.muted','true')
  prefs.reduceMotion=true
  showCaption({cue:'era',title:'New era',detail:'Industrial age'})
  assert.equal(host.children.length,1)
  assert.equal(host.children[0].className,'event-caption')
  showCaption({cue:'arrival',title:'Arrival',detail:'<not markup>'})
  assert.equal(host.children.length,1)
  assert.equal(host.children[0].children[1].textContent,'<not markup>')
  assert.equal(timers,2)
  pref.set('od.persistentCaptions','true')
  showCaption({cue:'era',title:'Keep this announcement',detail:'Report'})
  assert.equal(timers,2)
  assert.match(host.children[0].className,/pinned-caption/)
  const button=host.children[0].children.at(-1) as unknown as HTMLButtonElement
  assert.equal(button.textContent,'Dismiss caption')
  button.onclick!.call(button,{} as PointerEvent)
  assert.equal(host.children.length,0)
  toggleCaptions(host as unknown as HTMLElement)
  showCaption({cue:'arrival',title:'Arrival',detail:'Hidden'})
  assert.equal(host.children.length,0)
})
