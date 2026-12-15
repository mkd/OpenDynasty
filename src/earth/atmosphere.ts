// SPDX-License-Identifier: AGPL-3.0-only
// Original atmospheric and civic illumination studies, CC BY-SA 4.0.
// The clock belongs to the viewer. It never advances simulation time.
import { production } from './content.ts'
import { currentBuild } from './rules.ts'
import { ageIndex, publicAge } from './ages.ts'
import { neighbors, riverTiles, terrain } from './geography.ts'
import { ellipse, type Brush, type Landscape } from './paint.ts'
import { random } from './relief.ts'
import { cityWindows, districtScale, padOffset } from './skyline.ts'
import type { View } from './types.ts'

type Spot={x:number,y:number}
type Screen=(tile:number)=>Spot
type Light={night:number,sunset:number}
type Fall=Spot & {drop:number,seed:number}
type Town=Spot & {age:number,seed:number,size:number,building:boolean,pad:number,windows:ReturnType<typeof cityWindows>}
const tau=2*Math.PI
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(v:number)=>{const a=clamp(v);return a*a*(3-2*a)}
export const dayLength=180_000
export function lightCycle(time:number):Light {
  // Start late in the afternoon. Sunset is brief, with a longer midday.
  const sun=Math.cos(tau*(time/dayLength+.2))
  return {night:smooth((.23-sun)/1.08),sunset:Math.pow(clamp(1-Math.abs(sun+.13)),3)}
}

// A downpour caught by a highland river. Five short horizontal cross sections
// must be in the actual water mask, never over roads or fields.
export function cascade(tile:number,shore:Pick<Landscape,'hasWater'>) {
  if(!riverTiles.has(tile))return
  const high=(id:number)=>terrain[id]==='hills'||terrain[id]==='mountains'
  if(!high(tile)&&!neighbors(tile).some(high))return
  for(let j=0;j<10;j++) {
    const dy=(j-5)*.045
    for(let i=0;i<16;i++) {
      const dx=(i-8)*.04
      if(!shore.hasWater(tile,dx,dy))continue
      let spans=0
      while(spans<8){
        const y=dy+spans*.024
        if(!shore.hasWater(tile,dx-.022,y)||!shore.hasWater(tile,dx+.022,y))break
        spans++
      }
      if(spans>=5)return {x:dx,y:dy,drop:(spans-1)*.024,seed:tile}
    }
  }
}

function lamp(c:Brush,x:number,y:number,r:number,warm=true) {
  const falloff=c.createRadialGradient(x,y,0,x,y,r)
  falloff.addColorStop(0,warm?'#ffeb9c':'#d0fff8')
  falloff.addColorStop(.24,warm?'#ffb74da1':'#9aeffdbf')
  falloff.addColorStop(1,warm?'#ff854600':'#65cfff00')
  c.fillStyle=falloff;c.fillRect(x-r,y-r,2*r,2*r)
}

// One wispy cloud projected onto the valley floor. Reuse its soft shadow
// as it drifts. Ground coordinates wrap every twelve tiles (one 60th of Earth).
function shadow() {
  const sky=document.createElement('canvas')
  sky.width=300;sky.height=156
  const c=sky.getContext('2d')!,rand=random(3921)
  for(let i=0;i<45;i++){
    const x=45+rand()*210, y=52+rand()*53+14*Math.sin(x/47)
    const r=15+rand()*27
    const haze=c.createRadialGradient(x,y,0,x,y,r)
    haze.addColorStop(0,'#1c355127');haze.addColorStop(1,'#32445b00')
    c.fillStyle=haze;c.fillRect(x-r,y-r,2*r,2*r)
  }
  return sky
}

function vapour(c:Brush,t:number,x:number,y:number,size:number) {
  for(let i=0;i<7;i++){
    const a=(t/4300+i/7)%1
    const w=size*(1+4*a)
    const u=x+size*a*(22+Math.cos(i)*3),v=y-size*(a*27+Math.sin(7*a))
    ellipse(c,u,v,w,w*.88,'rgba(246,239,222,'+(.31*(1-a))+')')
  }
}

function settle(c:Brush,town:Town,w:number,t:number,night:number,still:boolean) {
  const {age,seed,x,y,size,building}=town
  const n=t+seed*107
  c.save();c.translate(x,y);c.scale(w*size/100,w*size/100)
  if(age===0) {
    const flame=still?1:1+Math.sin(n*.012)*.17
    lamp(c,0,3,flame*(6+4*night))
    vapour(c,still?0:n,0,2,.56)
  } else if(age===4) {
    vapour(c,still?0:n,-6,-43,.89)
    vapour(c,still?610:n+610,15,-34,.66)
  } else if(age===7) {
    ellipse(c,town.pad+6,-31,.99,.99,!still&&n%2400<610?'#fffbef':'#e56a49')
    if(building)vapour(c,still?0:n,town.pad+4,-4,.56)
  }
  if(building&&age>=4&&age<7&&w>112){
    // A tower crane only appears for a visible local construction order.
    c.fillStyle='#594734';c.fillRect(24,-28,2.4,32)
    c.fillStyle='#ffae30';c.fillRect(24,-28,1.3,32)
    c.fillRect(14,-28,24,1.4);c.fillRect(15,-27,4,3)
    const cable=31+(still?0:Math.cos(n*.0008)*5),height=still?10:12+Math.sin(n*.0017)*4
    c.fillStyle='#261e16';c.fillRect(cable,-27,.58,height)
    c.fillStyle='#d3b88a';c.fillRect(cable-1.6,height-27,3.8,2.3)
  }
  if(night>.01) {
    const rnd=random(seed+343),electric=age>=5
    c.globalAlpha=night
    for(let i=0;i<(electric?23:age===0?2:9);i++){
      const u=(rnd()-.5)*(electric?58:32),v=4+rnd()*11-Math.abs(u)*.21
      lamp(c,u,v,electric?4.7:5.8,i%5!==0||!electric)
    }
    if(electric) {
      for(const win of town.windows) {
        c.fillStyle=win.color
        c.fillRect(win.x-.67,win.y,1.34,.83)
      }
      if(age===7)lamp(c,0,3,16,false)
    }
  }
  c.restore()
}

export class Weather {
  private cloud?:HTMLCanvasElement
  private towns:Town[]=[]
  private falls:Fall[]=[]
  locate(view:View,screen:Screen,width:number,height:number,w:number,h:number,shore:Pick<Landscape,'hasWater'>,
    inSight:ReadonlySet<number>=new Set(view.visible),night=true) {
    this.towns=[];this.falls=[]
    if(w<76)return
    const localAge=ageIndex(view.self)
    const visible=(p:Spot)=>p.x>-w&&p.x<width+w&&p.y>-h&&p.y<height+h
    for(const city of view.cities) {
      const p=screen(city.tile)
      if(!visible(p)) continue
      const mine=city.owner===view.me
      if(!mine&&!inSight.has(city.tile))continue
      const age=mine?localAge:publicAge(view.players[city.owner].era)
      const order=mine&&city.production>0?production[currentBuild(city,view.self)]:undefined
      const building=order?.category==='city'||order?.category==='project'
      this.towns.push({...p,age,seed:city.id,size:districtScale(city.population),building,
        windows:night?cityWindows(city,age,shore):[],pad:age===7?padOffset(city,shore):0})
    }
    if(w<110)return
    const busy=new Set([...view.units,...view.cities].map(item=>item.tile))
    for(const tile of inSight) {
      if(!riverTiles.has(tile)||view.improvements[tile]||busy.has(tile))continue
      const p=screen(tile)
      if(!visible(p))continue
      const fall=cascade(tile,shore)
      if(fall)this.falls.push({x:p.x+fall.x*w,y:p.y+fall.y*h,drop:fall.drop*h,seed:tile})
    }
  }
  paint(c:Brush,t:number,left:number,top:number,w:number,h:number,width:number,height:number,
    light:Light,still:boolean,detail:boolean) {
    c.save()
    if(detail&&light.night<1) {
      this.cloud??=shadow()
      const origin=left-(still?0:t*.000069)
      const row=Math.floor(top/6)
      const col=Math.floor(origin/12)
      c.globalAlpha=.46*(1-light.night)
      for(let j=row-1;j<=(top+height/h)/6+1;j++) for(let i=col-1;i<=(origin+width/w)/12+1;i++) {
        const x=(i*12+Math.sin(j*78)*3-origin)*w,y=(j*6+Math.cos(j*16)*2-top)*h
        c.drawImage(this.cloud,x-2*w,y-h,4*w,2*h)
      }
      c.globalAlpha=1
    }
    for(const {x,y,drop,seed} of this.falls) {
      c.fillStyle='#589ca5';c.fillRect(x-w*.021,y,w*.042,drop)
      for(let j=0;j<7;j++){
        const phase=(j/7+seed*.61+(still?0:t/1150))%1
        const u=x+w*(j-3)*.006
        c.fillStyle=j%3?'#aeede3bb':'#f9ffffce'
        c.fillRect(u,y+phase*phase*drop,w*.006,Math.min(drop*(1-phase*phase),4+phase*5))
        ellipse(c,u,y+drop+.72*Math.sin(j),1.6+phase,1.2,'#dfffee82')
      }
    }
    if(light.sunset>0){
      const wash=c.createLinearGradient(0,0,width,height*.47)
      wash.addColorStop(0,'#ffc1776c');wash.addColorStop(.52,'#d2825031');wash.addColorStop(1,'#632f4c38')
      c.globalAlpha=light.sunset;c.fillStyle=wash;c.fillRect(0,0,width,height)
    }
    if(light.night>0) {
      c.globalAlpha=light.night;c.fillStyle='#061a41a6';c.fillRect(0,0,width,height)
    }
    c.globalAlpha=1
    for(const town of this.towns)settle(c,town,w,t,light.night,still)
    c.restore()
  }
}
