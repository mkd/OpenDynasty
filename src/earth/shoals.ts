// SPDX-License-Identifier: AGPL-3.0-only
// Original marine wildlife, CC BY-SA 4.0. All positions are relative to the
// centre of one hex. A shoal carries no simulation state between camera moves.
import { marineScale } from './map-scale.ts'
import { coordinates, terrain, world } from './geography.ts'
import { marineWater } from './habitats.ts'

type Brush=CanvasRenderingContext2D
type Soundings={hasWater:(tile:number,dx:number,dy:number)=>boolean}
const tau=2*Math.PI

// Each lane is [angular lag, swimming radius, length including the tail].
// Stagger the ranks so the small fish can bank together without bunching up.
const schools={
  sardines:{
    lanes:[[0,.172,.165],[.47,.251,.158],[.71,.095,.135],[1.21,.171,.16],
      [1.21,.244,.145],[2.01,.237,.152],[2.42,.163,.148],[2.48,.093,.132],[2.84,.241,.138]],
    period:7.3,beat:12,surge:.1,bursts:2,aspect:.91,drift:.091,flight:.46,
    depth:.087,fin:'#6eabb1',colors:['#102d40','#2a676d','#96d5df','#faffed','#95b5bd']
  },
  tuna:{
    lanes:[[0,.217,.279],[1.46,.096,.23],[2.1,.235,.255]],
    period:6.7,beat:7.1,surge:.38,bursts:1,aspect:.8,drift:.061,flight:.63,
    depth:.135,fin:'#f1c341',colors:['#061e43','#12639a','#70b8ce','#fffbdd','#6d929f']
  },
  butterflyfish:{
    lanes:[[0,.214,.205],[.85,.08,.173],[1.49,.222,.179],[2.7,.157,.171]],
    period:13,beat:7.7,surge:.18,bursts:3,aspect:.96,drift:.14,flight:0,
    depth:.244,fin:'#ffa82d',colors:['#b66c20','#ffd350','#ffe9a1','#fffbd9','#cf792b']
  },
  salmon:{
    lanes:[[0,.19,.243],[1.23,.09,.206],[1.49,.233,.22],[2.72,.143,.198]],
    period:9.3,beat:9.4,surge:.42,bursts:1,aspect:.87,drift:-.076,flight:.76,
    depth:.116,fin:'#435d5d',colors:['#233d3a','#9f4943','#ec745e','#ffe6c1','#a7b3a5']
  },
  perch:{
    lanes:[[0,.219,.213],[.86,.094,.17],[1.24,.23,.186],[2.5,.131,.163],[2.8,.24,.188]],
    period:12,beat:7.8,surge:.16,bursts:2,aspect:.88,drift:.09,flight:0,
    depth:.163,fin:'#cf6940',colors:['#213d35','#899246','#d5ba68','#e6dec1','#a78343']
  }
} as const
export type Shoal=keyof typeof schools

// Visual ranges for the same food resource. Inland waters share a freshwater
// school. The Mediterranean and Black Sea are warm even at higher latitudes.
export function shoalAt(tile:number):Shoal {
  if(!marineWater(tile)) return 'perch'
  const {lat,lon}=coordinates(tile)
  const coast=terrain[tile]==='coast'
  const choice=(Math.imul(tile+1,0x9e3779b1)>>>12)%100
  if(world.seed===undefined && lon>=-5 && lon<=42 && lat>=30 && lat<=46.5) return 'sardines'
  const tropical=Math.abs(lat)<31
  if(coast && tropical && choice>=51) return 'butterflyfish'
  if(coast && lat>=42 && choice>=40) return 'salmon'
  if(Math.abs(lat)<39 && choice>=(coast&&!tropical?53:32)) return 'tuna'
  return 'sardines'
}

const gradients=new WeakMap<Brush,Partial<Record<Shoal,CanvasGradient>>>()
function scales(c:Brush,species:Shoal) {
  let palette=gradients.get(c)
  if(!palette) gradients.set(c,palette={})
  if(palette[species]) return palette[species]
  const {depth,colors}=schools[species]
  const color=c.createLinearGradient(0,-depth,0,depth)
  colors.forEach((value,i)=>color.addColorStop(i/4,value))
  return palette[species]=color
}

// A bend travels down the spine. The caudal lobes shorten in projection
// as they sweep, lagging slightly behind the narrow base of the tail.
function outline(c:Brush,species:Shoal,bend:number,tail:number,shadow:boolean) {
  const {depth:d,fin}=schools[species]
  const end=-.54+.8*(tail-bend)**2
  c.beginPath()
  c.moveTo(-.297,bend-.018)
  if(species==='tuna') {
    // Tall, swept crescent with a narrow root.
    c.quadraticCurveTo(-.395,bend-.099,end,tail-.226)
    c.quadraticCurveTo(-.283,tail,end,tail+.226)
    c.quadraticCurveTo(-.396,bend+.106,-.297,bend+.019)
  } else if(species==='butterflyfish') {
    c.lineTo(end+.026,tail-.127)
    c.quadraticCurveTo(end-.022,tail,end+.026,tail+.127)
    c.lineTo(-.295,bend+.02)
  } else {
    const fork=species==='sardines' ? .119 : .051
    c.quadraticCurveTo(-.412,bend-.104,end,tail-.137)
    c.lineTo(end+fork,tail)
    c.lineTo(end,tail+.137)
    c.quadraticCurveTo(-.412,bend+.104,-.297,bend+.018)
  }
  if(!shadow) {
    c.fillStyle=fin
    c.fill()
    c.beginPath()
    c.fillStyle=scales(c,species)
  }
  c.moveTo(.48,-.008)
  if(species==='butterflyfish') {
    // A projecting snout and almost circular profile.
    c.bezierCurveTo(.358,-.028,.324,-.239,.061,-.249)
    c.bezierCurveTo(-.23,-.27,-.28,bend-.181,-.329,bend-.025)
    c.bezierCurveTo(-.294,bend+.176,-.212,.268,.065,.222)
    c.bezierCurveTo(.314,.196,.347,.032,.48,.015)
  } else {
    c.bezierCurveTo(.34,-d*.91,.126,-d*1.36,-.122,bend*.35-d*.73)
    c.quadraticCurveTo(-.238,bend-.018,-.343,bend-.016)
    c.lineTo(-.343,bend+.016)
    c.bezierCurveTo(-.144,bend+.016,.092,d*1.82,.383,d*.49)
    c.quadraticCurveTo(.448,.034,.48,-.008)
  }
  c.fill()
}

function markings(c:Brush,species:Shoal,bend:number,beat:number) {
  const d=schools[species].depth
  c.fillStyle='#0a3449'
  c.beginPath()
  if(species==='butterflyfish') {
    // Slanted charcoal bands across the eye and the back, edged in ivory.
    c.moveTo(.17,-.229);c.quadraticCurveTo(.292,-.087,.338,.075)
    c.lineTo(.271,.139);c.quadraticCurveTo(.242,-.021,.096,-.244)
    c.moveTo(-.207,-.196);c.quadraticCurveTo(-.042,-.031,.057,.222)
    c.lineTo(-.063,.231);c.quadraticCurveTo(-.107,.046,-.279,bend-.111)
    c.fill()
    c.fillStyle='#fff7ce'
    c.beginPath()
    c.moveTo(-.16,-.218);c.quadraticCurveTo(.027,-.05,.106,.213)
    c.lineTo(.065,.221);c.quadraticCurveTo(-.029,-.042,-.198,-.2)
    c.fill()
  } else {
    if(species==='perch') {
      // Olive bars taper into the bronze flanks beneath a spiny dorsal fin.
      c.fillStyle='#324930d6'
      c.moveTo(.181,-.134)
      for(let i=0;i<5;i++) {
        const x=.14-.047*i
        c.lineTo(x,-.244+.012*i);c.lineTo(x-.006,-.193+.013*i)
      }
      c.lineTo(-.096,-.094)
      for(let i=0;i<5;i++) {
        const x=.221-.096*i,y=-.152+.012*i
        c.moveTo(x,y);c.lineTo(x-.032,.077-.012*i);c.lineTo(x-.055,y+.015)
      }
    } else {
      c.moveTo(.098,-d*.84);c.lineTo(-.045,-d*1.65);c.lineTo(-.066,-d*.66)
    }
    c.fill()
    if(species==='tuna') {
      // Finlets and long second dorsal and anal fins catch the sun.
      c.fillStyle='#ffd755'
      c.beginPath()
      for(const side of [-1,1]) {
        c.moveTo(-.053,d*.76*side)
        c.quadraticCurveTo(-.12,d*1.37*side,-.26,d*1.52*side)
        c.quadraticCurveTo(-.167,d*.96*side,-.136,d*.53*side)
        for(let i=0;i<3;i++) {
          const x=-.177-i*.046,y=bend*.6+(.063-i*.016)*side
          c.moveTo(x,y);c.lineTo(x-.052,y+.027*side);c.lineTo(x-.029,y-.022*side)
        }
      }
      c.moveTo(.292,.006);c.quadraticCurveTo(.08,-.039,-.271,bend)
      c.quadraticCurveTo(.023,.011,.292,.006)
      c.fill()
    } else if(species==='salmon') {
      c.fillStyle='#3f6357'
      c.beginPath()
      c.moveTo(.218,-.105);c.quadraticCurveTo(.33,-.105,.48,-.008)
      c.lineTo(.35,.061);c.quadraticCurveTo(.294,.092,.218,-.105)
      c.fill()
      for(let i=0;i<5;i++) c.fillRect(.162-.063*i,-.091+.029*(i%2),.027,.023)
    }
  }
  // Near pectoral fin and a small reflective iris.
  c.fillStyle=species==='perch'?'#bc592e':'#103a4894'
  c.beginPath()
  c.moveTo(.222,.008);c.quadraticCurveTo(.15,.077,.012,d+.042*Math.sin(beat))
  c.lineTo(.157,.005)
  c.fill()
  const eye=species==='butterflyfish' ? .276 : .35
  c.fillStyle='#fff2ba'
  c.beginPath();c.arc(eye,-.029,.032,0,tau);c.fill()
  c.fillStyle='#041e2a'
  c.beginPath();c.arc(eye+.004,-.026,.022,0,tau);c.fill()
}

function splash(c:Brush,x:number,y:number,age:number,weight:number) {
  if(age<0||age>=1) return
  const r=.025+.105*age
  c.strokeStyle='#e3fffb'
  c.lineWidth=.008
  c.globalAlpha=weight*(1-age)**2
  c.beginPath()
  c.ellipse(x,y,r,r*.49,0,-.42,2.4)
  c.stroke()
  c.beginPath()
  c.ellipse(x,y,r*.79,r*.36,0,3.18,5.72)
  c.stroke()
  if(age>.39) return
  c.fillStyle='#fffae7'
  for(let i=0;i<7;i++) {
    const a=2.4*i, t=age/.39
    const px=x+Math.sin(a)*t*.125
    const py=y+Math.cos(a)*t*.043-(.21+.037*(i%3))*t*(1-t)
    c.fillRect(px,py,.009,.013)
  }
}

// Test a ring around the swimming lanes to keep fish offshore when a steep
// headland projects into a coastal cell. This uses the rendered depth mask.
function avoidShore(c:Brush,tile:number,water:Soundings) {
  let dx=0,dy=0,hits=0
  for(let n=0;n<8;n++) {
    const angle=n*tau/8
    const u=Math.cos(angle),v=Math.sin(angle)
    if(!water.hasWater(tile,.315*u,.315*v)) {
      dx-=u;dy-=v;hits++
    }
  }
  if(hits) {
    c.translate(dx*.034,dy*.034)
    const size=Math.max(.56,1-.092*hits)
    c.scale(size,size)
  }
}

export function drawMapShoal(c:Brush,x:number,y:number,w:number,h:number,tile:number,timeMs:number,water:Soundings) {
  drawShoal(c,x,y,w,h,tile,timeMs,water,shoalAt(tile),marineScale(w,'fish'))
}

export function drawShoal(c:Brush,x:number,y:number,w:number,h:number,tile:number,timeMs:number,water?:Soundings,species:Shoal=shoalAt(tile),bodyScale=1):void {
  const hash=Math.imul(tile+1,0x9e3779b1)>>>0
  const phase=hash/4294967296, direction=hash&8?1:-1
  const school=schools[species]
  const {lanes,flight,bursts,surge,aspect,drift}=school
  // One modest surface break per three circuits, with each shoal keeping
  // its own pace. The period is the time to swim one circuit in seconds.
  const seconds=timeMs*.001, cycle=3*(school.period+(hash%51)*.065)
  const elapsed=(seconds+cycle*phase)%cycle-cycle*.5
  // Tuna accelerate through long turns. Reef fish hover, then dart ahead.
  const turnAt=(t:number)=>{
    const a=t*tau*3/cycle
    return a+surge*Math.sin(bursts*a)
  }
  const trackY=(radius:number,a:number)=>-radius*(aspect*Math.cos(a)+drift*Math.sin(2*a))
  const turn=turnAt(elapsed)
  const u=flight ? elapsed/flight+.5 : 0
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  if(water) avoidShore(c,tile,water)
  const count=Math.min(lanes.length,w<55?3:w<92?5:lanes.length)
  for(let i=count-1;i>=0;i--) {
    const [lag,radius,length]=lanes[i]
    const a=turn-lag+(i ? .031*Math.sin(seconds*1.24+i) : 0)
    const px=direction*radius*Math.sin(a),py=trackY(radius,a)
    const vx=direction*Math.cos(a),vy=aspect*Math.sin(a)-2*drift*Math.cos(2*a)
    const leap=flight>0&&i===0&&timeMs>0
    const airborne=leap&&u>0&&u<1
    const lift=airborne ? flight*.31*u*(1-u) : 0
    const pitch=leap&&u>-.34&&u<1.34?Math.sin((u-.5)*tau/1.68)*.59:0
    const beat=seconds*(school.beat+i*.19)+i*2.7+phase*tau
    const bend=(species==='tuna' ? .021 : .034)*Math.sin(beat)
    const tail=bend+.099*Math.sin(beat-1.42)
    const roll=beat*.23+turn
    const sheen=(.5+.5*Math.cos(roll))**3
    const size=length*bodyScale*(w<55?1.19:1)
    c.save()
    c.translate(px+.022,py+.036)
    c.rotate(Math.atan2(vy,vx))
    c.scale(size,direction*size)
    c.globalAlpha=.235-lift
    c.fillStyle='#021724'
    outline(c,species,bend,tail,true)
    c.restore()
    c.save()
    c.translate(px,py-lift)
    c.rotate(Math.atan2(vy+pitch,vx))
    c.scale(size,direction*size*(.96+.052*Math.sin(roll)+lift*2))
    c.globalAlpha=.78+.082*sheen+lift
    outline(c,species,bend,tail,false)
    if(w>=64) markings(c,species,bend,beat)
    c.fillStyle='#fffde8'
    c.globalAlpha=.12+.34*sheen+lift
    c.beginPath()
    c.ellipse(.075+.086*Math.sin(roll),.01,.157,.012+.019*sheen,-bend,0,tau)
    c.fill()
    c.restore()
  }
  // Anchor the entry and exit ripples to the leader's surface positions.
  if(timeMs>0&&flight>0&&elapsed>=-flight*.5&&elapsed<flight*.5+1) {
    for(const side of [-1,1]) {
      const t=side*flight*.5, a=turnAt(t)
      splash(c,direction*lanes[0][1]*Math.sin(a),trackY(lanes[0][1],a),
        elapsed-t,side<0 ? .29 : .46)
    }
  }
  c.restore()
}
