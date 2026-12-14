// SPDX-License-Identifier: AGPL-3.0-only
// Original unit models and motion studies, CC BY-SA 4.0.
import { posture } from './modelpose.ts'
import { Mesh, add, tau, type Point } from './modelmesh.ts'
import { bronze, dark, gold, leather, linen, pennant, person, wood, type Costume } from './people.ts'
import { glass, iron, medallion, navy, panel, sides, silver, wheel } from './modelparts.ts'
import { mount, ox, wagon } from './transport.ts'

const {sin,cos}=Math

export function convoy(m:Mesh,c:Costume,lead:boolean) {
  const id:string=c.kind
  if(id==='chariot') {
    m.group([0,0,.532],0,.786,()=>mount(m,c,false,false,true))
    for(const s of sides) {
      wheel(m,[s*.471,.412,-.695],.413,c.moving ? c.phase : 0,true)
      m.rod([s*.31,.565,-.74],[s*.31,.819,.833],.035,.029,wood,16,8,'timber')
      panel(m,[s*.382,.682,-.602],.111,.53,.74,bronze,62,1.067)
      medallion(m,[s*.441,.771,-.408],.117,c.heraldry)
    }
    panel(m,[0,.418,-.624],.782,.144,.827,leather)
    panel(m,[0,.712,-.302],.798,.542,.134,c.heraldry)
    m.group([0,.462,-.663],0,.737,()=>person(m,c,false,lead))
  } else {
    m.group([0,0,-.644],0,1,()=>wagon(m,c))
    m.group([0,0,.371],0,1,()=>ox(m,c))
    m.group([-.724,0,.757],-.27,.953,()=>person(m,c))
  }
}

function crawler(m:Mesh,c:Costume) {
  const t=c.moving ? c.phase : 0
  for(const s of sides) {
    panel(m,[s*.593,.366,0],.352,.508,1.928,0x303036,42)
    for(let j=0;j<5;j++) wheel(m,[s*.721,.323,-.811+j*.403],.204,t)
    const belt=(u:number):Point=>{
      const a=u*tau
      return [s*.627,.338+.302*Math.tanh(3*sin(a)),1.109*Math.tanh(1.184*cos(a))/.829]
    }
    const count=m.detailed ? 54 : 31
    for(let j=0;j<count;j++) {
      const p=belt((j-t*4/tau)/count)
      m.rod(add(p,[-.174,0,0]),add(p,[.174,0,0]),.043,.043,iron,44,6)
    }
  }
}

export function vehicle(m:Mesh,c:Costume,form:string) {
  const id:string=c.kind,t=c.phase,armor=form==='tank',truck=id==='freight'
  const color=truck ? 0x965132 : id==='mech' ? 0x46687a : id==='walker' ? 0x745a45 : armor ? 0x667044 : 0x748571
  const {sweep,brace,rest}=posture(t,c.gesture)
  const y=(id==='walker' ? .924 : .605)+(c.moving ? .029 : .006)*sin(2*t)-.066*brace-.036*rest
  if(id==='walker') {
    for(const s of sides) for(const end of sides) {
      const a=t+(s*end<0 ? Math.PI : 0)
      const knee:Point=[s*.679,.479+.069*cos(a),end*.795]
      const foot:Point=[s*.616,.091+(c.moving ? .13*Math.max(0,cos(a)) : 0),
        end*.723+(c.moving ? .269*sin(a) : 0)]
      m.rod([s*.431,y,end*.529],knee,.167,.119,color,65)
      m.oval(knee,.14,.133,.137,iron,85)
      m.rod(knee,foot,.081,.099,silver,75)
      panel(m,foot,.309,.163,.359,iron,64)
    }
  } else if(armor) crawler(m,c)
  else for(const s of sides) for(const z of [-.831,-.28,.738])
    wheel(m,[s*.578,.314,z],.314,c.moving ? t : 0)
  panel(m,[0,y-.136,0],1.103,.31,2.185,iron)
  panel(m,[0,y+.137,0],1.43,.329,2.284,color,48,.84)
  for(const s of sides) {
    panel(m,[s*.468,y+.133,1.109],.194,.127,.072,glass)
    m.oval([s*.472,y+.145,1.137],.069,.048,.045,linen,89)
    medallion(m,[s*.683,y+.157,.681],.107,c.heraldry)
    if(m.detailed) for(let j=0;j<8;j++) {
      m.oval([s*.671,y+.139,-.903+j*.174],.026,.028,.029,silver,81)
    }
  }
  if(armor) {
    const pose=(.128-.105*brace)*sin(t)+.573*sweep
    m.group([0,y+.255,-.137],pose,1,()=>{
      panel(m,[0,.237,0],1.034,.482,1.383,color,63,.629)
      panel(m,[0,.444,-.079],.774,.146,.891,navy)
      m.oval([0,.512,-.062],.34,.116,.367,color,65,16)
      panel(m,[0,.282,.672],.517,.167,.172,glass,94)
      for(const s of sides) medallion(m,[s*.466,.219,.138],.152,c.heraldry)
    })
    for(let i=0;i<5;i++) panel(m,[0,y+.304,-.697-.077*i],.79,.019,.051,iron)
  } else {
    panel(m,[0,y+.541,.639],1.219,.629,.782,color,56,.82)
    panel(m,[0,y+.64,.653],1.177,.297,.811,glass,114,.804)
    panel(m,[0,y+.863,.646],1.076,.11,.744,color,61)
    for(const j of [-1,0,1]) m.rod([j*.511,y+.492,1.041],[j*.437,y+.81,.974],.033,.031,iron,57)
    panel(m,[0,y+.534,-.446],1.174,.619,1.342,truck ? 0x8c7855 : iron,18,.998)
    for(const z of [-.937,-.456,.026]) for(const s of sides) {
      m.rod([s*.591,y+.24,z],[s*.59,y+.846,z],.026,.026,leather)
      m.rod([s*.59,y+.846,z],[0,y+.846,z],.026,.026,leather)
    }
  }
  const top:Point=[-.416,y+1.018+.182*sweep-.21*rest,-.824]
  m.rod([-.416,y+.29,-.824],top,.018,.009,iron)
  m.group(top,-1.47,.72,()=>pennant(m,[0,0,0],.627,.261,t,c.heraldry))
}

// Parade engines use broad, symbolic profiles and a raised civic standard.
export function engine(m:Mesh,c:Costume) {
  const id:string=c.kind,t=c.phase,timber=id==='catapult'
  const color=timber ? wood : id==='cannon' ? bronze : id==='howitzer' ? 0x57674d : iron
  const {lookout,rest,brace}=posture(t,c.gesture)
  const y=.579+(c.moving ? .027 : .004)*sin(2*t)-.073*brace
  for(const s of sides) {
    wheel(m,[s*.528,.498,.144],.495,c.moving ? t : 0,timber || id==='cannon')
    wheel(m,[s*.437,.229,-.833],.231,c.moving ? t : 0,timber)
    m.rod([s*.341,y-.256,-1.169],[s*.413,y+.046,.732],.089,.092,color,24)
    medallion(m,[s*.541,y+.069,-.62],.121,c.heraldry)
  }
  panel(m,[0,y,-.101],.923,.28,1.559,color,27)
  if(timber) {
    for(const s of sides) {
      for(const k of sides) m.rod([s*.316,y,-.038+k*.682],[s*.316,y+1.151,-.12],.073,.071,wood,17,8,'timber')
      m.oval([s*.338,y+1.15,-.12],.078,.101,.109,gold,61)
    }
    m.rod([0,y+.201,.689],[0,y+1.713,-.723],.107,.068,wood,14,9,'timber')
    m.oval([0,y+1.668,-.721],.24,.121,.211,leather)
    m.oval([0,y+1.743,-.729],.169,.138,.152,iron,48)
  } else {
    panel(m,[0,y+.179,.111],.749,.417,.741,color)
    m.oval([0,y+.511,.393],.331,.344,.622,color,77)
    const p:Point=[0,y+(id==='howitzer' ? 1.137 : .796),id==='cannon' ? 1.18 : 1.323]
    m.rod([0,y+.438,.174],p,.273,.169,color,72,16)
    m.oval(p,.186,.181,.091,gold,71)
    m.oval(add(p,[0,.023,.047]),.119,.129,.072,dark)
  }
  const pole:Point=[-.379,y+1.419+(lookout ? .183+.067*sin(t) : 0)-.351*rest,-.883]
  m.rod([-.379,y,-.883],pole,.028,.023,wood)
  m.group(pole,-1.528,1,()=>pennant(m,[0,0,0],.643,.272,t,c.heraldry))
}
