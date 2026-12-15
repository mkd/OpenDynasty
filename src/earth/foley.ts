// SPDX-License-Identifier: AGPL-3.0-only
// Original OpenDynasty environmental and travel sound designs, CC BY-SA 4.0.
// The original beds can be long. These short details arrive only occasionally
// while viewing the relevant hex. Their durations cap the sample cache.
export const landmarks={
  iceCrack:2.4,sand:2.9,woodpecker:1.55,treeFrog:2.3,wolf:3.47,rockfall:1.74,
  cowbells:2.35,drops:1.38,grasshopper:1.53,whale:3.42,pebbles:2.4,
  hens:1.91,picks:2.09,bridge:1.26,temple:3.3,rail:3.73,lab:1.29,
  relay:1.68,port:2.88,press:1.92
}
export const accents={
  tools:.72,baggage:.9,leather:.81,branches:.78,boots:.81,bridle:.67,
  trumpet:1.2,cargo:.92,axle:1.1,treads:1.03,gear:.94,canvas:1.07,paddle:1.08,
  sonar:1.12,hull:1.24,propeller:1.19,rotor:1.13,jet:1.07,orbit:1.17,
  cloth:.77,growl:.91,hover:1.2,foam:1.21,ignition:3.4
}
type Detail=keyof typeof landmarks | keyof typeof accents
const {floor,sin,PI,min,exp,abs,tanh}=Math
const TAU=2*PI

// Each gesture has a source, an envelope and an articulation. Noise,
// resonance and pitch change are integrated in the time domain so bends
// and amplitude modulation never reset phase at a segment boundary.
export function renderFoley(data:Float32Array,rate:number,name:Detail,rand:()=>number) {
  function stroke(start:number,len:number,level:number,
    signal:(u:number,t:number)=>number,decay=0) {
    const offset=floor(start*rate),span=floor(len*rate)
    for(let i=0;i<span && i+offset<data.length;i++) {
      const u=i/span
      const gain=decay ? exp(-decay*u)*min(1,i/29,(span-i)/139) : sin(PI*u)**1.37
      data[i+offset]+=level*gain*signal(u,i/rate)
    }
  }
  function hiss(at:number,len:number,gain:number,colour:number,decay=0) {
    let high=0,low=0
    stroke(at,len,gain,()=>{
      const n=2*rand()-1
      high+=colour*(n-high)
      low+=(colour*.22)*(n-low)
      return high-low
    },decay)
  }
  function bell(at:number,len:number,f:number,gain:number,ratio=2.74) {
    stroke(at,len,gain,(u,t)=>{
      const p=TAU*f*t
      return sin(p)+exp(-2*u)*(.58*sin(p*ratio)+.33*sin(p*4.32))
    },4.9)
  }
  function bend(at:number,len:number,f1:number,f2:number,gain:number,
    flutter=0,air=0,vibrato=0) {
    let phase=rand()*TAU
    stroke(at,len,gain,(u,t)=>{
      phase+=TAU/rate*(f1+(f2-f1)*u+vibrato*sin(TAU*5*t))
      const pulse=flutter?.69+.31*sin(TAU*flutter*t):1
      return (sin(phase)+sin(phase*2.013)*.28+air*(rand()-.5))*pulse
    })
  }
  function knock(at:number,f:number,gain:number=1) {
    bell(at,.098,f,gain*.32,1.66)
    hiss(at,.081,gain,.71,7)
    hiss(at,.16,gain*1.14,.135,5)
  }
  function scatter(start:number,span:number,n:number,base:number) {
    for(let i=0;i<n;i++) {
      const at=start+span*rand()
      const f=base*(.58+rand()*1.14)
      bell(at,.021+rand()*.041,f,.07+rand()*.19)
    }
  }

  switch(name) {
    case 'iceCrack':
      knock(.04,122)
      for(const at of [.044,.18,.43,.48]) {
        bend(at,.68,1950+rand()*940,127,.069,14)
        hiss(at,.8,.44,.73,10)
      }
      bend(.34,2,57,51,.031,3,.18)
      break
    case 'sand':
      hiss(0,2.7,.74,.72)
      hiss(.6,2.15,1.5,.034)
      bend(.47,2.35,97,103,.076,.7,.07,2.1)
      scatter(.94,1.48,92,2450)
      break
    case 'woodpecker':
      for(let i=0;i<18;i++) knock(.021+.049*i+.00146*i*i,395+rand()*64,1-.031*i)
      break
    case 'treeFrog':
      for(const at of [.09,.35,.68,1.49,1.74]) {
        const f=at>1?456:307
        bend(at,.217,f,f*1.44,.36,52,.21,61)
        bend(at+.037,.152,f*3.1,f*3.87,.29,52,0,29)
      }
      break
    case 'wolf':
      bend(.08,1.12,242,494,.4,4,.09,7)
      bend(.72,2.67,473,295,.44,2,.06,4)
      bend(1.19,1.87,585,450,.14,4,.13,9)
      break
    case 'rockfall':
      for(let i=0;i<18;i++) {
        const at=.04+rand()**1.3*1.35
        knock(at,121+rand()*126)
        hiss(at,.29,1.7,.041,6)
      }
      scatter(.05,1.52,125,910)
      break
    case 'cowbells':
      for(const [at,f] of [[.06,517],[.18,658],[.68,518],[1.23,621],[1.42,503]])
        bell(at,.87,f,.38,1.55)
      break
    case 'drops':
      for(const at of [.029,.25,.47,.577,.912,1.086]) {
        const f=310+rand()*640
        bend(at,.056,f,f*2.22,.58)
        bell(at+.02,.216,f*1.64,.27)
        hiss(at,.11,.44,.59)
      }
      break
    case 'grasshopper':
      for(let i=0;i<9;i++) {
        bend(.06+i*.14,.087,3340,3640,.13,83,.19)
        hiss(.08+i*.14,.083,.46,.88)
      }
      break
    case 'whale':
      bend(.02,1.87,132,81,.48,1.3,.018,1.4)
      bend(1.41,1.81,91,224,.31,3,.032,5)
      bend(1.48,1.61,181,513,.17,1.5,.021,7)
      break
    case 'pebbles':
      hiss(.02,.81,1.4,.21)
      hiss(.31,1.92,.56,.69)
      scatter(.08,.74,80,540)
      scatter(.77,1.48,127,1460)
      break
    case 'hens':
      for(const at of [.06,.31,.52,.73,1.29,1.51]) {
        bend(at,.149,595,327,.43,16,.22,29)
        bend(at+.02,.089,1127,734,.18,21,.18)
      }
      scatter(.23,1.6,64,1140)
      break
    case 'picks':
      for(const at of [.31,1.09,1.74]) {
        hiss(at-.19,.18,.45,.32)
        knock(at,337)
        bell(at,.39,1479,.17)
        scatter(at,.29,28,1921)
      }
      break
    case 'bridge':
      for(let i=0;i<5;i++) {
        const at=.04+.181*i
        knock(at,180+rand()*16,.45)
        bell(at,.44,83,.3,1.7)
      }
      hiss(.15,1.02,.37,.31)
      break
    case 'temple':
      for(const [f,g] of [[149,1],[303,.69],[346,.54],[423,.37],[933,.18],[1730,.11]]) {
        bell(.11,3.12,f,g,1.41)
        bell(.146,2.94,f+1.6,g*.67,1.41)
      }
      break
    case 'rail':
      hiss(.13,3.5,2.61,.034)
      bend(.12,3,471,385,.108,8,.08)
      for(let i=0;i<8;i++) {
        const at=.35+i*.36
        knock(at,143,.41)
        knock(at+.11,164,.48)
      }
      break
    case 'lab':
      bend(.07,.11,502,792,.42)
      bend(.25,.13,509,805,.4)
      bell(.63,.61,1024,.15,1.5)
      hiss(.44,.67,.91,.15)
      break
    case 'relay':
      for(const at of [.05,.19,.61,.79,1.18]) {
        bend(at,.09,1208,1152,.38)
        hiss(at,.15,.78,.9)
      }
      break
    case 'port':
      for(const f of [99,147]) {
        bend(.09,1.1,f,f*.965,.4,0,.03,1)
        bend(1.56,1.27,f,f*.975,.21,0,.04,1.4)
      }
      hiss(.01,2.81,.72,.11)
      break
    case 'press':
      for(const at of [.25,1.04]) {
        hiss(at-.17,.25,.43,.44)
        knock(at,117,1.3)
        knock(at+.06,306,.79)
        hiss(at+.22,.47,.68,.78)
        bell(at+.57,.16,351,.12)
      }
      break
    case 'tools':
      for(const at of [.06,.32,.49]) {
        knock(at,443,.37)
        bell(at+.016,.21,802,.17)
        bell(at+.059,.17,1182,.16)
      }
      break
    case 'baggage':
      hiss(.02,.3,.76,.53)
      for(const at of [.07,.134,.41,.58]) knock(at,142,.49)
      bend(.41,.44,119,78,.17,15,.34)
      break
    case 'leather':
      for(const at of [.02,.34,.52]) {
        bend(at,.176,246,445,.09,62,.17,47)
        hiss(at,.23,.69,.45)
      }
      break
    case 'branches':
      scatter(.02,.72,138,1970)
      hiss(.03,.46,.62,.74)
      for(const at of [.041,.58,.619]) knock(at,457,.68)
      break
    case 'boots':
      for(const at of [.067,.29,.48,.565]) {
        hiss(at,.22,.93,.12,4)
        bell(at,.19,523,.09,1.29)
        hiss(at+.047,.11,.32,.8)
      }
      break
    case 'bridle':
      for(const at of [.027,.158,.39,.45]) {
        bell(at,.22,1570,.21,1.31)
        bell(at+.027,.2,2113,.24,1.48)
      }
      break
    case 'trumpet':
      bend(.13,.5,269,527,.37,11,.4,23)
      bend(.45,.71,506,185,.44,16,.26,32)
      hiss(.18,.92,.35,.53)
      break
    case 'cargo':
      for(const at of [.05,.381,.496,.71]) {
        knock(at,111,.91)
        scatter(at,.2,15,1330)
      }
      break
    case 'axle':
      bend(.06,.68,181,296,.14,5,.36,74)
      bend(.38,.7,247,139,.11,16,.25,47)
      knock(.69,132)
      break
    case 'treads':
      for(let i=0;i<14;i++) {
        const at=.017+i*.059
        knock(at,182+rand()*125,.41)
        bell(at,.173,978,.097,1.47)
      }
      break
    case 'gear':
      bend(.03,.47,89,145,.57,23,.32)
      knock(.41,196,.79)
      bend(.42,.49,97,136,.46,27,.21)
      break
    case 'canvas':
      hiss(.04,.39,1.82,.129)
      hiss(.15,.83,1.12,.39)
      knock(.22,131,1.13)
      bend(.75,.27,404,297,.076,26,.38,47)
      break
    case 'paddle':
      for(const at of [.05,.32,.61]) {
        hiss(at,.32,1.47,.051)
        hiss(at+.03,.17,.56,.47)
        bend(at,.29,82,88,.19,0,.07)
      }
      break
    case 'sonar':
      bell(.036,.83,697,.29,1.5)
      bell(.31,.77,697,.069,1.5)
      hiss(.01,1,.65,.054)
      break
    case 'hull':
      bend(.01,1.21,51,59,.51,12,.44)
      for(const at of [.19,.61]) bell(at,.57,146,.34,1.75)
      break
    case 'propeller':
      bend(.01,1.16,101,83,.31,18,.16)
      bend(.08,1.03,306,265,.18,18,.31)
      break
    case 'rotor':
      for(let i=0;i<11;i++) {
        const at=.03+i*.091
        hiss(at,.08,1.47,.13)
        bend(at,.086,94,63,.41)
      }
      break
    case 'jet':
      bend(.01,1.02,1161,460,.093,38,.51)
      hiss(.11,.88,.68,.87)
      hiss(.31,.66,1.83,.12)
      break
    case 'orbit':
      bend(.01,.87,213,1471,.18,12,.17)
      bend(.15,.97,325,1937,.096,37,.12)
      hiss(.06,.8,.91,.24)
      break
    case 'cloth':
      for(const at of [.01,.264,.51]) {
        hiss(at,.236,.74,.45)
        hiss(at+.046,.13,.33,.79)
      }
      break
    case 'growl':
      bend(.038,.84,114,64,.61,29,.92,25)
      bend(.062,.71,332,184,.22,26,.74,67)
      break
    case 'hover':
      bend(.01,1.18,285,204,.37,5,.037,47)
      bend(.23,.77,574,432,.15,7,.065,73)
      break
    case 'foam':
      hiss(.12,.96,1.56,.36)
      for(let i=0;i<47;i++) bend(.12+rand()*.76,.043,437+rand()*861,1771,.13)
      break
    case 'ignition':
      knock(.07,157)
      hiss(.09,2.31,.88,.51)
      hiss(.05,3.24,5.1,.051)
      bend(.12,3.16,45,68,.4,18,.86,9)
      for(let i=0;i<data.length;i++) data[i]=tanh(2.2*data[i])
      break
  }
}
