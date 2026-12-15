// SPDX-License-Identifier: AGPL-3.0-only
// Original editable miniature studies, CC BY-SA 4.0. All silhouettes use local 100-unit cells.
import { type Brush, type Landscape, mapDetail, polygon, ellipse } from './paint.ts'
import { random } from './relief.ts'
import { cityCore, cityLandmark } from './skyline.ts'
import { publicAge } from './ages.ts'
import { cityShape, districtPlots, settlement } from './settlement.ts'
import { cityArtReady, cityHouse, stamp } from './atlas.ts'
import { drawWard, wards } from './wards.ts'
import { term, tr } from './i18n.ts'
import { prefs } from './preferences.ts'
import { quarry, silo, solarArray } from './rural.ts'
import { currentBuild } from './rules.ts'
import { production, type Style } from './content.ts'
import { capacity, forecast, growthTime } from './forecast.ts'
import type { City, Improvement, View } from './types.ts'

function rect(c:Brush,color:string,x:number,y:number,w:number,h:number) {
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}

export function improvement(c:Brush,x:number,y:number,w:number,tile:number,improvements:Record<number,Improvement>,age=0) {
  c.save(); c.translate(x,y); c.scale(w/100,w/100)
  switch(improvements[tile]) {
    case 'farm': {
      // Strips of stubble and ripening cereal follow the same contour.
      const rand=random(tile*151)
      c.rotate((rand()-.5)*.69)
      c.transform(.9,.15,-.22,.72,0,0)
      c.save()
      c.beginPath()
      c.moveTo(-36,-20);c.quadraticCurveTo(-19,-32,37,-25)
      c.lineTo(32,23);c.quadraticCurveTo(-16,31,-39,18);c.closePath()
      c.fillStyle='#59452d';c.fill();c.clip()
      c.lineCap='round'
      const split=5+Math.floor(rand()*10)
      const rows=w<76?0:w<145?8:17
      for(let i=0;i<18;i++) {
        const a=i*4.4-37
        c.beginPath()
        c.moveTo(a,-30);c.bezierCurveTo(a-4,-6,a+2,2,a-2,30)
        c.lineWidth=3.65;c.strokeStyle=i<split?'#ac7f37':'#768137';c.stroke()
        c.lineWidth=1.8;c.strokeStyle=i<split?'#dab752':'#a0af53';c.stroke()
        for(let j=0;j<rows;j++) {
          const y=rand()*50-25
          ellipse(c,a-1.6+rand()*2,y,.4+rand()*.6,.7,
            rand()<.28?'#5741299c':i<split?'#fff1a7aa':'#d7e991b0')
        }
      }
      c.restore()
      stamp(c,'nature','cypress',-33,20,15,27)
      if(age>=6)solarArray(c,2+tile%2)
      else if(age>=4)silo(c)
      else stamp(c,'nature','oak',18,-17,18,19)
      break
    }
    case 'mine': {
      if(age>=4){ quarry(c,tile,age,w>=100);break }
      if(!stamp(c,'nature','rocks',0,22,65,58))
        polygon(c,'#51453a',-37,19,-22,-9,-18,-7,-5,-25,19,-12,30,18)
      const pit=c.createLinearGradient(-7,0,4,19)
      pit.addColorStop(0,'#100d0b'); pit.addColorStop(.6,'#221b11'); pit.addColorStop(1,'#856344')
      c.fillStyle=pit;c.beginPath();c.roundRect(-8,0,16,17,[6,6,0,0]);c.fill()
      for(const post of [-10,8]) {
        rect(c,'#4e2f1e',post,-2,3,20)
        rect(c,'#d7a866',post,-2,1.15,20)
      }
      rect(c,'#7a4b2b',-13,-3,27,3);rect(c,'#f1cb85',-13,-3,27,1)
      const rand=random(tile)
      for(let i=0;i<45;i++) {
        const x=(rand()-.5)*50,y=20+rand()*6-Math.abs(x)*.25
        ellipse(c,x,y,1+rand()*2,1.3,rand()>.42?'#674e3d':'#b59d7c')
        ellipse(c,x-.65,y-.8,1,.6,'#d8c6a9')
      }
      break
    }
    case 'road': {
      c.beginPath()
      // Connected segments are drawn once by drawRoads.
      c.moveTo(-26,12); c.lineTo(26,-12)
      c.lineCap='round'
      c.lineWidth=7; c.strokeStyle='#36230c9c'; c.stroke()
      c.lineWidth=5; c.strokeStyle=age>=5?'#464d59':'#b1905f'; c.stroke()
      c.setLineDash([2,2.4]); c.lineWidth=1; c.strokeStyle='#f8e4abbb'; c.stroke()
      break
    }
  }
  c.restore()
}

// The pole belongs to the city. Both cloth and number follow the latest
// owner while the masonry and founder’s original tower remain unchanged.
export type CityFlag={x:number,y:number,w:number,owner:number,color:string,base:number}
export function cityStandard(c:Brush,flag:CityFlag) {
  const {w,owner,color,base}=flag
  const size=Math.max(14,Math.min(w*.114,21))
  const left=-w*.15, y=base*w/100
  c.save()
  c.translate(flag.x+left,flag.y+y)
  c.lineCap=c.lineJoin='round'
  c.beginPath(); c.moveTo(0,0); c.lineTo(0,-size*1.52)
  c.strokeStyle='#302016'; c.lineWidth=3.6; c.stroke()
  c.strokeStyle='#ffdea2'; c.lineWidth=1.5; c.stroke()
  c.scale(size/18,size/18)
  c.beginPath(); c.moveTo(-1,-25); c.lineTo(-22,-25); c.lineTo(-18,-16)
  c.lineTo(-22,-7); c.lineTo(-1,-7); c.closePath()
  c.fillStyle='#061d27'; c.fill()
  c.strokeStyle='#14201d'; c.lineWidth=4; c.stroke()
  c.strokeStyle=color; c.lineWidth=2; c.stroke()
  c.font='bold 11px system-ui'; c.fillStyle='#fffced'
  c.textBaseline='middle'; c.textAlign='center'
  c.fillText(String(owner+1),-10,-16,14)
  c.restore()
}

export function cityArt(c:Brush,x:number,y:number,w:number,city:City,style:Style,color:string,era:number,
  shore?:Pick<Landscape,'hasWater'>,dpr=1,age=publicAge(era),standards?:CityFlag[]) {
  c.save(); c.translate(x,y); c.scale(w/100,w/100)
  const shape=cityShape(city,era), scale=shape.footprint/100
  const shadow=c.createRadialGradient(6,9,1,6,9,45)
  shadow.addColorStop(0,'#2c2219df');shadow.addColorStop(.68,'#50331a80');shadow.addColorStop(1,'#29170c00')
  c.save(); c.scale(1.16*scale,.5*scale);c.fillStyle=shadow;c.fillRect(-40,-36,94,92);c.restore()
  c.imageSmoothingEnabled=true
  c.imageSmoothingQuality='high'
  const strategic=mapDetail(w)==='strategic'
  const additions=strategic||age>=4?[]:wards(city,era,shore)
  const flags=()=>{
    cityLandmark(c,style,age,scale)
    for(const lot of additions) drawWard(c,lot.id,lot.x,lot.y,lot.width)
    c.restore()
    if(!strategic) {
      const flag={x,y,w,owner:city.owner,color,base:shape.base-shape.core*.58}
      if(standards)standards.push(flag)
      else cityStandard(c,flag)
    }
  }
  if(cityCore(c,city,style,age,scale,w>=112,shore)) {
    flags()
    return
  }
  if(prefs.display!=='sculpted' && cityArtReady()) {
    const plots=strategic?[]:districtPlots(city.tile,shape,shore)
    c.lineCap='round'
    for(const lot of plots) {
      // Short lanes tie each new quarter into the central square.
      c.beginPath()
      c.moveTo(0,5)
      c.quadraticCurveTo(lot.x*.68,lot.y+2,lot.x,lot.y-3)
      c.strokeStyle='#533a28b3'; c.lineWidth=5.1; c.stroke()
      c.strokeStyle='#d7ad79de'; c.lineWidth=3.9; c.stroke()
      c.strokeStyle='#f8cea4b0'; c.lineWidth=1.2; c.stroke()
      ellipse(c,lot.x+1,lot.y-2,lot.width*.59,lot.width*.2,'#24180f75')
      ellipse(c,lot.x,lot.y-3,lot.width*.45,lot.width*.17,'#b39870c4')
    }
    for(const lot of plots) {
      if(lot.rear) cityHouse(c,style,lot.side,lot.x,lot.y,lot.width)
    }
    if(stamp(c,'cities',style,0,shape.base,shape.core,shape.core,shape.tier)) {
      if(shape.tier && !strategic) cityHouse(c,style,'landmark',age===1?4:-9,shape.base-shape.core*(age===1?.48:.24),style==='step'?23:17)
      for(const lot of plots) {
        if(!lot.rear) cityHouse(c,style,lot.side,lot.x,lot.y,lot.width)
      }
      flags()
      return
    }
  }
  c.save(); c.scale(scale,scale)
  for(let i=0;i<32;i++){
    const a=city.id+i*2.39, r=8+Math.sqrt(i)*6
    ellipse(c,Math.cos(a)*r,5+Math.sin(a)*r*.38,6,3,i%3?'#dca76e67':'#927645a5')
  }
  // The mesh texture includes transparent padding on all four sides.
  const size=Math.min(105,shape.footprint+13)/scale
  c.drawImage(settlement(city,style,color,era,w*dpr>224?448:224),-size/2,-size/2,size,size)
  c.restore()
  flags()
}

export function growthLabel(city:City,v:View) {
  if(city.owner!==v.me) return ''
  if(city.population>=capacity(v)) return tr('Full','Máx.')
  const income=v.yields[city.id]
  return income?.food>0?'↑ '+growthTime(city,income)+'t':'–'
}

// Show the governor's actual order. A funded settler still has to wait for
// the second citizen, even when the production meter is already full.
export function productionLabel(city:City,v:View) {
  if(city.owner!==v.me) return
  const key=currentBuild(city,v.self), item=production[key]
  if(key==='research') return {name:term('Research'),eta:tr('Ongoing','En curso'),progress:null}
  if(!item||!v.yields[city.id]) return
  const turns=forecast(v,city)[key]
  return {name:term(item.name),eta:Number.isFinite(turns)?turns+'t':'–',progress:Math.min(1,city.production/item.cost)}
}

export function cityLabel(c:Brush,x:number,y:number,w:number,city:City,color:string,v:View) {
  c.save()
  const order=w>=96?productionLabel(city,v):undefined
  const font=Math.max(10,Math.min(15,w*.12)), sub=Math.max(10,font-3)
  const subFont='500 '+sub+'px system-ui'
  c.font=subFont
  const orderWidth=order?c.measureText(order.name).width+c.measureText(order.eta).width+24:0
  c.font='600 '+font+'px system-ui'
  const strategic=mapDetail(w)==='strategic'
  const seat=strategic?'#'+(city.owner+1):''
  const indent=seat?Math.ceil(c.measureText(seat).width+6):0
  const eta=strategic?undefined:growthLabel(city,v), gap=eta?c.measureText(eta).width+11:0
  const width=Math.min(w*2.7,Math.max(100,w*1.27),Math.max(orderWidth,c.measureText(city.name).width+32+gap+indent))
  const head=font+(order?5:w<40?4:10), h=order?head+sub+6:head
  const left=x-width/2,top=y+w*(w<40?.29:.22)
  c.translate(left,top)
  c.strokeStyle=color; c.lineWidth=1; c.fillStyle='#10232af5'
  c.beginPath(); c.roundRect(0,0,width,h,4); c.fill(); c.stroke()
  c.textBaseline='middle'
  c.textAlign='center'
  if(seat) {
    c.fillStyle='#ffefc3'
    c.fillText(seat,indent*.5+3,head/2,indent)
  }
  c.fillStyle=color
  c.fillText(String(city.population),12+indent,head/2,18)
  c.fillStyle='#fff4d4';c.textAlign='left'
  c.fillText(city.name,25+indent,head/2,Math.max(10,width-gap-indent-31))
  if(eta) {
    c.font='500 '+(font-1)+'px system-ui'
    c.fillStyle='#baf5bc';c.textAlign='right';c.fillText(eta,width-6,head/2,gap-4)
  }
  if(order) {
    c.font=subFont
    c.fillStyle='#f2d5a5';c.textAlign='left'
    const line=head+sub/2
    c.fillText(order.name,7,line,width-c.measureText(order.eta).width-20)
    c.textAlign='right';c.fillText(order.eta,width-7,line)
    if(order.progress!==null) {
      rect(c,'#436065',7,h-4,width-14,2)
      rect(c,'#ebbc72',7,h-4,(width-14)*order.progress,2)
    }
  }
  c.restore()
  return {x:left,y:top,width,height:h,tile:city.tile}
}
