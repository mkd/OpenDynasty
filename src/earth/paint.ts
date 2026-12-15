// SPDX-License-Identifier: AGPL-3.0-only
// Original, editable terrain artwork (CC BY-SA 4.0). Chunks are presentation only.
import type { qualities } from './preferences.ts'
import { HEIGHT, WIDTH, hexAt, hexCenter, terrain } from './geography.ts'
import { breakers, paintStrand } from './strand.ts'
import { channels, river } from './channels.ts'
import { CHUNK, GRAIN, SIZE, TEXTURE_TILES, Relief, index, random, surfaceNoise } from './relief.ts'
import { clearGrove, grove, sway, type Plant } from './woodland.ts'

export { CHUNK, mapColor, index } from './relief.ts'
export type Brush = CanvasRenderingContext2D
type Quality=typeof qualities[number]

// The scene and its static backing canvas each consume four bytes per pixel.
// Reserve extra samples for Ultra on ordinary monitors and high-density phones.
// Keep both canvases within 4K per layer, even on a large scaled desktop.
export function screenScale(width:number,height:number,device:number,quality:Quality) {
  const ratio=quality==='ultra'?Math.max(2,Math.min(device,3)):quality==='low'?1:Math.min(device,2)
  const budget=quality==='auto'?4_500_000:quality==='low'?2_073_600:8_294_400
  return Math.min(ratio,Math.sqrt(budget/(width*height)),8192/width,8192/height)
}


// Keep the usual 48-patch working set when possible. A large viewport can
// borrow up to 16 more slots, for about 166 MiB of RGBA and depth rasters
// (64 × (800² × 4 + 400²)). Shared ocean textures and paths are separate.
const normalSlots=48, maxSlots=64, rasterLimit=maxSlots*SIZE*SIZE*17
export function mapDetail(width:number) {
  return width<76?'strategic':width<145?'regional':'near'
}
// Choose a density for the whole viewport, using its maximum number of
// visible patches across all fractional pan offsets. Panning never swaps tiers.
export function rasterScale(w:number,h:number,width:number,height:number,dpr:number,quality:Quality='auto') {
  const level=mapDetail(w)
  if(level==='strategic') return .25
  if(quality==='low')return 1
  const cells=(Math.ceil(width/(CHUNK*w))+1)*(Math.ceil(height/(CHUNK*h))+1)
  return (level==='near'||quality==='ultra')&&dpr>1&&cells*SIZE*SIZE*37<=rasterLimit?3:2
}
export const squash=.74
export function minimumZoom(width:number,height:number) {
  let zoom=Math.max(26,width/(WIDTH-1),height/(HEIGHT*squash),Math.sqrt(width*height/600))
  // Extreme aspect ratios can cross many seams despite the area limit.
  // Reserve one partial patch per axis for every possible camera position.
  while((Math.ceil(width/(CHUNK*zoom))+1)*(Math.ceil(height/(CHUNK*zoom*squash))+1)>maxSlots)
    zoom*=1.05
  return zoom
}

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

// Merge neighbouring wet pixels into horizontal spans. A second set of short
// spans at different depths carries the wash running up the beaches.
function seaMask(depth:Uint8Array) {
  if(depth.every(value=>value===0)) {
    const sea=new Path2D()
    sea.rect(0,0,SIZE,SIZE)
    return {sea}
  }
  let path:Path2D|undefined
  const surf:Path2D[]=[]
  for(let y=0;y<SIZE;y+=2) {
    let run=-1, wash=-1, band=-1
    for(let x=0;x<=SIZE;x+=2) {
      const d=x<SIZE?depth[y*SIZE+x]:255
      const sea=d<179
      if(sea && run<0) run=x
      if(!sea && run>=0) {
        path ??= new Path2D()
        path.rect(run,y,x-run,2)
        run=-1
      }
      const next=sea && d>99 && d!==134 ? Math.floor((d-100)/16) : -1
      if(next!==band) {
        if(band>=0) (surf[band]??=new Path2D()).rect(wash,y,x-wash,2)
        band=next; wash=x
      }
    }
  }
  return {sea:path, surf, depth:path?depth:undefined}
}

// Deep ocean is periodic. Reuse its four possible textures whenever the
// surrounding two-tile margin also contains no shelves or islands.
function oceanKey(left:number,top:number) {
  for(let y=-2;y<CHUNK+2;y++) for(let x=-2;x<CHUNK+2;x++) {
    if(terrain[index(left+x,top+y)]!=='ocean') return -1
  }
  return (top%TEXTURE_TILES)*TEXTURE_TILES+left%TEXTURE_TILES
}

// Keep one native-resolution grain layer for all close-up ground. The small
// relief differences face the same sun as the broad hills. Sparse longer
// flecks catch a warmer light through blades of grass and broken scree.
function grainLayer() {
  const {details,period}=surfaceNoise(), rand=random(81329)
  const tile=document.createElement('canvas')
  tile.width=tile.height=period
  const c=tile.getContext('2d')!, texture=c.createImageData(period,period)
  const pixels=texture.data
  for(let y=0;y<period;y++) for(let x=0;x<period;x++) {
    const p=y*period+x, sunward=((y+period-2)%period)*period+(x+period-1)%period
    const blade=rand()-.5
    const grain=128+blade*45+(details[p]-details[sunward])*194
    const light=blade>.44 ? 36 : 0
    pixels[4*p]=grain+3+light
    pixels[4*p+1]=grain+light*.81
    pixels[4*p+2]=grain-3+light*.49
    pixels[4*p+3]=255
  }
  c.putImageData(texture,0,0)
  return tile
}

const repeat=GRAIN*4
// A pair of independently drifting, tileable swells. Narrow bands of reflected
// light sit on their crests. The troughs absorb a little sky light.
function swell(c:Brush) {
  const tile=document.createElement('canvas'), rand=random(7366)
  tile.width=tile.height=repeat
  const ctx=tile.getContext('2d')!, data=ctx.createImageData(repeat,repeat)
  const field=new Float32Array(repeat*repeat)
  for(const size of [8,4,2,1]) {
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
    data.data[i*4]=crest?255:6; data.data[i*4+1]=crest?241:32; data.data[i*4+2]=crest?212:49
    data.data[i*4+3]=crest?Math.max(0,slope-.14)**2*143:-slope*160
  }
  ctx.putImageData(data,0,0)
  return c.createPattern(tile,'repeat')!
}

type Patch={ canvas:HTMLCanvasElement, sea?:Path2D, surf?:Path2D[], depth?:Uint8Array, strand?:ReturnType<typeof breakers>, boughs:Plant[] }
function byteSize(patch:Patch) {
  return patch.canvas.width*patch.canvas.height*4+(patch.depth?.byteLength??0)
}

export class Landscape {
  private bytes=0
  private scale=2
  private key(x:number,y:number,scale=this.scale) {
    return index(x,y)+WIDTH*HEIGHT*(scale===2?0:scale===3?1:scale===1?3:2)
  }
  private cache=new Map<number,Patch>()
  private slots=normalSlots
  private budget=rasterLimit
  private ocean=new Map<number,Patch>()
  private relief=new Relief()
  private waves?:CanvasPattern
  private ground?:HTMLCanvasElement
  private grain?:HTMLCanvasElement

  clear() {
    this.cache.clear()
    this.bytes=0
    clearGrove()
  }

  // Query the actual projected shoreline for swimming wildlife, even where an
  // odd-row centre lies directly on a chunk seam or the international date line.
  hasWater(tile:number,fx:number,fy:number) {
    const center=hexCenter(tile)
    const x=Math.floor((center.x+fx)*GRAIN), y=Math.floor((center.y+fy)*GRAIN)
    if(y<0 || y>=HEIGHT*GRAIN) return false
    const left=Math.floor(x/SIZE), top=Math.floor(y/SIZE)
    const layer=this.cache.get(this.key(left*CHUNK,top*CHUNK))
    if(this.scale===.25 && layer?.depth)
      return layer.depth[Math.floor((y-top*SIZE)/4)*(SIZE/4)+Math.floor((x-left*SIZE)/4)]<179
    if(!layer?.sea) return false
    return !layer.depth || layer.depth[(y-top*SIZE)*SIZE+x-left*SIZE]<179
  }

  // Mark the whole viewport as recently used before the first cache miss.
  // Otherwise a pan to the west can evict an eastern patch still needed in
  // this frame. Shoreline checks and animations also need all patches later.
  draw(c:Brush,left:number,top:number,w:number,h:number,width:number,height:number,dpr=1,quality:Quality='auto') {
    this.scale=rasterScale(w,h,width,height,dpr,quality)
    const cells=[]
    for(let row=CHUNK*Math.floor(top/CHUNK);row<top+height/h;row+=CHUNK) {
      for(let col=CHUNK*Math.floor(left/CHUNK);col<left+width/w;col+=CHUNK) {
        const x=(col%WIDTH+WIDTH)%WIDTH
        this.touch(this.key(x,row))
        cells.push({col,row,x})
      }
    }
    // Keep room for every visible patch. Small screens use the spare memory
    // for a short pan, without retaining a desktop-sized history of closeups.
    const screenLimit=quality==='low'?12:quality==='auto'&&width*height<800_000?44:Infinity
    const visibleBytes=cells.length*SIZE*SIZE*(4*this.scale**2+1)
    this.budget=Math.min(rasterLimit,Math.max(screenLimit*1024*1024,visibleBytes))
    this.slots=Math.max(normalSlots,cells.length)
    this.trim(this.slots)
    for(const {col,row,x} of cells) {
      const sx=(col-left)*w, sy=(row-top)*h
      c.drawImage(this.chunk(x,row),sx,sy,w*CHUNK+.5,h*CHUNK+.5)
      if(w>100) {
        const patch=this.cache.get(this.key(x,row))!
        if(patch.depth) paintStrand(c,patch.strand??=breakers(patch.depth),sx,sy,w,h)
      }
    }
  }

  private trim(limit:number,needed=0) {
    while(this.cache.size>limit || this.bytes+needed>this.budget) {
      const oldest=this.cache.keys().next().value!
      this.bytes-=byteSize(this.cache.get(oldest)!)
      this.cache.delete(oldest)
    }
  }

  private touch(key:number) {
    const hit=this.cache.get(key)
    if(hit) {
      this.cache.delete(key)
      this.cache.set(key,hit)
    }
    return hit
  }

  chunk(left:number,top:number) {
    const key=this.key(left,top)
    const hit=this.touch(key)
    if(hit) return hit.canvas
    const layer=this.rasterize(left,top)
    const cost=byteSize(layer)
    this.trim(this.slots-1,cost)
    this.bytes+=cost
    this.cache.set(key,layer)
    return layer.canvas
  }

  protected rasterize(left:number,top:number):Patch {
    if(this.scale===.25) {
      const canvas=document.createElement('canvas'), side=SIZE/4
      canvas.width=canvas.height=side
      const c=canvas.getContext('2d',{alpha:false})!
      const surface=c.createImageData(side,side)
      const depth=this.relief.paint(surface.data,left,top,4)
      channels(surface.data,depth,left,top,4)
      c.putImageData(surface,0,0)
      return {canvas,depth,boughs:[]}
    }
    // Regional and near share projection and silhouettes. A high-density
    // close-up already contains every regional sample. Resolve that image
    // once instead of regenerating every visible patch at the boundary.
    const close=this.scale===2?this.cache.get(this.key(left,top,3)):undefined
    if(close) {
      if(close.canvas.width===SIZE) return close // periodic ocean
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=SIZE*2
      canvas.getContext('2d',{alpha:false})!.drawImage(close.canvas,0,0,SIZE*2,SIZE*2)
      return {...close,canvas}
    }
    const offshore=oceanKey(left,top)
    let layer=this.ocean.get(offshore)
    if(!layer) {
      const canvas=document.createElement('canvas')
      // Rasterise the elevation field once. Trees and rocks are composited
      // at 1× on Low, 2× by default, or 3× for detailed views.
      const scale=offshore>=0?1:this.scale
      canvas.width=canvas.height=SIZE*scale
      const c=canvas.getContext('2d',{alpha:false})!
      const surface=c.createImageData(SIZE,SIZE)
      const depth=this.relief.paint(surface.data,left,top)
      channels(surface.data,depth,left,top)
      const water=seaMask(depth)
      if(scale===1) c.putImageData(surface,0,0)
      else {
        if(!this.ground) {
          this.ground=document.createElement('canvas')
          this.ground.width=this.ground.height=SIZE
        }
        this.ground.getContext('2d',{alpha:false})!.putImageData(surface,0,0)
        c.scale(scale,scale)
        c.drawImage(this.ground,0,0)
        if(!water.sea || water.depth) {
          c.save()
          if(water.sea) {
            const land=new Path2D(water.sea)
            land.rect(0,0,SIZE,SIZE)
            c.clip(land,'evenodd')
          }
          c.globalCompositeOperation='overlay'
          c.globalAlpha=.46
          this.grain ??= grainLayer()
          c.drawImage(this.grain,0,0,SIZE,SIZE)
          c.restore()
        }
      }
      const boughs=offshore>=0 ? [] : grove(c,this.relief,left,top,river,depth)
      layer={canvas,...water,boughs}
      if(offshore>=0) this.ocean.set(offshore,layer)
    }
    return layer
  }

  animate(c:Brush,t:number,left:number,top:number,w:number,h:number,width:number,height:number,
    visible:ReadonlySet<number>,cities?:ReadonlySet<number>,foreground?:ReadonlySet<number>) {
    const sun=width*.23+Math.sin(t*.00011)*width*.06
    const glow=c.createLinearGradient(sun-width*.19,0,sun+width*.19,height*.04)
    glow.addColorStop(0,'#ffdea000')
    glow.addColorStop(.35,'#ffd79820')
    glow.addColorStop(.5,'#ffc98045')
    glow.addColorStop(.65,'#ffd79820')
    glow.addColorStop(1,'#ffdea000')
    for(let row=CHUNK*Math.floor(top/CHUNK);row<top+height/h;row+=CHUNK) {
      for(let col=CHUNK*Math.floor(left/CHUNK);col<left+width/w;col+=CHUNK) {
        const layer=this.cache.get(this.key(col,row))
        if(!layer || !layer.sea && !layer.boughs.length) continue
        const sx=(col-left)*w, sy=(row-top)*h
        c.save()
        c.translate(sx,sy)
        c.scale(w/GRAIN,h/GRAIN)
        if(cities?.size) {
          // Exclude the full hex footprint of towns crossing chunk seams.
          let cells:Path2D|undefined
          for(let y=-1;y<=CHUNK;y++) for(let x=-1;x<=CHUNK;x++) {
            if(row+y<0||row+y>=HEIGHT||!cities.has(index(col+x,row+y))) continue
            if(!cells) {
              cells=new Path2D()
              cells.rect(-SIZE,-SIZE,3*SIZE,3*SIZE)
            }
            const cx=(x+.5+.5*((row+y)&1))*GRAIN, cy=(y+.5)*GRAIN
            cells.moveTo(cx,cy-GRAIN*2/3)
            cells.lineTo(cx+GRAIN*.5,cy-GRAIN/3)
            cells.lineTo(cx+GRAIN*.5,cy+GRAIN/3)
            cells.lineTo(cx,cy+GRAIN*2/3)
            cells.lineTo(cx-GRAIN*.5,cy+GRAIN/3)
            cells.lineTo(cx-GRAIN*.5,cy-GRAIN/3)
            cells.closePath()
          }
          if(cells)c.clip(cells,'evenodd')
        }
        if(layer.sea) {
          c.save()
          c.clip(layer.sea)
          this.waves ??= swell(c)
          c.fillStyle=this.waves
          for(const direction of [1,-1]) {
            c.save()
            const u=(t*.005*direction-col*GRAIN)%repeat
            const v=(t*(direction===1?.003:-.0017)-row*GRAIN)%repeat
            c.globalAlpha=direction===1 ? .79 : .46
            c.translate(u,v)
            c.fillRect(-u,-v,SIZE,SIZE)
            c.restore()
          }
          if(layer.surf?.length) {
            c.fillStyle='#fffae8'
            layer.surf.forEach((band,i)=>{
              c.globalAlpha=.16*Math.max(0,Math.sin(t*.0018-i*.8))**2
              c.fill(band)
            })
            c.globalAlpha=1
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
            if(x<-.1*w||x>width+.05*w||y< -3||y>height)continue
            const pulse=Math.sin(t*.003+u*5+v*32)
            if(pulse<.55) continue
            const brightness=Math.max(0,1-Math.abs(x-sun+y*.04)/(width*.12))
            c.globalAlpha=(pulse-.55)*(.31+brightness*1.88)
            const drift=Math.cos(t*.002+v*16)*w*.024
            c.fillRect(x+drift,y,1+length*w*.055,.65+brightness)
            if(brightness>.33) c.fillRect(x+drift+w*.022,y+2,1+length*w*.026,.75)
          }
          c.restore()
        }
        if(mapDetail(w)==='near') for(const plant of layer.boughs) {
          const id=hexAt(col+plant.x/GRAIN,row+plant.y/GRAIN)
          if(visible.has(id) && !cities?.has(id) && !foreground?.has(id)) sway(c,plant,t)
        }
        c.restore()
      }
    }
  }
}
