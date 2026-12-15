// SPDX-License-Identifier: AGPL-3.0-only
// "Passages" suite © OpenDynasty contributors, original music CC BY-SA 4.0.
// Six written strains per piece. Each word is one bar: harmony:melody.
// C…B is the octave above middle C, c…b one octave higher, 1…7 one lower.
// A letter begins a note, _ is a breath, - holds. Extend the final figure
// to the bar line. Key signatures change B/E or F/C across octaves.
import { conduct, voicings } from './orchestra.ts'
import type { Voice } from './instruments.ts'

type Ink = {
  title:string
  signature:'F'|'G'|'Bb'|'C'|'D'
  pulses:number
  tempo:number // eighths per minute
  lead:Voice
  reply:Voice
  figures:[string,string] // chord indices, or . to let the strings through
  accents:number[]
  form:string
  lines:[string,string,string,string,string,string]
}

const book = {
  embers:{
    title:'First Fires',signature:'F',pulses:7,tempo:128,lead:'horn',reply:'flute',
    figures:['0.2.1..','0.312.3'],accents:[0,2,4],form:'ABACBDCEDAEF',
    lines:[
      'Dm:6-D-F-E Gm:D-7-6 F:6-C-FGA C:G---_E Dm:F-E-D-6 Bb:7-D-F Cs:G-F-EC Dm:D---_',
      'F:A---GF C:E-C-G Dm:F-D-AD Am:C-6-_ Bb:7-D-FGA Gm:B-A-G A:E-D-6 As:D---_6',
      'Gm:D--GD-E Dm:F--AF-D Gm:G--BG-F C:E--G Bb:F-G-B-A F:A-G-F Am:E-D-C Dm:6---_',
      'Dm:_-F-GA Bb:B--Ad C:c-G-E F:A--C Gm:7-D-G Bb:F-G-A C:G-E-C Dm:D---_',
      'Bb:d-A-B-G F:A-F-A Gm:B-A-GF C:G-E-G Dm:A-F-D Bb:7-6-F Am:E-C-6 Dm:D---_D',
      'Dm:6-D-F Gm:D-7-5 Bb:7--D F:C---_ C:E-D-C Dm:6-D-_ D9:E---_ Dm:D',
    ]
  },
  willow:{
    title:'Willow Bridges',signature:'C',pulses:6,tempo:110,lead:'flute',reply:'piano',
    figures:['0.31.4','12.343'],accents:[0,3],form:'ABCBADCEBAEF',
    lines:[
      'C:E--G-A Am:c--AG F9:A--G-E C:G---_ Am:E-D-C C9:D--EG Em:E-D-7 C:C---_',
      'Am:6-CE-D F:C--_A G6:G--EG C9:D---_ Em:7--DE- Am:6--C-E F:A-G-ED C:C---_',
      'F:A-A-c G:d---G Am:c-d-e C:G---_ F:E-G-A C9:G-D-E G6:D-7-D C:E---_',
      'Em:_-7-DG Am:A-6-C F:A--GE Dm:D---_ Em:7-D-G Am:E-C-6 G6:G--D C:C---_',
      'C9:e--dc G:d--AG Am:c-AG-E F:G---_ C9:d-c-G F:A-G-EC G:D-E-G C:C---_',
      'Am:A-G-EC G6:D--G Em:E-D-7 C:C---_ F9:A--G-E C9:D---_ G6:5-6-D C:C',
    ]
  },
  gate:{
    title:'The Reed Gate',signature:'Bb',pulses:8,tempo:141,lead:'strings',reply:'horn',
    figures:['0...2.1.','0.32.21.'],accents:[0,3,6],form:'ABACDCEBDCEF',
    lines:[
      'Gm:_D-G--AB Eb:G--F-E-D Bb:F--D--7 Gm:5----_ Dm:6--D--F Eb:E-F-G--B F:A-G-F-E Gm:G----_',
      'Eb:G--B--G- F:A-F-A--G Gm:B--d--B Bb:F----_ Eb:E-F-G-E Dm:D--6--D F:C--F--A Gm:G----_',
      'Gm:5-7-D-5 Bb:7-D-F-A Eb:G-E-7-D F:C----_ Dm:D-F-A-c Bb:B-A-F--D Eb:E-D-7-_ Gm:5----_',
      'Dm:A---D--E Eb:G--FE--D Gm:7---D--G Bb:F----_ F:A--c--A- Gm:B--G--D- Eb:G--F--E Gm:D----_',
      'Bb:d-B-F--G F:A-c-F-GA Gm:B-d-G--F Eb:E----_ Bb:F-A-B--d Gm:B-G-D-FG Eb:E-G-B-G F:A----_',
      'Eb:G--F--E Dm:D--A--F Gm:G--D--7 Bb:7----_ Eb:E--D--7 F:6--C--F Gm:D----_ Gm:5',
    ]
  },
  swifts:{
    title:'Court of Swifts',signature:'D',pulses:6,tempo:121,lead:'harp',reply:'flute',
    figures:['1.31.3','123423'],accents:[0,3],form:'ABCBADBEACDF',
    lines:[
      'D:F-AD-E G:G-BD-F A:E-Ac-B D:A--_FE Bm:D-F7-D G:G-FE-D A:C-E6-C D:D---_',
      'G:B--ABd D:A--FAd A:c-B-AE D:F---_ Bm:F-BA-F Em:G-F-E Bm:D-F-D A:C---_',
      'Bm:7-DF-A A:C-EA-c D:d-AF-D G:G---_ Em:E-G-BG Bm:F-DB-A G:G-B-G A:A---_',
      'D:A-d-F A:E-c-A Bm:F-d-B G:G---_ D:D-E-F G:B-G-D A:E-D-C D:D---_',
      'Em:G--BEG A:A--ceA Bm:B--dBd G:B--_ D:d-A-FE A:E-GAEC Bm:D-F7-D A:C---_',
      'G:B-A-G D:F--ED A:E-A-cB D:A---_ G:G-B-D A:C-E-6 D:D--F-A D:d',
    ]
  },
  salt:{
    title:'Salt and Copper',signature:'C',pulses:8,tempo:148,lead:'lute',reply:'strings',
    figures:['0.2.3.2.','0.1.3421'],accents:[0,2,5,7],form:'ABCABDCDABEF',
    lines:[
      'Am:6-C-EDC G:7-D-G-D F:6-C-FA-G Em:E--_7-D Am:C-6-CEG F9:A--G-E-D G:D-E-G-D Am:C----_',
      'Dm:F--A-D-F C:E--G-C-E F:A--c-F-A G:G----_ Am:A-G-E-G F9:A-GFE--C Em:7-D-E-D Am:6----_',
      'F:F-A-GFE- G:D-G-FED- Am:C-E-DCEG Am:A----_ C:c--G-E-G G:B--G-D-G F:A-GFE-DC Em:7----_',
      'Am:A--6-C-E C9:G--C-E-G Dm:A--D-F-A Em:B----_ F:c-A-cA-G G:d-B-dB-A Am:c-BA-E-C Am:6----_',
      'Am:e-d-c-AG F:A-GFE-FA C9:G-E-D-CE Em:7----_ Dm:A-F-D-A- G:G-D-7-D- C:C-EG-c-B Am:A----_',
      'F9:A-G-E-D G:D-E-G-D Am:C-6-C-ED C:C----_ F:6--C--F Em:E-D--7 Am:6----_ Am:_',
    ]
  },
  winter:{
    title:'Winter Sound',signature:'G',pulses:8,tempo:130,lead:'piano',reply:'strings',
    figures:['1...2...','0..31.24'],accents:[0,4],form:'ABACDEABCBDF',
    lines:[
      'G:D---G--F Em:E---7--D C9:C---ED-C G:7----_ G6:5---7-CD C:E---G-E Am:6-C--D-E G:D----_',
      'C9:G-E--D-C Gd:7-D--G-A Em:B---E-G D:A----_ C:G-E--D-C Am:E-C--6-7 D:6-D--FE G:G----_',
      'Em:_--E-G-B Bm:d---B--A C:G---ED-E Em:7----_ Am:C---A-G G6:E---D--7 C:C-E--G-E D:D----_',
      'C:E--G--A G:B--D--G D:F--A--d Em:B----_ C:c--B--G Am:A--E--C D:D---C-6 G:7----_',
      'G:G---B--d D:d--AF--D Em:E---G--B Bm:F----_ C:G---c--B G:A---G-D Am:E--D-C-7 D:6----_',
      'C9:E---G--E G:D---7--D C9:C---DE-- G:7----_ Em:7---ED-- D:6---D G6:5---7 G:5',
    ]
  },
  loom:{
    title:'The Weaver’s Child',signature:'F',pulses:7,tempo:134,lead:'flute',reply:'harp',
    figures:['1.23.2.','0.31234'],accents:[0,3,5],form:'ABCACDEBDCEF',
    lines:[
      'F:CDE-F-A Bb:F-D-7-D C:CD-E-G- F:F---_A Bb:BAG-F-D F:A-G-F-A C:GFE-D-C F:F---_',
      'F:A-c-A-G C:E-G-E-G Dm:F-A-F-E Gm:D---_ Bb:D-F-D-F C:E-G-E-G F9:A-G-F-E C:G---_',
      'Bb:7-6-7DF F:A-G-FC- Gm:D-C-DGB C:G---_ F:F-A-c-d Dm:A-F-D-A Bb:B-A-G-F C:E---_',
      'Gm:G--BG-D Dm:A--FD-6 Bb:7--DF-A F:c---_ Dm:d--cA-F Bb:B--AG-F Gm:G--FD-7 C:C---_',
      'F:A-GF-Ac Bb:B-AG-Bd F:c-BA-cA C:G---_ Dm:A-FD-FA Bb:F-D7-DF Gm:G-FD-GA C:G---_',
      'Bb:B-A-G-F F:A-G-F-C Gm:D-F-G-B C:G---_ F:F-A-c-A C:G-E-D-C F9:6-C-E F:F',
    ]
  },
  rail:{
    title:'From Steel to Steam',signature:'G',pulses:8,tempo:164,lead:'horn',reply:'piano',
    figures:['012.102.','01232124'],accents:[0,2,4,6],form:'ABACBDCDEADF',
    lines:[
      'Em:3-7-E--D G:7---D--G C:E-G-C--7 Bm:6---7--D Em:E-D-E--G Am:A-G-E--C Bm:D-F-7--6 Em:7----_',
      'C:E-G--CG- D:F-A--DA- Em:G-B--EB- Bm:F----_ Am:EGA--E-C G:DGB--D-7 C:CDE--C-6 Bm:7----_',
      'Am:_E-AC-E- Em:_7-EG-7- Bm:_D-FD-B- Em:G----_ C:EG-CE-G- G:DB-GD-B- D:AF-DA-F- Em:E----_',
      'Em:B--AG-E- Bm:F--ED-7- C:C--DE-G- Am:A----_ G:B--dc-B- D:A--FE-D- C:E--GE-C- Bm:7----_',
      'Em:e-d-B-G C:G-A-c-E D:d-A-F-D G:B----_ Am:c-A-E-C Bm:B-F-D-7 C:E-G-AGEC Bm:D----_',
      'Em:3-7-E--D C:C---E--G G:D-7-5--6 Am:6----_ C:C---E-D Bm:7---6-F Em:E----_ Em:3',
    ]
  },
  beacon:{
    title:'Beacon Light',signature:'C',pulses:6,tempo:114,lead:'piano',reply:'flute',
    figures:['1.3.2.','2.34.3'],accents:[0,2,4],form:'ABCDEBCADAEF',
    lines:[
      'C:C-G-E C9:D--CEG Am:A-E-C G:7---_ F9:C-A-G C:E--DC6 Dm:6-D-F G:G---_',
      'Am:C-EA-c G:B-GD-7 F:6-CF-A C:G---_ Dm:A-FD-F Am:E-C6-C G:D-75-7 C:C---_',
      'F9:E--A-G Em:B--G-E C9:D--G-E Am:C---_ G6:D-E-G C:E-G-c Dm:A-c-d G:B---_',
      'Em:G-7-E G:D-5-7 Am:C-6-C Dm:D---_ F:F-6-C Em:E-7-D Dm:D-6-F G:G---_',
      'C:e-G-c G:d-G-B F:c-A-F Am:E---_ Dm:A-F-d C:c-G-E G:B-G-D C:C---_',
      'C9:D-E-G Am:C-E-A F:F-G-A C:G---_ G6:E-D-7 C9:D--C-G C:E---_ C:C',
    ]
  },
  transit:{
    title:'Helios Transfer',signature:'C',pulses:8,tempo:143,lead:'strings',reply:'piano',
    figures:['1.3..4..','2.342.31'],accents:[0,3,5],form:'ABACBCDEBDEF',
    lines:[
      'Dm:D-----A G:G--B--D F9:E--F-A-G C9:D----_ Dm:F--A-d-c Am:E--G-A-C G:7--D-G-E Dm:D----_',
      'C:G--c--E G6:E--B--D Dm:A--d--F C9:G----_ Em:B--G--E F9:A--F--E G:D--G--B Dm:A----_',
      'Dm:_--6-D-E C:G--E--C Em:7--D--G G6:E----_ Dm:D--F--A C9:c--G--D G:D--7--5 Dm:6----_',
      'Am:A-C---E- Em:B-D---G- F9:c-E---A- C:G----_ Dm:A-D---F- C9:G-C---D- Em:E-7---G- G:D----_',
      'G:d----B-G F9:c----A-E C9:G----D-C Dm:F----_ Am:A----c-E G:B----d-G F9:E----F-A Dm:D----_',
      'C9:D--G--D G:7--D--G Am:C--E--A Dm:F----_ C9:E----D-C G:7----6-5 Dm:6----_ Dm:D',
    ]
  },
  gardens:{
    title:'Gardens in Red Dust',signature:'D',pulses:8,tempo:137,lead:'horn',reply:'strings',
    figures:['0..1..2.','0.213.24'],accents:[0,3,6],form:'ABCADCEDABEF',
    lines:[
      'D:6--D---F G:G---D--7 Bm:7--F---B A:A----_ D:F--A---d G:B---G--F Em:E--7---D A:C----_',
      'Bm:D---F-AB G:B--AG--D Em:E---G-Bd A:c----_ G:d-B-G--D D:F-A-d--A G:G--FE--D A:6----_',
      'G:7-DG--B D:A-DF--6 Em:7-EG--E Bm:D----_ G:D--B--A- A:E--A--F- Bm:F--D--7 A:6----_',
      'D:A--6-D-F G:G--5-7-D A:E--6-C-E Bm:F----_ Em:G--7-E-G G:B--G-D-7 D:6--D-F-A A:E----_',
      'G:B---d--G Bm:d---B--F Em:e-d-B-G- A:A----_ D:d--A--F- G:G--B--d- Em:B-A-G--E A:A----_',
      'D:6--D---F G:G---D--7 Bm:7--F---B A:A----_ G:B--A-G-F A:E--D-C-6 D:D---A--F D:d',
    ]
  },
} satisfies Record<string,Ink>

export type Passage = keyof typeof book
export const passageTitles = Object.fromEntries(
  Object.entries(book).map(([id,piece])=>[id,piece.title])
) as Record<Passage,string>
export function metre(id:Passage) { return book[id].pulses }
export const soloPan = -.07

const natural=[0,2,4,5,7,9,11]
function pitch(symbol:string,signature:Ink['signature']) {
  const pos='1234567CDEFGABcdefgab'.indexOf(symbol)
  const degree=pos%7
  const raised=(signature==='D' && degree===0) ||
    ((signature==='D'||signature==='G') && degree===3)
  const lowered=(signature==='Bb' && degree===2) ||
    ((signature==='Bb'||signature==='F') && degree===6)
  return 48+12*Math.floor(pos/7)+natural[degree]+Number(raised)-Number(lowered)
}

type Tone={key:number,at:number,duration:number}
function readMeasure(word:string,piece:Ink) {
  const [chord,line]=word.split(':')
  const keys=voicings[chord as keyof typeof voicings]
  const melody:Tone[]=[]
  const notes=line.padEnd(piece.pulses,'-')
  for(let i=0;i<notes.length;i++) {
    if(notes[i]==='-' || notes[i]==='_') continue
    let end=i+1
    while(notes[end]==='-') end++
    melody.push({key:pitch(notes[i],piece.signature),at:i,duration:end-i})
  }
  return {keys,melody,line}
}

export function readStrain(id:Passage,section:number) {
  const piece=book[id]
  const strain=piece.form[section]
  return piece.lines['ABCDEF'.indexOf(strain)].split(' ').map(word=>readMeasure(word,piece))
}

// Pace the twelve sections independently of the turn clock. A reprise
// changes desk, register and counterpoint. The final strain thins to a solo.
const dynamics=[.83,.96,1,.91,1.04,.98,.79,.91,1.06,1.09,1,.8]
const tempoShift=[-4,0,3,-1,5,2,-6,-2,4,6,0,-6]
const ageFigure:Voice[]=['harp','lute','harp','spiccato','piano','glass']
export function passageBar(id:Passage,index:number,era:number) {
  const piece=book[id]
  const {pulses,form}=piece
  const section=index>>3,bar=index%8
  const reprise=form.indexOf(form[section])<section
  const {keys,melody}=readStrain(id,section)[bar]
  const [bass,tenor,alto,high,color]=keys
  const ending=section===11
  const windsDown=bar===7 || ending && bar>=5
  const quiet=section===0||section===6||ending
  const peak=section===8||section===9
  const tempo=piece.tempo+tempoShift[section]+[0,2,3,6,4,-3][era]
  const beat=60/tempo*(windsDown?1.06:1)
  const {add,finish}=conduct(1777*index+piece.tempo,pulses,beat,dynamics[section])
  const solo=reprise?piece.reply:piece.lead

  add('strings',bass,0,pulses*1.04,.29,.12)
  if(!quiet || bar%2===0) add('strings',tenor,.07,pulses,.16,.41)
  add('strings',alto,.14,pulses,.14,-.38)
  if(era===2 || peak) add('choir',high,.27,pulses,.14,.53)
  else if(!quiet) add('strings',high,.21,pulses,.115,-.59)

  for(const {at,key,duration} of melody) {
    const struck=solo==='harp'||solo==='piano'||solo==='lute'
    const accent=piece.accents.includes(at)
    const length=struck?Math.min(pulses,duration+2.35):duration+.09
    add(solo,key,at,length,accent?.36:duration>1?.32:.257,soloPan)
    if(duration>=3 && !windsDown) {
      if(peak) add('horn',key-12,at+.08,duration,.13,.24)
      if(era>=4) add(era===4?'piano':'celesta',key+12,at+.19,duration,.086,-.36)
    }
  }

  if(ending && bar===7) return finish()
  // Early instruments leave a larger gap after the downbeat. In the late
  // score alternate each struck note with another hand across the stage.
  const busy=(reprise||peak||era===3)&&!quiet&&!windsDown
  const figure=piece.figures[busy?1:0]
  for(let i=0;i<figure.length;i++) {
    if(figure[i]==='.' || windsDown && i>pulses/2) continue
    const n=Number(figure[i])
    const alternate=(bar+i)%2===1
    const voice:Voice=alternate?ageFigure[era]:solo==='piano'?'harp':'piano'
    const key=keys[n]+(n===0?12:0)
    add(voice,key,i+.04,voice==='spiccato'?1.1:3.3,
      voice==='glass'?.069:i===0?.17:.12,alternate?-.51:.49)
  }

  // The answering desk fills breaths in the solo line. Sound this phrase
  // in the tenor register on the return to avoid masking the melody.
  if(!windsDown && (bar%2 || !melody.length)) {
    const answer:Voice=quiet?'strings':reprise?'horn':'flute'
    const tones=reprise?[alto,tenor]:[high,color]
    const first=pulses*.46
    add(answer,tones[0],first,1.58,.116,.3)
    add(answer,tones[1],first+1.5,pulses-first-1.42,.156,.3)
  }
  if(!quiet && !windsDown) {
    if(era<5 && (peak||bar%2===0)) add('timpani',bass,0,3,.18,-.21)
    for(const i of piece.accents.slice(1)) {
      if(era===0 || era===1) add('drum',i%2?54:62,i,1.67,.092,.32)
      else if(era===3 || busy) add('spiccato',i%2?tenor:alto,i,1.04,.113,-.26)
    }
  }
  if(peak && bar===7) add('cymbal',60,pulses/2,pulses,.046,.2)
  return finish()
}
