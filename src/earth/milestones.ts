// SPDX-License-Identifier: AGPL-3.0-only
import { eras } from './content.ts'
import { combatCue } from './duty.ts'
import { newsText, tr } from './i18n.ts'
import type { EventKind, News, View } from './types.ts'
import type { Voice } from './instruments.ts'

// Each phrase is written as voice, sounding MIDI note, delay, duration,
// level and pan. The echoes move across the stage rather than the map.
type Accent=[Voice,number,number,number,number,number]
export const motifs={
  complete:[
    ['spiccato',50,0,.26,.23,-.3],['spiccato',57,.13,.26,.24,.25],
    ['piano',62,.26,.79,.27,.11],['harp',69,.27,.81,.21,-.19]
  ],
  diplomacy:[
    ['horn',55,0,.69,.19,-.32],['flute',67,.31,.33,.23,.32],
    ['flute',69,.56,.47,.21,.27],['horn',62,.62,.7,.17,-.22]
  ],
  era:[
    ['timpani',38,0,1.3,.32,.11],['horn',50,.01,1.59,.25,-.29],
    ['horn',57,.24,1.38,.22,.21],['harp',62,.53,1.13,.27,-.23],
    ['harp',66,.67,.95,.23,-.04],['celesta',74,.86,1.14,.21,.34]
  ],
  loss:[
    ['timpani',36,0,1.28,.25,.12],['horn',53,.02,.66,.23,-.19],
    ['strings',45,.15,1.45,.21,.21],['horn',50,.47,1.3,.24,-.12]
  ],
  arrival:[
    ['harp',62,0,.72,.24,-.29],['flute',74,.07,.29,.21,.16],
    ['flute',69,.27,.53,.2,.26],['harp',57,.3,.76,.19,-.15]
  ]
} satisfies Record<string,Accent[]>
export type Milestone=keyof typeof motifs
export function isMilestone(key:string|undefined):key is Milestone {
  return !!key&&Object.hasOwn(motifs,key)
}
const priority=['victory','loss','defend','capture','battle','era','trade','diplomacy','complete',
  'arrival','found','research','recruit'] as const
type Result=typeof priority[number]
type Response='tension'|'resolution'
export type Announcement={cue:Result,title:string,detail:string,response?:Response}
const eventCue:Partial<Record<EventKind,Result>>={
  loss:'loss',defend:'defend',capture:'capture',battle:'battle',trade:'trade',
  diplomacy:'diplomacy',contact:'diplomacy',build:'complete',arrival:'arrival',
  found:'found',discovery:'research',recruit:'recruit'
}

export function cueTitle(cue:Result) {
  const names:Record<Result,string>={
    victory:tr('Victory','Victoria'),loss:tr('Loss','Pérdida'),defend:tr('Under attack','Bajo ataque'),
    capture:tr('City captured','Ciudad conquistada'),battle:tr('Battle','Batalla'),
    era:tr('New era','Nueva era'),trade:tr('Trade','Comercio'),diplomacy:tr('Diplomacy','Diplomacia'),
    complete:tr('Completed','Obra terminada'),arrival:tr('Arrival','Llegada'),
    found:tr('City founded','Ciudad fundada'),research:tr('Discovery','Descubrimiento'),
    recruit:tr('Recruited','Reclutamiento')
  }
  return names[cue]
}

// Combine one server update into one sound and one caption, even when a
// returning player sees many turns. Never infer events from localized text.
export function milestoneBatch(before:View|null|undefined,v:View,fresh:News[]):Announcement|undefined {
  if(!before || before.me!==v.me || before.turn>v.turn) return
  const labels=new Map<Result,string[]>()
  function add(cue:Result,text:string) {
    const group=labels.get(cue)??[]
    group.push(text)
    labels.set(cue,group)
  }
  const cursor=before.self.news.at(-1)?.id??0
  for(const event of fresh) {
    if(event.audience!==v.me || (event.id??0)<=cursor) continue
    const cue=event.kind && eventCue[event.kind]
    if(cue) add(cue,newsText(event))
  }
  if(v.winner!==null && before.winner===null) {
    if(v.winner===v.me) {
      if(v.self.projects.includes('colony')) add('arrival',tr('Mars colony','Colonia en Marte'))
      add('victory',v.reason)
    } else add('loss',tr('Campaign ended','Fin de la campaña'))
  } else if(!before.self.eliminated && v.self.eliminated) {
    add('loss',tr('Civilization lost','Civilización perdida'))
  }
  // Old saves or a wrapped report ring can lack the full event record.
  if((v.self.losses??0)>(before.self.losses??0) && !labels.has('loss'))
    add('loss',tr('Unit or settlement lost','Unidad o asentamiento perdido'))
  const fight=combatCue(before.self,v.self)
  if(fight && !labels.has(fight) && !labels.has('loss')) add(fight,'')
  if(v.self.era>before.self.era) {
    const spanish=['Primeros asentamientos','Mundo antiguo','Era del conocimiento',
      'Era industrial','Era de la información','Era interplanetaria']
    add('era',tr(eras[v.self.era],spanish[v.self.era]))
  }
  const groups=priority.filter(cue=>labels.has(cue))
  if(!groups.length) return
  const cue=groups[0]
  const title=groups.map(key=>{
    const n=labels.get(key)!.length
    return cueTitle(key)+(n===1?'':' ×'+n)
  }).join(' · ')
  const detail=labels.get(cue)![0]
  let response:Response|undefined
  if(cue==='diplomacy') {
    if(v.relations.some((r,i)=>r==='war' && before.relations[i]!=='war')) response='tension'
    else if(v.relations.some((r,i)=>r==='peace' && before.relations[i]==='war')) response='resolution'
  }
  return {cue,title,detail,response}
}
