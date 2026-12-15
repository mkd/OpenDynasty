// SPDX-License-Identifier: AGPL-3.0-only
// Original agricultural and mineral districts, CC BY-SA 4.0.
import { ellipse, polygon, type Brush } from './paint.ts'
import { random } from './relief.ts'
import { stamp } from './atlas.ts'

function beam(c:Brush,color:string,width:number,x:number,y:number,u:number,v:number) {
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}

function gantry(c:Brush,x:number,y:number) {
  c.save();c.translate(x,y)
  for(const d of [1,-1]){
    beam(c,'#382f28',2.4,d*8,0,d*2,-25)
    beam(c,'#d78445',1.33,d*8-1,-1,d*2-.5,-25)
    for(let i=0;i<4;i++)beam(c,'#754227',1,d*(8-i*1.5),-i*6,d*(-6.5+i*1.5),-i*6-6)
  }
  beam(c,'#392b19',1.1,0,-23,18,-2)
  ellipse(c,0,-24,4,4,'#352420')
  ellipse(c,0,-24,3,3,'#ea9e4e')
  ellipse(c,0,-24,1.8,1.8,'#433532')
  polygon(c,'#764326',8,1,8,-7,18,-5,18,3)
  polygon(c,'#59352b',18,3,18,-5,23,-7,23,1)
  polygon(c,'#b67e4b',6,-7,12,-10,24,-8,18,-5)
  c.restore()
}

function hauler(c:Brush,x:number,y:number) {
  c.save();c.translate(x,y)
  ellipse(c,0,1,8,2,'#2419188a')
  c.fillStyle='#ffae3c';c.fillRect(-6,-5,4,5)
  c.fillStyle='#473f38';c.fillRect(-5.3,-4.7,3.3,1.8)
  polygon(c,'#8e5b2f',-1,-6,9,-6,6,-1,-1,-1)
  polygon(c,'#fdb435',-1,-6,8,-6,6,-3,-1,-3)
  for(const off of [-4,2,5])ellipse(c,off,0,1.4,1.4,'#282029')
  c.restore()
}

export function quarry(c:Brush,tile:number,age:number,detail:boolean) {
  const rand=random(tile)
  c.save()
  c.rotate((rand()-.5)*.49)
  // Repeated contours follow one irregular pit. Shrinking a contour without
  // changing its centre leaves a clear excavation rather than a cone.
  const contour=Array.from({length:31},()=>.89+rand()*.16)
  const tones=['#5c4a39','#b79b70','#7c634d','#d5ae79','#8a7057','#bba27f','#6c6450','#3d5254']
  for(let row=0;row<tones.length;row++) {
    c.beginPath()
    for(let i=0;i<contour.length;i++) {
      const t=2*Math.PI*i/contour.length,r=contour[i]*(32-row*3.1)
      const x=r*Math.cos(t),y=r*.64*Math.sin(t)+row*.4
      if(!i)c.moveTo(x,y)
      else c.lineTo(x,y)
    }
    c.closePath();c.fillStyle=tones[row];c.fill()
  }
  if(detail) {
    for(let k=0;k<90;k++) {
      const t=2*Math.PI*rand(),r=23+rand()*12
      const x=Math.cos(t)*r,y=Math.sin(t)*r*.64
      ellipse(c,x,y,1.66,.94,'#42311f79')
      ellipse(c,x-.5,y-.56,1,.69,rand()>.5?'#efdbaa':'#ae895d')
    }
    stamp(c,'nature','rocks',-20,-6,29,25)
  }
  beam(c,'#4e4235',3.3,-5,18,29,7)
  beam(c,'#d7c299',1.74,-5,17,29,6)
  gantry(c,tile%2?7:-9,-6)
  if(age>=5)hauler(c,10,12)
  c.restore()
}

// Photovoltaics line one side of the crop. Panels keep a clear gap between
// the central field and each row so the farm stays identifiable at a glance.
export function solarArray(c:Brush,cells:number) {
  for(let i=0;i<cells;i++){
    c.save();c.translate(20-i*10,-22)
    beam(c,'#423b32',1.4,4,0,4,43)
    for(let j=0;j<4;j++) {
      const y=j*11
      polygon(c,'#28363895',1,y+4,10,y+4,8,y+12,-1,y+12)
      polygon(c,'#cedabf',1,y,10,y,8,y+9,-1,y+9)
      polygon(c,'#224364',1.46,y+.61,9.3,y+.61,7.53,y+8.45,-.28,y+8.45)
      beam(c,'#8ebcce',.49,5,y+1,3.8,y+8)
      for(let k=1;k<3;k++)beam(c,'#6c98a9',.48,1-k*.6,y+k*3,9-k*.6,y+k*3)
    }
    c.restore()
  }
}

export function silo(c:Brush) {
  for(const x of [18,26]) {
    ellipse(c,x+2,16,6,3,'#413923a1')
    const cladding=c.createLinearGradient(x-4,0,x+4,0)
    cladding.addColorStop(0,'#705a41');cladding.addColorStop(.33,'#f8efbd')
    cladding.addColorStop(.8,'#999a8d');cladding.addColorStop(1,'#464344')
    c.fillStyle=cladding;c.fillRect(x-4,0,8,16)
    polygon(c,'#7c3d2c',x-5,0,x,-6,x+5,0)
    polygon(c,'#bf5d3b',x-5,0,x,-6,x+1,0)
    for(const y of [2,8,14])beam(c,'#554941a4',.55,x-4,y,x+4,y)
  }
}
