// SPDX-License-Identifier: AGPL-3.0-only
// Original, editable terrain artwork (CC BY-SA 4.0). Chunks are presentation only.
import { terrain } from './geography.ts'
import { channels, river } from './channels.ts'
import { CHUNK, GRAIN, SIZE, TEXTURE_TILES, Relief, index, random } from './relief.ts'
import { grove, sway, type Plant } from './woodland.ts'

export { CHUNK, mapColor, index } from './relief.ts'
export type Brush = CanvasRenderingContext2D

export function ellipse(c:Brush, x:number,y:number,rx:number,ry:number,color:string) {
  c.fillStyle=color
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  c.fill()
}
export function polygon(c:Brush, color:string,...points:number[]) {
  c.fillStyle=color
  c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fill()
}

// Merge neighbouring wet pixels into horizontal spans. This stencil follows
// the projected coastline, including headlands and small islands.
function seaMask(depth:Uint8Array) {
  if(depth.every(value=>value===0)) {
    const sea=new Path2D()
    sea.rect(0,0,SIZE,SIZE)
    return sea
  }
  let path:Path2D|undefined
  for(let y=0;y<SIZE;y+=2) {
    let run=-1
    for(let x=0;x<=SIZE;x+=2) {
      const sea=x<SIZE && depth[y*SIZE+x]<179
      if(sea && run<0) run=x
      if(!sea && run>=0) {
        path ??= new Path2D()
        path.rect(run,y,x-run,2)
        run=-1
      }
    }
  }
  return path
}

// Deep ocean is periodic. Reuse its four possible textures whenever the
// surrounding two-tile margin also contains no shelves or islands.
function oceanKey(left:number,top:number) {
  for(let y=-2;y<CHUNK+2;y++) for(let x=-2;x<CHUNK+2;x++) {
    if(terrain[index(left+x,top+y)]!=='ocean') return -1
  }
  return (top%TEXTURE_TILES)*TEXTURE_TILES+left%TEXTURE_TILES
}

const repeat=GRAIN*2
// A pair of independently drifting, tileable swells. Narrow bands of reflected
// light sit on their crests. The troughs absorb a little sky light.
function swell(c:Brush) {
  const tile=document.createElement('canvas'), rand=random(7366)
  tile.width=tile.height=repeat
  const ctx=tile.getContext('2d')!, data=ctx.createImageData(repeat,repeat)
  const field=new Float32Array(repeat*repeat)
  for(const size of [4,2,1]) {
    const cols=repeat/(size*5), rows=repeat/size
    const noise=Float32Array.from({length:cols*rows},()=>rand()-.5)
    for(let y=0;y<repeat;y++) for(let x=0;x<repeat;x++) {
      const u=x/(size*5),v=y/size, a=Math.floor(u), b=Math.floor(v)
      const i=b*cols, j=((b+1)%rows)*cols, k=(a+1)%cols, dx=u-a, dy=v-b
      field[y*repeat+x]+=(noise[i+a]*(1-dx)+noise[i+k]*dx)*(1-dy)+
        (noise[j+a]*(1-dx)+noise[j+k]*dx)*dy
    }
  }
  for(let i=0;i<field.length;i++) {
    const slope=field[i]-field[(i+repeat)%field.length], crest=slope>0
    data.data[i*4]=crest?251:6; data.data[i*4+1]=crest?244:41; data.data[i*4+2]=crest?222:58
    data.data[i*4+3]=crest?Math.max(0,slope-.13)**2*115:-slope*162
  }
  ctx.putImageData(data,0,0)
  return c.createPattern(tile,'repeat')!
}

type Patch={ canvas:HTMLCanvasElement, sea?:Path2D, boughs:Plant[] }
export class Landscape {
  private cache=new Map<number,Patch>()
  private ocean=new Map<number,Patch>()
  private relief=new Relief()
  private waves?:CanvasPattern

  chunk(left:number,top:number) {
    const key=index(left,top)
    const hit=this.cache.get(key)
    if(hit) {
      this.cache.delete(key)
      this.cache.set(key,hit)
      return hit.canvas
    }
    const offshore=oceanKey(left,top)
    let layer=this.ocean.get(offshore)
    if(!layer) {
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=SIZE
      const c=canvas.getContext('2d',{alpha:false})!
      const surface=c.createImageData(SIZE,SIZE)
      const depth=this.relief.paint(surface.data,left,top)
      channels(surface.data,depth,left,top)
      c.putImageData(surface,0,0)
      const boughs=grove(c,this.relief,left,top,river)
      layer={canvas,sea:seaMask(depth),boughs}
      if(offshore>=0) this.ocean.set(offshore,layer)
    }
    this.cache.set(key,layer)
    if(this.cache.size>56) this.cache.delete(this.cache.keys().next().value!)
    return layer.canvas
  }

  animate(c:Brush,t:number,left:number,top:number,w:number,h:number,width:number,height:number,
    visible:ReadonlySet<number>,cities?:ReadonlySet<number>) {
    const sun=width*.23+Math.sin(t*.00011)*width*.06
    const glow=c.createLinearGradient(sun-width*.16,0,sun+width*.16,height*.04)
    glow.addColorStop(0,'#ffdea000')
    glow.addColorStop(.5,'#ffdda146')
    glow.addColorStop(1,'#ffdea000')
    for(let row=CHUNK*Math.floor(top/CHUNK);row<top+height/h;row+=CHUNK) {
      for(let col=CHUNK*Math.floor(left/CHUNK);col<left+width/w;col+=CHUNK) {
        const layer=this.cache.get(index(col,row))
        if(!layer) continue
        const cells=new Path2D()
        let lit=false
        for(let y=0;y<CHUNK;y++) for(let x=0;x<CHUNK;x++) {
          const id=index(col+x,row+y)
          if(cities?.has(id) || (!layer.sea && !visible.has(id))) continue
          cells.rect(x*GRAIN,y*GRAIN,GRAIN,GRAIN)
          lit=true
        }
        if(!lit) continue
        const sx=(col-left)*w, sy=(row-top)*h
        c.save()
        c.translate(sx,sy)
        c.scale(w/GRAIN,h/GRAIN)
        c.clip(cells)
        if(layer.sea) {
          c.save()
          c.clip(layer.sea)
          this.waves ??= swell(c)
          c.fillStyle=this.waves
          for(const direction of [1,-1]) {
            c.save()
            const u=(t*.005*direction-col*GRAIN)%repeat, v=(t*.0025-row*GRAIN)%repeat
            c.globalAlpha=direction===1 ? .79 : .46
            c.translate(u,v)
            c.fillRect(-u,-v,SIZE,SIZE)
            c.restore()
          }
          // Keep the sun's reflection in screen space as the camera moves.
          c.scale(GRAIN/w,GRAIN/h)
          c.translate(-sx,-sy)
          c.fillStyle=glow
          c.fillRect(sx,sy,CHUNK*w,CHUNK*h)
          c.fillStyle='#ffefcb'
          const rand=random(index(col,row)*1789+61)
          for(let i=0;i<Math.min(950,w*9);i++) {
            const u=rand()*CHUNK, v=rand()*CHUNK, length=rand()
            const x=sx+u*w, y=sy+v*h
            const pulse=Math.sin(t*.003+u*5+v*32)
            if(pulse<.55) continue
            const brightness=Math.max(0,1-Math.abs(x-sun+y*.04)/(width*.12))
            c.globalAlpha=(pulse-.55)*(.42+brightness*1.65)
            c.fillRect(x+Math.cos(t*.002+v*16)*w*.024,y,1+length*w*.055,.65+brightness)
          }
          c.restore()
        }
        for(const plant of layer.boughs) {
          const x=col+Math.floor(plant.x/GRAIN), y=row+Math.floor(plant.y/GRAIN)
          if(visible.has(index(x,y))) sway(c,plant,t)
        }
        c.restore()
      }
    }
  }
}
