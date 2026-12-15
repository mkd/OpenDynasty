// SPDX-License-Identifier: AGPL-3.0-only
// Original campaign miniatures © OpenDynasty contributors, CC BY-SA 4.0.
import { ageIndex } from './ages.ts'
import { roster, type Form } from './roster.ts'
import type { News, View } from './types.ts'
import type { Voice } from './instruments.ts'
import type { Note } from './orchestra.ts'

// Scale degrees above D, 0 is the fifth below, m and b the flattened third
// and seventh. A dash extends a note, _ is a breath. Each gesture pairs a
// melodic player with an answering voice. Nothing here consumes game RNG.
export type Phrase = [lead:Voice,line:string,reply:Voice]
const scale:Record<string,number>={0:57,1:62,2:64,m:65,3:66,4:67,5:69,6:71,b:72,7:73,8:74,9:76}
export const themes:Record<string,Phrase>={
  egypt:      ['lute','15-m42-1','flute'],
  rome:       ['horn','0-115-38','timpani'],
  china:      ['flute','3-5265-8','harp'],
  maya:       ['harp','5-8_5m-1','drum'],
  india:      ['flute','12m-5b58','lute'],
  greece:     ['harp','032-1351','horn'],
  persia:     ['lute','54m2-0-1','strings'],
  mali:       ['harp','1_353-65','spiccato'],
  japan:      ['lute','1-2_5b-8','flute'],
  inca:       ['flute','85-628-5','drum'],
  norse:      ['horn','10-15-b8','strings'],
  haudenosaunee:['flute','6-5321-0','drum'],
  swahili:    ['harp','0-235_68','lute'],
  khmer:      ['glass','5_368-92','harp'],
  ethiopia:   ['strings','m-25b-81','lute'],
  mongolia:   ['strings','1-05-6b5','horn'],
  spain:      ['lute','5-421-m1','spiccato'],
  england:    ['horn','3-21-534','harp'],
  america:    ['piano','1-36-58-','horn'],
  france:     ['strings','3-578-65','piano'],
  finland:    ['harp','1-254-m2','strings'],
  sweden:     ['strings','5-865-31','flute'],
  portugal:   ['lute','2m-5-m21','harp'],
  vietnam:    ['flute','8-65-236','strings'],
  indonesia:  ['glass','1_354-28','spiccato']
}

// The study family begins on a short, bright attack. Language and screen
// labels don't enter dispatch. All keys here are stable simulation ids.
export const discoveries:Record<string,Phrase>={
  farming:    ['harp','135-6','flute'],
  pottery:    ['lute','1_351','glass'],
  lore:       ['harp','5-m21','strings'],
  stone:      ['spiccato','013-5','piano'],
  wheel:      ['lute','01231','harp'],
  writing:    ['piano','326-8','harp'],
  sailing:    ['harp','0-258','flute'],
  metal:      ['glass','15_85','spiccato'],
  law:        ['piano','5-278','horn'],
  geometry:   ['harp','13_58','celesta'],
  republic:   ['piano','052-3','strings'],
  navigation: ['flute','3-586','harp'],
  academy:    ['harp','35698','piano'],
  printing:   ['lute','11_35','spiccato'],
  engineering:['spiccato','15138','horn'],
  steam:      ['piano','0-158','timpani'],
  medicine:   ['harp','856-3','flute'],
  electricity:['celesta','12368','piano'],
  parliament: ['horn','1-355','strings'],
  transport:  ['piano','15_68','harp'],
  physics:    ['glass','59-68','strings'],
  computers:  ['celesta','1_585','spiccato'],
  biology:    ['harp','32568','glass'],
  flight:     ['piano','3-589','horn'],
  robotics:   ['spiccato','03_28','celesta'],
  fusion:     ['glass','185-9','piano'],
  ecology:    ['flute','965-8','harp'],
  mars:       ['celesta','15898','choir']
}

export const construction:Record<string,Phrase>={
  granary:    ['lute','01-35','harp'],
  shrine:     ['glass','5--81','choir'],
  library:    ['piano','32-15','flute'],
  walls:      ['spiccato','0-0_1','timpani'],
  market:     ['lute','353_8','piano'],
  university: ['strings','35-68','harp'],
  factory:    ['spiccato','10_10','piano'],
  institute:  ['glass','3_698','strings'],
  orbit:      ['celesta','15-859','horn'],
  reactor:    ['piano','0_135-8','glass'],
  habitat:    ['harp','615-68','flute'],
  colony:     ['strings','8-96-58','choir']
}

export const recruits:Record<Form,Phrase>={
  worker:     ['lute','0_11','harp'],
  settler:    ['harp','02-1','strings'],
  warrior:    ['horn','0-15','drum'],
  explorer:   ['flute','12-5','spiccato'],
  infantry:   ['spiccato','1151','horn'],
  rider:      ['horn','1315','spiccato'],
  elephant:   ['strings','0-51','timpani'],
  wagon:      ['harp','3531','lute'],
  siege:      ['spiccato','005-','timpani'],
  tank:       ['horn','1-01','timpani'],
  motor:      ['piano','0153','spiccato'],
  sail:       ['flute','52-1','harp'],
  steamship:  ['horn','55-1','piano'],
  sub:        ['glass','8_51','strings'],
  carrier:    ['horn','0158','strings'],
  plane:      ['flute','1358','horn'],
  rotor:      ['spiccato','3_58','flute'],
  jet:        ['horn','3589','celesta'],
  orb:        ['celesta','18-9','strings'],
  civil:      ['lute','32-1','flute'],
  beast:      ['horn','5m-1','drum'],
  saucer:     ['glass','59-8','choir'],
  storm:      ['piano','8-25','horn']
}

export const ages:Phrase[]=[
  ['flute','0-12m-1','harp'],
  ['lute','15-4251','horn'],
  ['horn','01-55-b8','choir'],
  ['strings','3-526-78','harp'],
  ['spiccato','01-13-58','timpani'],
  ['piano','35-96-58','strings'],
  ['celesta','15_386-9','piano'],
  ['strings','5-8--968','glass']
]
export const cities:Phrase[]=[
  ['lute','1-0','flute'],
  ['harp','135','lute'],
  ['horn','0-5','strings'],
  ['flute','53-1','harp'],
  ['spiccato','0-31','horn'],
  ['piano','3-25','strings'],
  ['glass','5-38','piano'],
  ['celesta','5_98','harp']
]
export const endings:Record<'earth'|'mars',Phrase>={
  earth:['horn','1--031-5-3--8','strings'],
  mars:['strings','5--3-58--96-8','choir']
}

export type Details={
  civ:string,age:number,tech?:string,completed?:string,recruit?:Form,mars?:boolean,
  first?:boolean,where?:Partial<Record<string,number>>
}

// Derive additions only from the requesting player's previous projection.
// A newly captured city may already have buildings. Silently inherit those.
export function describeUpdate(v:View,before:View|null|undefined,fresh:News[]):Details {
  const d:Details={civ:v.self.civ,age:ageIndex(v.self)}
  if(!before || v.me!==before.me || before.turn>v.turn) return d
  const old=before.self
  const cursor=old.news.at(-1)?.id??0
  const where:Record<string,number>={}
  for(const entry of fresh) {
    if(entry.audience!==v.me || (entry.id??0)<=cursor || !entry.kind) continue
    const key=entry.kind==='build'?'complete':entry.kind
    if(entry.tile!==undefined && v.visible.includes(entry.tile)) where[key]??=entry.tile
    if(key==='recruit' && !d.recruit) {
      const unit=v.units.find(x=>x.owner===v.me && x.id===entry.unit)
      if(unit) d.recruit=roster[unit.kind].form
    }
    if(key==='complete' && entry.key==='complete' && entry.tile!==undefined && !d.completed) {
      const town=v.cities.find(c=>c.tile===entry.tile && c.owner===v.me)
      const prior=town && before.cities.find(c=>c.id===town.id && c.owner===v.me)
      if(town && prior) d.completed=town.buildings.find(b=>!prior.buildings.includes(b))
    }
  }
  d.first=!old.founded && v.self.founded===1
  d.where=where
  if(v.self.techs.length>old.techs.length) d.tech=v.self.techs.at(-1)
  d.completed=v.self.projects.find(id=>!old.projects.includes(id))??d.completed
  d.mars=v.winner===v.me && v.self.projects.includes('colony')
  return d
}

export function phraseNotes(phrase:Phrase,beat:number,level:number,offset=0,includeAnswer=true) {
  const [voice,line,answer]=phrase
  const notes:Note[]=[]
  const lower=voice==='horn'||voice==='spiccato'
  const struck=['piano','spiccato','lute','celesta','glass','harp'].includes(voice)
  for(let i=0;i<line.length;i++) {
    const key=scale[line[i]]
    if(!key) continue
    let j=i+1
    while(line[j]==='-') j++
    const tail=j===line.length
    const length=(tail?.71:struck?.26:.03)+beat*(j-i)
    notes.push({voice,key:key-(lower?12:0),at:offset+i*beat,length,
      level:level*(tail?1.07:i===0?1:.87),pan:-.22+.42*i/line.length})
  }
  if(!includeAnswer) return notes
  const last=notes.at(-1)!
  const bass=answer==='timpani'?38:answer==='drum'?57:answer==='flute'?62:50
  notes.push({voice:answer,key:bass,at:offset,length:last.at-offset+.54,level:level*.68,pan:.24})
  const high=answer==='flute'||answer==='glass'||answer==='celesta'
  const drum=answer==='timpani'||answer==='drum'
  notes.push({voice:answer,key:drum?bass+5:high?69:57,
    at:last.at+.018,length:.74,level:level*.64,pan:-.29})
  return notes.sort((a,b)=>a.at-b.at)
}

export function sceneNotes(cue:string,d:Details):Note[]|undefined {
  const voice=themes[d.civ]
  switch(cue) {
    case 'city': return phraseNotes(cities[d.age],.105,.129)
    case 'join': return voice && phraseNotes(voice,.175,.203)
    case 'found': {
      if(!voice) return
      const welcome=phraseNotes(voice,.197,.224)
      if(!d.first || d.age>0) return welcome
      const answer=phraseNotes(ages[0],.146,.154,1.58)
      return welcome.concat(answer)
    }
    case 'research': return d.tech && discoveries[d.tech]?phraseNotes(discoveries[d.tech],.121,.22):undefined
    case 'recruit': return d.recruit && phraseNotes(recruits[d.recruit],.126,.21)
    case 'complete': return d.completed && construction[d.completed]?
      phraseNotes(construction[d.completed],.147,.218):undefined
    case 'era': {
      const part=phraseNotes(ages[d.age],.184,.26)
      if(d.tech && discoveries[d.tech]) part.push(...phraseNotes(discoveries[d.tech],.098,.13,1.34))
      return part.sort((a,b)=>a.at-b.at)
    }
    case 'victory':
    case 'launch': {
      const mars=d.mars||cue==='launch'
      const ending=phraseNotes(endings[mars?'mars':'earth'],.302,.302,mars?1.86:.04)
      // Let the launch roar subside under a rising harp. The high notes
      // return at touchdown on the strings. An Earth victory opens on brass.
      if(mars) {
        ending.push(...phraseNotes(construction.colony,.23,.162,.52))
        for(const [i,key] of [50,57,62,69,76,81].entries()) {
          ending.push({voice:'harp',at:.71+i*.201,key,pan:i*.108-.36,length:1.6,level:.154})
        }
      }
      if(voice) ending.push(...phraseNotes(voice,.255,.231,mars?5.39:3.58))
      ending.push({voice:'strings',key:38,at:mars?1.39:.02,pan:-.03,length:4.47,level:.24})
      return ending.sort((a,b)=>a.at-b.at)
    }
  }
}

// A recurring answer in the campaign score. Preserve the home phrase's
// rhythm and contour while fitting it to the harmony of the current piece.
// Just four answers per 96 bars leave room for the original soloists.
export function echoTheme(index:number,bar:{length:number,notes:Note[]},d:Details) {
  if(index%24!==11) return
  const phrase=themes[d.civ]
  if(!phrase) return
  const chord=[...new Set(bar.notes.filter(n=>n.voice==='strings' && n.at<bar.length*.08)
    .map(n=>n.key%12))]
  if(chord.length<2) return
  const harmonize=(key:number)=>{
    for(let i=0;i<7;i++) {
      if(chord.includes((key+i)%12)) return key+i
      if(chord.includes((key-i)%12)) return key-i
    }
    return key
  }
  const [signature,line]=phrase
  const voice=index%48<24?signature:cities[d.age][0]
  const melody=phraseNotes([voice,line,'harp'],bar.length/(line.length+2),.12,0,false)
  for(const n of melody) {
    bar.notes.push({...n,key:harmonize(n.key),pan:.41})
  }
  bar.notes.sort((a,b)=>a.at-b.at)
}
