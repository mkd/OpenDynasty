// SPDX-License-Identifier: AGPL-3.0-only
// Original procedural miniature canopies, ground cover and scree, CC BY-SA 4.0.
import { HEIGHT, terrain } from './geography.ts'
import { CHUNK, GRAIN, SIZE, index, random, type Relief } from './relief.ts'

const tones = {
  oak:[126,142,58], pine:[77,105,58], cypress:[68,88,45], amber:[209,139,41],
  jungle:[71,132,52], olive:[144,156,98], rock:[167,145,116],
}
type Species=keyof typeof tones
type Brush=CanvasRenderingContext2D
const side=36, anchorX=12, anchorY=30, resolution=2
export type Plant={x:number, y:number, scale:number, art:HTMLCanvasElement}
const shadows=new WeakMap<HTMLCanvasElement,HTMLCanvasElement>()

// Build a small shared atlas of sunlit foliage. Each crown is made of clusters
// of leaves with their own surface normals, filtered at double resolution.
function sprite(kind:Species,seed:number) {
  const rand=random(seed), evergreen=kind==='pine'||kind==='cypress', stone=kind==='rock'
  const canvas=document.createElement('canvas'), n=side*resolution
  canvas.width=canvas.height=n
  const c=canvas.getContext('2d')!, data=c.createImageData(n,n)
  const [red,green,blue]=tones[kind]
  function tuft(x:number,y:number,w:number,h:number,light:number,bark=false) {
    const cx=(x+anchorX)*resolution, cy=(y+anchorY)*resolution
    const rx=w*resolution, ry=h*resolution
    for(let v=Math.max(0,Math.floor(cy-ry));v<=Math.min(n-1,cy+ry);v++) {
      for(let u=Math.max(0,Math.floor(cx-rx));u<=Math.min(n-1,cx+rx);u++) {
        const a=(u-cx)/rx, b=(v-cy)/ry, d=1-a*a-b*b
        if(d<0 || (!bark && d<rand()*(stone ? .16 : .45))) continue
        const shade=light*Math.max(.1,.54-.43*a-.58*b+.3*Math.sqrt(d)+(rand()-.5)*.8)
        const sunlight=Math.max(0,shade-.84)
        const p=4*(v*n+u)
        data.data[p]=(bark?91:red)*shade+sunlight*57+12
        data.data[p+1]=(bark?62:green)*shade+sunlight*23+18
        data.data[p+2]=(bark?35:blue)*shade+sunlight*5+19
        data.data[p+3]=255
      }
    }
  }
  if(stone) {
    tuft(0,-3,6,4,.72)
    tuft(-2,-4,4,3.8,1)
    tuft(4,-2,3,2.4,.69)
  } else {
    tuft(0,-6,1,7,.65,true)
    if(evergreen) {
      const narrow=kind==='cypress'
      for(let tier=0;tier<24;tier++) {
        const radius=narrow?2.9*Math.sin((tier+9)*Math.PI/34):5.7*(1-tier/28)
        const y=-4-tier*.91
        tuft(0,y,radius,3,.44)
        for(let branch=0;branch<6;branch++) {
          const x=(rand()-.5)*radius*2
          tuft(x,y-Math.min(1.7,radius)+rand()*1.5,1.3,1.7,.67-.42*x/radius)
        }
      }
    } else {
      tuft(0,-10,8,7,.42)
      for(let cluster=0;cluster<55;cluster++) {
        const angle=rand()*Math.PI*2, r=Math.sqrt(rand())
        const x=7.6*r*Math.cos(angle), y=6.4*r*Math.sin(angle)
        const radius=1.6+rand()*2.2
        tuft(x,y-11,radius,radius*.92,.66-x*.035-y*.055)
      }
    }
  }
  c.putImageData(data,0,0)
  const shadow=document.createElement('canvas')
  shadow.width=shadow.height=n
  for(let i=0;i<data.data.length;i+=4) {
    data.data[i]=28; data.data[i+1]=29; data.data[i+2]=24
  }
  shadow.getContext('2d')!.putImageData(data,0,0)
  shadows.set(canvas,shadow)
  return canvas
}

const atlas=new Map<Species, HTMLCanvasElement[]>()
function art(kind:Species,rand:()=>number) {
  let variants=atlas.get(kind)
  if(!variants) {
    variants=Array.from({length:5},(_,i)=>sprite(kind,3213+i*81733+kind.length))
    atlas.set(kind,variants)
  }
  return variants[Math.floor(rand()*variants.length)]
}

function castShadow(c:Brush,p:Plant) {
  const {x,y,scale}=p
  c.save()
  c.translate(x,y)
  c.transform(1,0,-.69,-.23,0,0)
  c.globalAlpha=.48
  c.drawImage(shadows.get(p.art)!,-anchorX*scale,-anchorY*scale,side*scale,side*scale)
  c.restore()
}

function draw(c:Brush,p:Plant) {
  const {x,y,scale}=p
  c.drawImage(p.art,x-anchorX*scale,y-anchorY*scale,side*scale,side*scale)
}

export function sway(c:Brush,p:Plant,t:number) {
  // A lightweight shear at the root keeps the trunk fixed in a gust.
  const wind=Math.sin(t*.0022-p.x*.035-p.y*.011)+.34*Math.sin(t*.005+p.y*.09)
  c.save()
  c.translate(p.x,p.y)
  c.transform(1,0,-.048-.067*wind,1,0,0)
  c.drawImage(p.art,-anchorX*p.scale,-anchorY*p.scale,side*p.scale,side*p.scale)
  c.restore()
}

export function grove(c:Brush,relief:Relief,left:number,top:number,rivers:ReadonlySet<number>) {
  const still:Plant[]=[], moving:Plant[]=[]
  // Include adjacent stands so that treetops overlap tile and chunk boundaries.
  for(let row=-1;row<=CHUNK;row++) for(let col=-1;col<=CHUNK;col++) {
    if(top+row<0 || top+row>=HEIGHT) continue
    const id=index(left+col,top+row), kind=terrain[id]
    if(kind==='ice'||kind==='ocean'||kind==='coast') continue
    const rand=random(Math.imul(id+130,6937)), lat=Math.abs(90-(top+row)*180/HEIGHT)
    const forest=kind==='forest'||kind==='jungle', hill=kind==='hills'||kind==='mountains'
    const count=kind==='jungle'?58:forest?43:kind==='desert'?1:hill?11:8
    const centerX=.19+rand()*.62, centerY=.24+rand()*.62
    for(let i=0;i<count;i++) {
      const cluster=!forest && i%4!==0
      const x=GRAIN*(col+(cluster?centerX+(rand()-.5)*.47:rand()))
      const y=GRAIN*(row+(cluster?centerY+(rand()-.5)*.47:rand()))
      const type=rand()
      const stone=kind==='desert'||type<(hill ? .42 : .074)
      const species=stone?'rock':kind==='jungle'?'jungle':
        lat>48||hill?type<.88?'pine':'amber':
        type<.26?'olive':type<.44?'cypress':type<.92?'oak':'amber'
      const scale=(.57+rand()*.62)*(stone ? .67 : forest ? 1 : .9)
      const plant={x,y,scale,art:art(species,rand)}
      const height=relief.altitude(x,y)
      if(height<1 || height>18) continue
      if(rivers.has(id) && Math.hypot(x/GRAIN-col-.5,y/GRAIN-row-.5)<.29) continue
      const mobile=!stone && i%4===0 && x>9 && y>19 && x<SIZE-12 && y<SIZE-4
      if(mobile) moving.push({...plant,scale:scale*.72,x:x+3,y:y+2})
      still.push(plant)
    }
  }
  // Pale rocks break up the strip of sand at the water's edge. Sample both
  // sides of the chunk border to continue overlapping silhouettes.
  for(let row=-1;row<=CHUNK;row++) for(let col=-1;col<=CHUNK;col++) {
    const id=index(left+col,top+row)
    if(terrain[id]==='ocean'||terrain[id]==='ice') continue
    const rand=random((id+1)*137)
    for(let i=0;i<30;i++) {
      const x=GRAIN*(col+rand()), y=GRAIN*(row+rand())
      const scale=.45+rand()*.72, rock=art('rock',rand)
      if(!relief.altitude(x,y)) continue
      if(relief.altitude(x-4,y) && relief.altitude(x+4,y) &&
         relief.altitude(x,y-4) && relief.altitude(x,y+4)) continue
      still.push({x,y,scale,art:rock},{x:x+6,y:y+2,scale:scale*.45,art:rock})
    }
  }
  for(const p of still) castShadow(c,p)
  for(const p of still.sort((a,b)=>a.y-b.y)) draw(c,p)
  return moving
}
