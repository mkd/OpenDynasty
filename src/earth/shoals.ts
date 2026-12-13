// SPDX-License-Identifier: AGPL-3.0-only
// Original marine wildlife, CC BY-SA 4.0. All positions are relative to the
// centre of one hex. A shoal carries no simulation state between camera moves.
type Brush=CanvasRenderingContext2D
type Soundings={hasWater:(tile:number,dx:number,dy:number)=>boolean}
const tau=2*Math.PI
const silver=new WeakMap<Brush,CanvasGradient>()

// Each follower trails the leader on its own lane, leaning into the turns.
const lanes=[
  // Angular delay, orbit radius, body length.
  [0,.193,.193],[.56,.105,.17],[.91,.222,.153],
  [1.59,.131,.13],[1.84,.216,.142],[2.46,.154,.115],
]

function scales(c:Brush) {
  let color=silver.get(c)
  if(!color) {
    color=c.createLinearGradient(0,-.116,0,.116)
    color.addColorStop(0,'#082535')
    color.addColorStop(.24,'#20667c')
    color.addColorStop(.43,'#8bd6d6')
    color.addColorStop(.55,'#fffada')
    color.addColorStop(.84,'#afc6c6')
    color.addColorStop(1,'#366580')
    silver.set(c,color)
  }
  return color
}

// A bend travels down the spine. The tail lobes fan out behind the narrow
// peduncle, losing apparent length as they sweep across the heading.
function outline(c:Brush,bend:number,tail:number) {
  const end=-.54+.8*(tail-bend)**2
  c.beginPath()
  c.moveTo(.48,-.008)
  c.bezierCurveTo(.36,-.152,.059,-.142,-.14,bend*.41-.065)
  c.quadraticCurveTo(-.25,bend-.018,-.324,bend-.016)
  c.quadraticCurveTo(-.412,bend-.104,end,tail-.129)
  c.lineTo(end+.102,tail)
  c.lineTo(end,tail+.129)
  c.quadraticCurveTo(-.412,bend+.104,-.324,bend+.016)
  c.bezierCurveTo(-.16,bend+.016,.098,.212,.383,.059)
  c.quadraticCurveTo(.448,.034,.48,-.008)
  c.fill()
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
    if(!water.hasWater(tile,.295*u,.295*v)) {
      dx-=u;dy-=v;hits++
    }
  }
  if(hits) {
    c.translate(dx*.034,dy*.034)
    const size=Math.max(.56,1-.092*hits)
    c.scale(size,size)
  }
}

export function drawShoal(c:Brush,x:number,y:number,w:number,h:number,tile:number,timeMs:number,water?:Soundings):void {
  const hash=Math.imul(tile+1,0x9e3779b1)>>>0
  const phase=hash/4294967296, direction=hash&8?1:-1
  const seconds=timeMs*.001, cycle=12+(hash%51)*.1
  const elapsed=(seconds+cycle*phase)%cycle-cycle*.5
  const speed=tau*2/cycle, turn=elapsed*speed
  // Once every two circuits the leader takes a short ballistic arc. The
  // entry and exit ripples are anchored to their original water positions.
  const flight=.65, u=elapsed/flight+.5
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  if(water) avoidShore(c,tile,water)
  const count=w<55?3:w<92?5:lanes.length
  for(let i=count-1;i>=0;i--) {
    const [lag,radius,length]=lanes[i]
    const a=turn-lag, sin=Math.sin(a),cos=Math.cos(a)
    const px=direction*radius*sin
    const py=-radius*(.86*cos+.095*Math.sin(2*a))
    const vx=direction*cos, vy=.86*sin-.19*Math.cos(2*a)
    const leap=i===0&&timeMs>0
    const airborne=leap&&u>0&&u<1
    const lift=airborne ? .39*u*(1-u) : 0
    const pitch=leap&&u>-.34&&u<1.34?Math.sin((u-.5)*tau/1.68)*1.17:0
    const beat=seconds*(11.7+i*.51)+i*2.7+phase*tau
    const bend=.046*Math.sin(beat)
    const tail=bend+.119*Math.sin(beat-1.42)
    const sheen=(.5+.5*Math.cos(beat*.46+turn))**4
    const lengthOnMap=length*(w<55?1.19:1)
    c.save()
    c.translate(px+.022,py+.036)
    c.rotate(Math.atan2(vy,vx))
    c.scale(lengthOnMap,direction*lengthOnMap)
    c.globalAlpha=.31-lift
    c.fillStyle='#021724'
    outline(c,bend,tail)
    c.restore()
    c.save()
    c.translate(px,py-lift)
    c.rotate(Math.atan2(vy+pitch,vx))
    c.scale(lengthOnMap,direction*lengthOnMap*(1+lift*3))
    c.globalAlpha=airborne?1:.63+.32*sheen
    c.fillStyle=scales(c)
    outline(c,bend,tail)
    if(w>=64) {
      c.fillStyle='#0a3b4e'
      c.beginPath()
      c.moveTo(.18,.053);c.lineTo(.013,.149);c.lineTo(.078,.06)
      c.moveTo(.016,-.075);c.lineTo(-.117,bend*.33-.154);c.lineTo(-.107,bend*.33-.045)
      c.fill()
      c.beginPath()
      c.arc(.34,-.03,.026,0,tau)
      c.fill()
    }
    c.fillStyle='#fffeec'
    c.globalAlpha=airborne ? .97 : .32+.66*sheen
    c.beginPath()
    c.ellipse(.086,.004,.194,.013+.021*sheen,-bend,0,tau)
    c.fill()
    c.restore()
  }
  if(timeMs>0&&elapsed>=-flight*.5&&elapsed<flight*.5+1) {
    for(const side of [-1,1]) {
      const t=side*flight*.5, a=t*speed
      splash(c,direction*lanes[0][1]*Math.sin(a),-lanes[0][1]*(.86*Math.cos(a)+.095*Math.sin(2*a)),
        elapsed-t,side<0 ? .65 : 1)
    }
  }
  c.restore()
}
