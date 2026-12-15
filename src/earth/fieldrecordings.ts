// SPDX-License-Identifier: AGPL-3.0-only
// Original environmental and battle fallback audio, CC BY-SA 4.0. These sounds
// are synthesized once per audio context. No downloads or game RNG required.
import { variation } from './instruments.ts'
import { accents, landmarks, renderFoley } from './foley.ts'
import { motionLengths, renderMotion } from './movementfx.ts'

export const fieldRate=24000
const backgrounds={
  ...landmarks,wind:7.7,surf:5.82,river:6.16,birds:2.33,gulls:2.65,
  leaves:3.9, crickets:3.54, hearth:4.69, workshop:2.91,
  market:5.9,cart:3.24,works:5.29,traffic:4.7,aircraft:8.6
}
const duration={...backgrounds,...accents,...motionLengths,clash:1.04,impact:1.86,alarm:1.47}
export type Recording=keyof typeof duration
export type Atmosphere=keyof typeof backgrounds
const {PI,sin,cos,exp,min,max,abs,sqrt,floor}=Math
const tau=2*PI
const ramp=(t:number)=>min(1,max(0,t))

// Add a sound with a continuous phase even as the instantaneous frequency
// bends. A finite rise and release are applied to each individual syllable.
function phrase(data:Float32Array,start:number,length:number,
  signal:(u:number,t:number)=>number) {
  const offset=floor(start*fieldRate),count=floor(length*fieldRate)
  for(let i=0;i<count && i+offset<data.length;i++) {
    const u=i/count
    data[i+offset]+=signal(u,i/fieldRate)*ramp(i/53)*ramp((count-i-1)/172)
  }
}

function calls(data:Float32Array,gulls:boolean,rand:()=>number) {
  // Alternate a higher trilling song with a softer, lower warbling call.
  const count=gulls ? 2+floor(2*rand()) : 5+floor(3*rand())
  const low=!gulls && rand()<.5
  for(let j=0;j<count;j++) {
    const pitch=gulls ? 741+184*rand() :
      (low?[1530,1340,1610,1400,1890,1460,1370]:[2140,2630,2450,1890,2570,2890,2200])[j]*(.9+.2*rand())
    const start=(gulls ? [.078,.779,1.58][j] : [.036,.223,.384,.878,1.027,1.25,1.43][j])+.081*rand()
    const length=gulls ? .372+rand()*.289 : .069+.126*rand()
    const rise=rand()>.42 ? 1 : -1
    const trill=!gulls && !low && rand()>.61
    let phase=rand()*tau
    phrase(data,start,length,(u,t)=>{
      const vibrato=sin(t*tau*(gulls ? 23 : 39)+u*u*9)
      const bend=gulls ? .37*sin(1.07*PI*u)-.172*u : rise*(.248*sin(PI*u)-.162*u)
      phase+=tau*pitch*(1+bend+(trill ? .112 : .021)*vibrato)/fieldRate
      const upper=gulls ? .74*sin(phase*2)+.38*sin(phase*3)+.19*sin(phase*.49) : .093*sin(phase*2)
      const breath=(rand()-.5)*(gulls ? .39 : .034)
      return (sin(phase)+upper+breath)*sin(PI*u)*(.86+(gulls ? .31 : trill ? .56 : .09)*vibrato)
    })
  }
  // A soft early reflection from the bank, then a smaller, later return.
  for(let i=data.length-1;i>fieldRate*.138;i--)
    data[i]+=.087*data[i-1800]+.043*data[i-3312]
}

function crickets(data:Float32Array,rand:()=>number) {
  // Each chirp is a group of closely spaced wing strokes. A second,
  // quieter caller has a slightly different pitch and pulse spacing.
  for(const caller of [1,.51]) {
    const pitch=3510+rand()*890
    const pulse=.018+rand()*.009
    const spacing=.31+rand()*.32
    for(let start=.018+rand()*.44;start<duration.crickets-.17;start+=spacing+.09*rand()) {
      if(rand()<.18) continue
      const count=3+floor(rand()*3)
      const volume=caller*(.53+rand()*.47)
      for(let j=0;j<count;j++)
        phrase(data,start+j*pulse,pulse*.8,(u,t)=>
          volume*sin(PI*u)*sin(tau*pitch*t*(1+.013*u)))
    }
  }
}

function crackle(data:Float32Array,hearth:boolean,rand:()=>number) {
  let low=0,mid=0
  for(let i=0;i<data.length;i++) {
    const noise=rand()-.5
    low+=.032*(noise-low)
    mid+=.18*(noise-mid)
    const ebb=.65+.22*sin(4.21*i/fieldRate)+.13*sin(9.7*i/fieldRate)
    data[i]=(hearth ? .73*low+.11*mid : .29*(mid-low)+.036*(noise-mid))*ebb
  }
  for(let j=0;j<(hearth?157:121);j++) {
    const start=hearth ? rand()*duration.hearth : floor(5*rand())*.81+rand()**2*.63
    const length=hearth ? .006+rand()*.025 : .051+rand()*.24
    const pitch=340+rand()*1781
    const gain=hearth ? .08+.71*rand()**3 : .061+.17*rand()
    let mid=0
    phrase(data,start,length,(u,t)=>{
      const noise=rand()-.5
      mid+=.314*(noise-mid)
      return gain*(hearth ? ((noise+.47*mid)*2.8+.43*sin(tau*pitch*t))*exp(-7.3*u) :
        (.61*mid+.32*noise)*sin(PI*u)**2)
    })
  }
}

function workshop(data:Float32Array,rand:()=>number) {
  // Occasional hollow knocks, then the brighter sound of metal tools.
  for(const at of [.05,.48,.92,1.91,2.24]) {
    const pitch=at<1 ? 148+rand()*52 : 523+rand()*101
    const weight=.71+.28*rand()
    let mid=0
    phrase(data,at+.049*rand(),.58,(_,t)=>{
      const partial=tau*pitch*t
      const noise=rand()-.5
      mid+=.27*(noise-mid)
      return weight*((sin(partial)+.61*sin(partial*1.73)+.25*sin(partial*3.47))*
        exp(-(at<1?43:16)*t)+2.1*noise*exp(-127*t)+3.6*mid*exp(-28*t))
    })
  }
}

// Filter the same airflow into slow pressure, body, rustle and spray. The
// wave's bright leading edge dissipates before the lower, longer backwash.
function landscape(data:Float32Array,name:'wind'|'surf'|'river',rand:()=>number) {
  let bass=0,mid=0,high=0,dc=0
  for(let i=0;i<data.length;i++) {
    const t=i/fieldRate,u=i/data.length
    const noise=rand()*2-1
    dc+=.009*(noise-dc)
    bass+=.042*(noise-bass)
    mid+=.151*(noise-mid)
    high+=.54*(noise-high)
    const gust=.54+.21*sin(2.1*t)+.18*sin(4.27*t+1.6)+.064*cos(9.4*t)
    if(name==='wind') data[i]=(bass-dc)*(1.3+gust*2.7)+(mid-bass)*gust+.19*(high-mid)*gust**2
    // A steady, brighter current with small ripples. Keep the low swell
    // and rhythmic foam of breaking waves exclusive to marine water.
    else if(name==='river') data[i]=.11*(bass-dc)+.38*(mid-bass)+(.19+.037*sin(t*16.1))*(high-mid)
    else {
      const breakAt=.355+.021*sin(4.2*t)
      const foam=exp(-abs(u-breakAt)*(u<breakAt ? 26 : 6))
      data[i]=(bass-dc)*1.57+(mid-bass)*(.32+.81*foam)+(high-mid)*(.04+.62*foam*gust)
    }
  }
  if(name==='wind') return
  const stream=name==='river'
  for(let i=0;i<(stream ? 251 : 92);i++) {
    // Short, rising resonances of bubbles breaking at different depths.
    const start=rand()*data.length/fieldRate,base=470+1800*rand(),gain=(stream ? .091 : .047)+.137*rand()
    phrase(data,start,.018+rand()*.062,(u,t)=>
      gain*exp(-4*u)*sin(tau*base*t*(1+.18*u)))
  }
}

function crowd(data:Float32Array,rand:()=>number) {
  // Distant conversation has little energy above 3 kHz. Render that band at
  // a third of the rate, mixing short, differently voiced vowel resonances.
  const rate=fieldRate/3, voices=new Float32Array(data.length/3)
  const vowels=[[490,1170],[360,1770],[740,1340],[295,920],[570,1650]]
  for(let i=0;i<16;i++) {
    const base=95+rand()*138
    let phase=rand()
    for(let start=rand()*.41;start<duration.market;) {
      const length=.083+.21*rand()
      const [a,b]=vowels[floor(rand()*vowels.length)]
      const pitch=base*(.81+.27*rand())/rate
      const power=.36+.64*rand()
      const f1=1.77*cos(tau*a/rate),f2=1.53*cos(tau*b/rate)
      const glide=rand()*.275-.13
      const offset=floor(start*rate),count=floor(length*rate)
      const breath=rand()>.72 ? .98 : .26
      let x=0,x0=0,y=0,y0=0
      for(let j=0;j<count && j+offset<voices.length;j++) {
        const u=j/count
        phase+=pitch*(1+glide*u+.18*u*(1-u))
        if(phase>=1) phase--
        const pulse=phase<.26 ? 1 : -.35
        const excitation=pulse*(1-breath)+(rand()-.5)*breath
        const low=excitation+f1*x-.793*x0
        const high=excitation+f2*y-.615*y0
        x0=x;x=low;y0=y;y=high
        voices[j+offset]+=power*u*(1-u)*(.22*x+.4*y)
      }
      start+=length-.016+rand()**3*.25
    }
  }
  let rumble=0
  for(let i=0;i<data.length;i++) {
    const j=floor(i/3),f=i/3-j
    rumble+=.154*(rand()-.5-rumble)
    data[i]=voices[j]*(1-f)+voices[min(j+1,voices.length-1)]*f+2.55*rumble
  }
}

function machinery(data:Float32Array,name:'works'|'traffic'|'aircraft',rand:()=>number) {
  const flying=name==='aircraft',factory=name==='works'
  let phase=0,whine=0,bass=0,mid=0,high=0
  for(let i=0;i<data.length;i++) {
    const u=i/data.length,t=i/fieldRate
    const noise=rand()*2-1
    bass+=.043*(noise-bass)
    mid+=.113*(noise-mid)
    high+=.31*(noise-high)
    // An approaching engine shifts down in pitch as it recedes. The harsh
    // high band decays faster than its low rumble with increasing distance.
    const x=(u-.51)*(flying ? 4.6 : 8.6)
    const near=1/sqrt(1+x*x)
    const doppler=factory ? 1 : 1-(flying ? .21 : .088)*x*near
    phase+=tau*(flying ? 76 : factory ? 48 : 104+5*sin(2.38*t))*doppler/fieldRate
    whine+=tau*(flying ? 657 : 241)*doppler/fieldRate
    const engine=.094*sin(phase)+.067*sin(phase*2.013)+(flying ? .041 : .019)*sin(whine)
    if(factory) {
      const pulse=(.5+.5*cos(tau*1.78*t))**6
      data[i]=engine+.69*bass+(high-mid)*(.061+pulse*.69)
    } else data[i]=near*(engine+.791*bass+.48*(mid-bass))+(flying ? .167 : .36)*near**2*(high-mid)
  }
}

function transients(data:Float32Array,name:'clash'|'impact'|'alarm'|'cart',rand:()=>number) {
  if(name==='alarm') {
    // Inharmonic alarm bell. The small second tap dies before the main ring.
    const bell=.99+.02*rand()
    for(const [at,gain] of [[.013,.61],[.218+rand()*.028,1]]) {
      for(const [frequency,weight,decay] of [[391,.52,3],[779,1,3.8],[909,.52,5],[1587,.24,7],[2332,.21,11]]) {
        phrase(data,at,1.22,(_,t)=>gain*weight*exp(-decay*t)*sin(frequency*bell*tau*t))
      }
    }
    return
  }
  if(name==='cart') {
    for(let i=0;i<8;i++) {
      const pitch=rand()*175+262
      const start=.087+.356*i+(i%2 ? -.094 : 0)
      phrase(data,start,.187,(_,t)=>
        (.46*sin(tau*pitch*t)+.4*sin(tau*pitch*1.727*t)+rand()-.5)*exp(-46*t))
      phrase(data,start+.069,.37,(_,t)=>.039*sin(tau*1854*t)*exp(-14*t))
      let low=0
      phrase(data,start-.021,.29,(_,t)=>{
        low+=.34*(rand()-.5-low)
        return .63*low*exp(-7.3*t)
      })
    }
    return
  }
  let bass=0,mid=0
  const heavy=name==='impact'
  for(let i=0;i<data.length;i++) {
    const t=i/fieldRate
    const noise=rand()*2-1
    bass+=.032*(noise-bass)
    mid+=.229*(noise-mid)
    if(heavy) {
      const boom=sin(tau*53*(t+.012*(1-exp(-49*t))))
      data[i]=.77*boom*exp(-5.4*t)+bass*2.61*exp(-2.87*t)+mid*exp(-13*t)+noise*.31*exp(-74*t)
    } else {
      const approach=exp(-abs(t-.126)*23)
      data[i]=(mid-bass)*approach*.77
      if(t<.126) continue
      const s=t-.126
      const ring=sin(tau*1496*s)+.58*sin(tau*2251*s)+.41*sin(tau*3317*s)
      data[i]+=.37*ring*exp(-8.6*s)+noise*exp(-42*s)+bass*1.67*exp(-16*s)
    }
  }
}

export function fieldRecording(name:Recording,take=0) {
  const data=new Float32Array(floor(fieldRate*duration[name]))
  const rand=variation(327+name.charCodeAt(0)*17+name.length+12971*take)
  switch(name) {
    case 'wind': case 'river': case 'surf': landscape(data,name,rand);break
    case 'birds': case 'gulls': calls(data,name==='gulls',rand);break
    case 'crickets': crickets(data,rand);break
    case 'leaves': case 'hearth': crackle(data,name==='hearth',rand);break
    case 'workshop': workshop(data,rand);break
    case 'market': crowd(data,rand);break
    case 'traffic': case 'aircraft': case 'works': machinery(data,name,rand);break
    case 'clash': case 'impact': case 'alarm': case 'cart': transients(data,name,rand);break
    default:
      if(Object.hasOwn(motionLengths,name))
        renderMotion(data,fieldRate,name as keyof typeof motionLengths,rand)
      else renderFoley(data,fieldRate,name as keyof typeof accents|keyof typeof landmarks,rand)
  }
  // Fade overlapping beds along their outer edges. Trim one-shot attacks
  // and tails much more briefly to avoid clicks without dulling the transient.
  const bed=['wind','surf','river','works','market','traffic','aircraft','leaves','hearth'].includes(name)
  const attack=bed ? .15 : .001
  let sum=0,peak=0
  for(let i=0;i<data.length;i++) {
    const edge=min(i,data.length-1-i)/data.length
    const gain=ramp(edge/(bed || i<data.length*.5 ? attack : .061))
    data[i]*=gain*gain*(3-2*gain)
    peak=max(peak,abs(data[i]))
    sum+=data[i]*data[i]
  }
  const level=min(.92/peak,.146/sqrt(sum/data.length))
  for(let i=0;i<data.length;i++) data[i]*=level
  return data
}
