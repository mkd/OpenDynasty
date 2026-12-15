// SPDX-License-Identifier: AGPL-3.0-only
// Original movement sounds, CC BY-SA 4.0. All movement groups share the
// map's half-second animation, with short decays after the piece comes to rest.
import { hexCenter, terrain, WIDTH } from './geography.ts'
import type { accents } from './foley.ts'
import { roster, type Form } from './roster.ts'
import type { Unit } from './types.ts'

export const motionLengths={
  steps:.71, march:.83, hooves:.8, wheels:.86, engine:1.04, wake:.98, flyby:1.2
}
type Sound=keyof typeof motionLengths
type Accent=keyof typeof accents
export type MovementSound={name:Sound, level:number, speed:number, pan:number, stone?:boolean,
  accent?:Accent, center?:number}

// Keep a recognisable family sound between upgrades. Its second layer
// gives the advancing formation a distinct material and gait of its own.
const travelAccent:Record<Form,Accent>={
  worker:'tools',settler:'baggage',warrior:'leather',explorer:'branches',infantry:'boots',
  rider:'bridle',elephant:'trumpet',wagon:'cargo',siege:'axle',tank:'treads',motor:'gear',
  sail:'canvas',steamship:'paddle',sub:'sonar',carrier:'hull',plane:'propeller',rotor:'rotor',
  jet:'jet',orb:'orbit',civil:'cloth',beast:'growl',saucer:'hover',storm:'foam'
}

export function movementSound(unit:Pick<Unit,'kind'|'tile'>, to:number):MovementSound {
  const {domain,form}=roster[unit.kind]
  const ground=terrain[to]
  // Use the short direction across the date line, just like map animation.
  const dx=hexCenter(to).x-hexCenter(unit.tile).x
  const side=Math.sign(dx>WIDTH/2?dx-WIDTH:dx< -WIDTH/2?dx+WIDTH:dx)
  const cue=(name:Sound,level:number,speed=1,width=.29)=>({
    name,level,speed,pan:side*width,
    accent:name==='wake'&&domain==='land'?travelAccent.sail:travelAccent[form],
    stone:ground==='hills'||ground==='mountains'||ground==='ice'
  })
  if(domain==='air') return cue('flyby',.36,form==='rotor'?.83:1,.68)
  if(domain==='sea'||ground==='ocean'||ground==='coast')
    return cue('wake',.41,form==='sail'||domain==='land'?1:.86,.38)
  switch(form) {
    case 'motor':case 'tank':return cue('engine',.37,form==='tank'?.82:1)
    case 'rider':return cue('hooves',.43)
    case 'wagon':case 'settler':case 'siege':return cue('wheels',.39)
    case 'elephant':case 'beast':return cue('steps',.52,.68)
    case 'warrior':case 'infantry':return cue('march',.49,ground==='hills'?.91:1)
    default:return cue('steps',.38,form==='explorer'?1.1:1)
  }
}

const {sin,PI,min,exp,floor}=Math
const tau=2*PI

// Each strike starts with a low heel or hoof sound. The higher scuff and
// tiny stone impacts trail the initial contact, with independent timing.
function tread(data:Float32Array,rate:number,name:Sound,rand:()=>number) {
  const hoof=name==='hooves'||name==='wheels'
  const march=name==='march'
  const times=hoof?[0,.112,.187,.412,.527,.61]:march?[0,.231,.474]:[0,.208,.47]
  const ranks=march?4:1
  for(const [step,start] of times.entries()) {
    for(let rank=0;rank<ranks;rank++) {
      const offset=floor(rate*(start+rand()*.023+rank*.029+(hoof?0:.029)))
      const accent=hoof?[.53,.81,1][step%3]:[1,.74,.91][step]
      const weight=accent*(.89+rand()*.19)/(1+rank*.26)
      const pitch=(hoof?369:march?99:129)*(.86+.28*rand())
      let low=0,mid=0,high=0,body=0
      for(let i=0;i<rate*.25 && i+offset<data.length;i++) {
        const t=i/rate,noise=2*rand()-1
        low+=.062*(noise-low)
        mid+=.249*(noise-mid)
        high+=.72*(noise-high)
        const phase=tau*pitch*(t+(hoof?.00024:.0038)*(1-exp(-72*t)))
        body+=.051*(low-body)
        const strike=sin(phase)+.57*sin(phase*(hoof?1.83:2.28))
        const scuff=exp(-Math.abs(t-.061)*42)
        const sound=hoof ?
          (.46*strike+.37*sin(phase*3.47)+1.2*mid)*exp(-71*t)+
            .46*sin(phase*.42)*exp(-43*t)+.91*(high-mid)*exp(-131*t)+4.67*body*exp(-24*t) :
          .32*strike*exp(-48*t)+body*exp(-22*t)*5.5+
            (mid-low)*(.74*exp(-47*t)+.41*scuff)+(high-mid)*(.16*exp(-94*t)+.08*scuff)
        data[offset+i]+=weight*sound*min(1,i/(hoof?12:51))
      }
      // A boot shifts gravel. A column also carries clinking fittings.
      for(let k=0;k<24;k++) {
        const at=offset+floor(rate*(.006+.14*rand()))
        const pitch=650+rand()*2760
        const ringing=(march||hoof)&&k===1
        const level=weight*(ringing?.11:.13*rand())
        for(let i=0;i<rate*(ringing?.175:.019) && at+i<data.length;i++) {
          const t=i/rate
          data[at+i]+=level*sin(tau*pitch*t)*exp(-(ringing?32:194)*t)
        }
      }
      if(!hoof) {
        // Cloth and gear shift just before the heel lands.
        const at=offset-floor(.026*rate)
        let fabric=0
        for(let i=0;i<rate*.24 && at+i<data.length;i++) {
          fabric+=.63*(rand()-.5-fabric)
          data[at+i]+=weight*.22*fabric*sin(PI*i/(rate*.24))
        }
      }
    }
  }
  if(name==='wheels') {
    // A slowly pitching axle creak between the hoof beats.
    let phase=0,low=0
    for(let i=0;i<data.length;i++) {
      const t=i/rate
      const strain=.5+.5*sin(tau*t*3.06-.77)
      phase+=tau*(181+121*strain+13*rand())/rate
      low+=.072*(rand()-.5-low)
      data[i]+=(sin(phase)*.076+sin(phase*3.02)*.041+low*1.65)*strain*min(1,9*t)
    }
  }
}

function pass(data:Float32Array,rate:number,name:Sound,rand:()=>number) {
  let phase=0,low=0,mid=0,high=0
  for(let i=0;i<data.length;i++) {
    const t=i/rate,u=i/data.length,noise=2*rand()-1
    low+=.044*(noise-low)
    mid+=.21*(noise-mid)
    high+=.62*(noise-high)
    const shape=sin(PI*u)**.82
    if(name==='wake') {
      // A bow wave in two swells followed by softer spray.
      const bow=exp(-Math.abs(u-.19)*15)+.71*exp(-Math.abs(u-.49)*9)
      data[i]=shape*(low+.31*mid)+bow*(.78*(mid-low)+.49*(high-mid))
    } else {
      const air=name==='flyby'
      const shift=air ? -.22*Math.tanh((u-.41)*6) : .22*sin(u*PI)
      phase+=tau*(air?118:87)*(1+shift)/rate
      const motor=.104*sin(phase)+.076*sin(phase*2.013)+.048*sin(phase*(air?6.7:3.47))
      const rattle=air?.36:.12+.5*(.5+.5*sin(phase*.21))**5
      data[i]=shape*(motor+low*1.31+(mid-low)*rattle+(high-mid)*.117)
    }
  }
  if(name==='wake') {
    for(let i=0;i<94;i++) {
      const at=floor(rate*(.064+.65*rand())),pitch=650+rand()*2270
      for(let j=0;j<rate*.052 && at+j<data.length;j++) {
        const t=j/rate
        data[at+j]+=.077*exp(-85*t)*sin(tau*pitch*t*(1+t*3.4))
      }
    }
  }
}

export function renderMotion(data:Float32Array, rate:number, name:Sound, rand:()=>number) {
  if(name==='wake'||name==='engine'||name==='flyby') pass(data,rate,name,rand)
  else tread(data,rate,name,rand)
  // Early ground returns are easiest to hear under the short attacks.
  const first=floor(.022*rate),second=floor(.07*rate)
  for(let i=data.length-1;i>second;i--) data[i]+=.27*data[i-first]+.13*data[i-second]
}
