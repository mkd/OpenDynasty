// SPDX-License-Identifier: AGPL-3.0-only
// Original transit artwork, CC BY-SA 4.0. All routing here is presentation
// only. The input is the player's view, never the server's full city list.
import { neighbors, hexCenter, WIDTH } from './grid.ts'
import { infrastructure } from './infrastructure.ts'
import { ellipse, polygon, type Brush, type Landscape } from './paint.ts'
import type { View } from './types.ts'

type Spot={x:number,y:number}
type Screen=(tile:number)=>Spot
type Surface='rail'|'paved'|'dirt'
type Link={from:number,to:number,surface:Surface,delta:Spot,endsInCity:boolean}
type Services=ReturnType<typeof infrastructure>
type Transit={services:Map<number,Services>,roads:Link[],standalone:Set<number>,exports:Map<number,number>}

function delta(from:number,to:number) {
  const a=hexCenter(from),b=hexCenter(to)
  return {x:(b.x-a.x+1.5*WIDTH)%WIDTH-WIDTH/2,y:b.y-a.y}
}

export function connections(view:View):Transit {
  const roads:Link[]=[],standalone=new Set<number>(),services:Transit['services']=new Map()
  const exports=new Map<number,number>()
  const local=view.cities.filter(city=>city.owner===view.me)
  for(const city of local) services.set(city.id,infrastructure(city,view.self,view.improvements,view.claims))
  for(const route of view.exchanges??[]) {
    if(route.started===undefined||route.away===undefined) continue
    const id=route.from===view.me?route.home:route.away
    if(services.has(id)) exports.set(id,(exports.get(id)??0)+1)
  }

  // Two roads can be neighbors inside a factory's claim without either
  // reaching the city. Only the connected component carries freight.
  const rail=new Set<number>()
  for(const city of local) {
    if(!services.get(city.id)?.production)continue
    rail.add(city.tile)
    const pending=[city.tile]
    while(pending.length) for(const tile of neighbors(pending.pop()!)) {
      if(rail.has(tile)||view.claims?.[tile]!==city.id||view.improvements[tile]!=='road')continue
      rail.add(tile)
      pending.push(tile)
    }
  }
  const towns=new Set(view.cities.map(c=>c.tile))
  const paving=view.self.techs.includes('transport')
  for(const [id,kind] of Object.entries(view.improvements)) {
    if(kind!=='road')continue
    const from=+id,own=view.claims?.[from]
    let connected=false
    for(const to of neighbors(from)) {
      if(view.improvements[to]!=='road'&&!towns.has(to)) continue
      connected=true
      // An edge with two road tiles only needs one set of sleepers.
      if(view.improvements[to]==='road' && to<from)continue
      const freight=rail.has(from)&&rail.has(to)&&own===view.claims?.[to]
      const surface=freight?'rail':own&&paving?'paved':'dirt'
      const d=delta(from,to)
      // Keep the town end clear for the skyline and label.
      if(towns.has(from)) {
        roads.push({from:to,to:from,surface,delta:{x:-d.x,y:-d.y},endsInCity:true})
      } else roads.push({from,to,surface,delta:d,endsInCity:towns.has(to)})
    }
    if(!connected)standalone.add(from)
  }
  return {services,roads,standalone,exports}
}

function stripe(c:Brush,color:string,width:number,x1:number,x2:number,y:number) {
  c.beginPath();c.moveTo(x1,y);c.lineTo(x2,y)
  c.lineWidth=width;c.strokeStyle=color;c.stroke()
}

type Ride={x:number,y:number,length:number,angle:number,scale:number,surface:Surface,offset:number}
export function bridgeSpan(from:number,d:Spot,shore:Pick<Landscape,'hasWater'>,end:number) {
  let first=1,last=0
  for(let i=1;i<40*end;i++) {
    const t=i/40
    if(!shore.hasWater(from,d.x*t,d.y*t))continue
    first=Math.min(first,t)
    last=t
  }
  return last?{start:Math.max(0,first-.07),finish:Math.min(end,last+.07)}:undefined
}

export function drawRoads(c:Brush,network:Transit,screen:Screen,shore:Pick<Landscape,'hasWater'>,
  w:number,h:number,width:number,height:number) {
  const rides:Ride[]=[]
  for(const {from,to,delta:d,surface,endsInCity} of network.roads) {
    const {x,y}=screen(from)
    if(x < -w || x>width+w || y< -h || y>height+h)continue
    const angle=Math.atan2(d.y*h,d.x*w)
    const span=endsInCity?.81:1, scale=w/100
    const full=Math.hypot(d.x*w,d.y*h)/scale
    const length=span*full
    c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(angle)
    c.lineCap='round'
    const rail=surface==='rail',paved=surface==='paved'
    stripe(c,'#342914a8',9,0,length,1)
    stripe(c,rail?'#694937':paved?'#cbc2a8':'#aa7b51',7,0,length,0)
    if(rail) {
      c.lineCap='butt'
      c.setLineDash([1.2,2])
      stripe(c,'#36291f',6.5,0,length,0)
      c.setLineDash([])
      for(const side of [-1,1]) {
        stripe(c,'#24262b',1.45,0,length,side*1.65)
        stripe(c,'#e1e2d4',.71,0,length,side*1.65-.34)
      }
    } else {
      stripe(c,paved?'#434851':'#d7ae7a',5.7,0,length,0)
      c.lineCap='butt'
      c.setLineDash(paved?[3,3]:[1,1.3])
      stripe(c,paved?'#ffe6a3':'#86664091',paved?.7:2,0,length,0)
      c.setLineDash([])
    }
    if(w>=76) {
      const bridge=bridgeSpan(from,d,shore,span)
      if(bridge) {
        const a=bridge.start*full,b=bridge.finish*full
        for(const y of [-4,4]){
          stripe(c,'#232833',2.4,a,b,y)
          stripe(c,'#ecdbb1',1.3,a,b,y-.49)
          for(const x of [a,b]) {
            ellipse(c,x,y,1.7,1.7,'#3b3a36')
            ellipse(c,x,y-.65,1.37,1.21,'#fddeb4')
          }
        }
      }
      if(rail||paved) rides.push({x,y,length,angle,scale,surface,offset:(from*31+to*7)%89})
    }
    c.restore()
  }
  return rides
}

export function traffic(c:Brush,rides:Ride[],time:number) {
  for(const {x,y,length,angle,scale,surface,offset} of rides) {
    const phase=(time/9500+offset/89)%1
    if(phase>.62)continue
    const rail=surface==='rail'
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale)
    c.beginPath();c.rect(0,-6,length,12);c.clip()
    c.translate((length+28)*phase/.62,rail?0:1.55)
    for(let i=0;i<(rail?3:1);i++) {
      const a=i*-9,body=rail?8.3:6
      c.fillStyle='#192127';c.fillRect(a-body,-1,body,rail?4.7:3)
      c.fillStyle=rail?(i?'#dd743e':'#f3edc6'):'#ffe3ae'
      c.fillRect(a-body,-2,body,rail?3.7:2.8)
      c.fillStyle='#1f3a4c';c.fillRect(a-body+.66,-.3,body-1.26,1)
      if(!i){c.fillStyle='#fff9ce';c.fillRect(a,-1,.91,1.4)}
    }
    c.restore()
  }
}

// An arc is a commercial connection, not a navigable path. Only draw it if
// both cities are in the current view. An off-screen endpoint at the seam
// follows its partner on the shortest side of the globe.
export function exchangeLinks(view:View) {
  const links:{from:number,delta:Spot,id:number}[]=[]
  for(const route of view.exchanges??[]) {
    if(route.started===undefined) continue
    const a=view.cities.find(c=>c.id===route.home&&c.owner===route.from)
    const b=view.cities.find(c=>c.id===route.away&&c.owner===route.to)
    if(a&&b)links.push({from:a.tile,delta:delta(a.tile,b.tile),id:route.id})
  }
  return links
}

export function drawExchanges(c:Brush,links:ReturnType<typeof exchangeLinks>,screen:Screen,w:number,h:number,time:number) {
  for(const link of links) {
    const {x,y}=screen(link.from), dx=link.delta.x*w,dy=link.delta.y*h
    const bend=Math.min(w*1.18,Math.hypot(dx,dy)*.26)
    c.save()
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx/2,y+dy/2-bend,x+dx,y+dy)
    c.lineWidth=3.6;c.strokeStyle='#03233696';c.stroke()
    c.setLineDash([3,5]);c.lineWidth=1.6;c.strokeStyle='#adf9f0';c.stroke()
    const t=(time/16000+(link.id%79)/79)%1
    c.translate(x+t*dx,y+t*dy-2*t*(1-t)*bend)
    c.rotate(Math.atan2(dy-2*bend*(1-2*t),dx))
    polygon(c,'#153343',-7,-6,9,0,-7,6,-5,0)
    polygon(c,'#b3fff5',-4,-3.4,6,0,-4,3.4,-2,0)
    c.restore()
  }
}

export function terminus(c:Brush,x:number,y:number,w:number,services:Services,
  exports:number,shore:Pick<Landscape,'hasWater'>,tile:number) {
  if(w<76||(!services.science&&!services.gold&&!exports))return
  c.save();c.translate(x,y);c.scale(w/100,w/100)
  // Prefer the dry side of the town for the runway.
  if(services.science) for(const side of [1,-1]) {
    if([-.18,0,.18].some(d=>shore.hasWater(tile,side*.4+d*.25,d)))continue
    c.save();c.translate(40*side,0);c.rotate(-1.28)
    stripe(c,'#cecbb8',8,-14,14,0);stripe(c,'#3d4952',6.53,-14,14,0)
    c.setLineDash([2,1.75]);stripe(c,'#fffada',.67,-13,13,0);c.setLineDash([])
    polygon(c,'#f5f8ee',-8,0,-5,-1,-4,-1,-6,-6,-5,-6,-1,-1,3,-1,5,0,3,1,-1,1,-5,6,-6,6,-4,1,-6,1)
    c.restore()
    break
  }
  if(services.gold) {
    stripe(c,'#f7d15c',.85,-23,18,18)
    for(let i=-21;i<=18;i+=6)ellipse(c,i,18,.84,.84,'#fffbb0')
  }
  // Depot crates on the owner's tile also mark exchanges with unseen ports.
  for(let i=0;i<exports;i++) {
    const left=21-i*4
    c.fillStyle='#352419';c.fillRect(left,14,4.7,5)
    c.fillStyle='#ffcb6b';c.fillRect(left,14,3.8,4)
    lineBox(c,left)
  }
  c.restore()
}

function lineBox(c:Brush,x:number) {
  c.strokeStyle='#99542e';c.lineWidth=.73;c.strokeRect(x,14,3.8,4)
  c.beginPath();c.moveTo(x,14);c.lineTo(x+3.8,18);c.stroke()
}
