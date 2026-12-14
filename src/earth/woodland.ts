// SPDX-License-Identifier: AGPL-3.0-only
// Original procedural miniature canopies, ground cover and scree, CC BY-SA 4.0.
import { HEIGHT, coordinates, neighbors, terrain, world } from './geography.ts'
import { marineWater, region, tibetanPlateau } from './habitats.ts'
import { stamp } from './atlas.ts'
import { CHUNK, GRAIN, SIZE, index, random, type Relief } from './relief.ts'

const tones = {
  broadleaf:[84,138,63], oak:[126,142,58], pine:[77,105,58], cypress:[68,88,45], amber:[209,139,41],
  jungle:[71,132,52], olive:[144,156,98], rock:[167,145,116], bloom:[157,132,176],
}
type Species=keyof typeof tones
// An unloaded regional sheet can still use the base sheet, then the original
// procedural foliage. Fallbacks never affect a tree's position or scale.
const baseTree={
  birch:'oak', maple:'amber', fir:'pine', willow:'oak', acacia:'oak',
  baobab:'oak', cedar:'pine', mangrove:'jungle', blossom:'oak',
} as const
type RegionalTree=keyof typeof baseTree
type Tree=RegionalTree|'broadleaf'|'oak'|'pine'|'amber'|'cypress'|'jungle'
type Feature=Species|RegionalTree|'snow'|'peak'|'mesa'|'outcrop'
function regional(kind:Feature):kind is RegionalTree { return kind in baseTree }
type Brush=CanvasRenderingContext2D
const side=36, anchorX=12, anchorY=30, resolution=2
export type Plant={x:number, y:number, scale:number, art:HTMLCanvasElement, rise?:number}
const shadows=new WeakMap<HTMLCanvasElement,HTMLCanvasElement>()
const ridges=new Set<Feature>(['peak','snow','mesa'])
const ornaments:Partial<Record<Feature,string>>={
  broadleaf:'oak', oak:'oak', pine:'pine', amber:'yellow', cypress:'cypress', jungle:'palm',
  outcrop:'rocks', snow:'snow', peak:'peak', mesa:'mesa',
}

// Keep the full source detail on distant peaks and large trees. A feathered
// foot lets the local rocks and undergrowth show through at the base.
function landmark(kind:Feature,variant:number) {
  const name=regional(kind)?kind:ornaments[kind]
  if(!name) return
  const mountain=ridges.has(kind), scale=mountain?12:4
  const canvas=document.createElement('canvas'), n=side*scale
  canvas.width=canvas.height=n
  const c=canvas.getContext('2d')!
  if(!stamp(c,regional(kind)?'trees':'nature',name,anchorX*scale,anchorY*scale,23*scale,23*scale)) return
  c.globalCompositeOperation='source-atop'
  if(kind==='broadleaf') {
    c.fillStyle='#17573350'
    c.fillRect(0,0,n,n)
  }
  if(variant>0) {
    c.fillStyle=['','#1321252c','#f0b34916'][variant]
    c.fillRect(0,0,n,n)
  }
  if(mountain) {
    const foot=c.createLinearGradient(0,anchorY*scale,0,(anchorY-7)*scale)
    foot.addColorStop(0,'#0000'); foot.addColorStop(1,'#000')
    c.globalCompositeOperation='destination-in'
    c.fillStyle=foot
    c.fillRect(0,0,n,n)
  }
  const shade=document.createElement('canvas')
  shade.width=shade.height=side*resolution
  const shadow=shade.getContext('2d')!
  shadow.drawImage(canvas,0,0,shade.width,shade.height)
  shadow.globalCompositeOperation='source-in'
  shadow.fillStyle='#192330'
  shadow.fillRect(0,0,shade.width,shade.height)
  shadows.set(canvas,shade)
  // Soft contact at ground level, independent of the longer cast shadow.
  if(!mountain) {
    c.globalCompositeOperation='destination-over'
    c.translate(anchorX*scale,anchorY*scale)
    c.scale(scale,scale*.31)
    const foot=c.createRadialGradient(0,0,0,0,0,6)
    foot.addColorStop(0,'#1c1c18b3')
    foot.addColorStop(1,'#1c1c1800')
    c.fillStyle=foot
    c.fillRect(-6,-6,12,12)
  }
  return canvas
}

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
  } else if(kind==='bloom') {
    for(let i=0;i<36;i++) {
      const x=rand()*18-9, y=rand()*5-3
      tuft(x,y,1,3+rand()*2,.88,true)
      tuft(x,y-3,.6+rand(),1.3,.8+rand()*.54)
    }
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

const atlas=new Map<Feature, HTMLCanvasElement[]>()
export function clearGrove() { atlas.clear() }

function art(kind:Feature,rand:()=>number):HTMLCanvasElement {
  let variants=atlas.get(kind)
  if(!variants) {
    const first=landmark(kind,0)
    if(first) variants=[first,landmark(kind,1)!,landmark(kind,2)!]
    else if(regional(kind)||kind==='snow'||kind==='peak'||kind==='mesa') variants=[]
    else {
      const species=kind==='outcrop'?'rock':kind
      variants=Array.from({length:5},(_,i)=>sprite(species,3213+i*81733+kind.length))
    }
    atlas.set(kind,variants)
  }
  if(regional(kind) && !variants.length) return art(baseTree[kind],rand)
  return variants[Math.floor(rand()*variants.length)]
}

function castShadow(c:Brush,p:Plant) {
  const {x,y,scale}=p
  c.save()
  c.translate(x,y)
  if(scale>1.8) c.transform(1,0,-.36,-.17,0,0)
  else c.transform(1,0,-.86,-.29,0,0)
  c.globalAlpha=scale>1.8?.38:.51
  c.drawImage(shadows.get(p.art)!,-anchorX*scale,-anchorY*scale,side*scale,side*scale)
  c.restore()
}

function draw(c:Brush,p:Plant) {
  const {x,y,scale}=p
  const height=scale*(p.rise??1.22)
  c.drawImage(p.art,x-anchorX*scale,y-anchorY*height,side*scale,side*height)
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


// A pointy hex is a rectangle with a triangular cap at each end.
// Use the same positions and art variants on both sides of every chunk seam.
function scatter(rand:()=>number) {
  let a=rand(), b=rand()
  if(a+b>1) { a=1-a; b=1-b }
  if(rand()<1/3) return { x:(a-b)*.5, y:(2-a-b)/3*(rand()<.5?1:-1) }
  return { x:rand()-.5, y:(rand()-.5)*2/3 }
}

type Canopy={x:number,y:number,scale:number,kind:Tree}

// The same regional masks used for wildlife also distinguish habitats that
// share a terrain label, such as the Congo forest and savanna in the Rift.
const savanna=region(
  [[-18,16],[-6,17],[16,15],[36,16],[42,12],[48,7],[37,-22],[27,-27],
    [13,-20],[14,-8],[27,-7],[30,4],[12,7],[-14,8]],
  [[43,-17],[46,-15],[46,-24],[43,-24]])
const blossom=region([[108,30],[124,27],[146,33],[146,45],[129,43],[109,39]])
const easternMaple=region([[-99,35],[-84,32],[-64,39],[-56,49],[-71,53],[-96,49]])
const mediterranean=region([[-10,35],[0,30],[33,29],[43,34],[37,42],[10,46],[-9,43]])
const cedar=region(
  [[-8,30],[5,33],[6,37],[-8,36]], [[30,34],[39,32],[39,38],[30,38]],
  [[70,35],[83,28],[84,31],[75,37]], [[-137,56],[-124,39],[-116,48],[-130,58]])
const treeless=region(
  [[-74,76],[-51,59],[-40,59],[-14,67],[-15,82]],              // Greenland
  [[-72,-14],[-65,-17],[-65,-26],[-70,-22]])                  // Altiplano
const steppe=region(
  [[27,48],[51,51],[83,54],[114,50],[121,44],[106,41],[65,43],[46,44]],
  [[-112,49],[-97,51],[-96,36],[-104,33]],
  [[-70,-39],[-64,-39],[-65,-51],[-70,-52]])

// Each stand has a dominant species, a companion and an occasional accent.
// Broadleaf and amber are generic canopy shapes where no local species art
// exists. Named tree types stay within their respective regional palettes.
type Mix=readonly [Tree,Tree,Tree]
function woodlandMix(id:number,river:boolean,season:number):Mix|undefined {
  const {lat,lon}=coordinates(id), latitude=Math.abs(lat)
  const upland=terrain[id]==='hills'||terrain[id]==='mountains'
  if(world.seed!==undefined) {
    if(latitude>68) return
    if(latitude>51) return ['fir','pine','birch']
    if(latitude<25 && !upland && neighbors(id).some(marineWater)) return ['mangrove','jungle','broadleaf']
    if(terrain[id]==='jungle') return ['jungle','broadleaf','jungle']
    if(upland) return latitude>38?['cedar','fir','pine']:['cedar','pine','cypress']
    if(river) return ['willow','oak','broadleaf']
    if(latitude<27) return ['acacia','broadleaf','baobab']
    return season<.28?['oak','blossom','birch']:['oak','maple','amber']
  }
  if(lat>=67 || treeless(id) || tibetanPlateau(id)) return
  if(!river && steppe(id) && terrain[id]==='plains' && season<.75) return
  const coldCoast=lon> -82 && lon< -69 && lat< -4 || lon>6 && lon<20 && lat< -12
  if(latitude<25 && !upland && !coldCoast && lon> -135 && neighbors(id).some(marineWater))
    return ['mangrove','jungle','broadleaf']
  if(savanna(id)) {
    if(lon>43) return lat<0 ? ['baobab','broadleaf','broadleaf'] : ['acacia','broadleaf','acacia']
    return ['acacia','broadleaf','baobab']
  }
  if(lat<0) {
    if(latitude<24 && !upland && !coldCoast) return ['broadleaf','jungle','broadleaf']
    return latitude>38 ? ['broadleaf','amber','broadleaf'] : ['broadleaf','broadleaf','broadleaf']
  }
  if(blossom(id)) {
    // Separate pink spring blossom from russet autumn foliage.
    if(river) return ['willow','oak','maple']
    if(season<(lon>=129 ? .5 : .12)) return ['cedar','blossom','oak']
    if(season<(lon>=129 ? .72 : .24)) return ['cedar','oak','blossom']
    return ['oak','cedar','maple']
  }
  if(river && lat>=22 && lat<53) {
    if(lat<32 && lon>-18 && lon<55) return ['willow','jungle','broadleaf']
    return lat<30 ? ['willow','broadleaf','broadleaf'] : ['willow','oak','amber']
  }
  if(mediterranean(id)) {
    if(cedar(id) && upland) return ['cedar','pine','cypress']
    return lat<34 ? ['cypress','broadleaf','broadleaf'] : ['oak','cypress','pine']
  }
  if(latitude<25 || lat<30 && lon>-18 && lon<56)
    return upland ? ['broadleaf','broadleaf','broadleaf'] : ['jungle','broadleaf','broadleaf']
  if(cedar(id)) return ['cedar','fir','pine']
  if(easternMaple(id)) return season<.2 ? ['oak','maple','pine'] : ['oak','pine','maple']
  if(lon< -50) return lat>48 || upland ? ['fir','pine','pine'] : ['oak','pine','amber']
  if(lat>=54 || upland && lat>=42) return ['fir','pine','birch']
  if(lat>=38 && lon>110) return ['oak','birch','maple']
  if(upland) return ['pine','fir','oak']
  return lat>=45 ? ['birch','oak','amber'] : ['oak','pine','amber']
}

// Plan in hex-local coordinates. Every renderer, including a neighbouring
// chunk painting the same overhanging crown, sees the same groups of trees.
export function treeStands(id:number,rivers:ReadonlySet<number>) {
  const kind=terrain[id], trees:Canopy[]=[]
  if(!kind||kind==='coast'||kind==='ocean'||kind==='ice'||kind==='desert'||kind==='tundra') return trees
  const rand=random(Math.imul(id+17,0x6ab632d7))
  const mix=woodlandMix(id,rivers.has(id),rand())
  if(!mix) return trees
  const dense=(kind==='forest'||kind==='jungle') && (world.seed!==undefined || !savanna(id))
  const groups=dense?7:kind==='hills'?3:1+Math.floor(rand()*2)
  for(let g=0;g<groups;g++) {
    const roll=rand()
    const leader=mix[roll<.59?0:roll<.88?1:2]
    const count=leader==='baobab'?1:dense?3:2
    let root:Canopy|undefined
    for(let i=0;i<count;i++) {
      const species=i===0||rand()<.55?leader:mix[1]
      const scale=(i===0?1.02+rand()*.21:.68+rand()*.28)*(kind==='mountains' ? .78 : 1)
      for(let attempt=0;attempt<8;attempt++) {
        const pos=scatter(rand)
        const x=root?root.x+pos.x*.49:pos.x, y=root?root.y+pos.y*.49:pos.y
        if(Math.abs(x)>.47 || 2*Math.abs(x)+3*Math.abs(y)>1.93) continue
        // Reserve the area for wildlife and units along the tree's full height.
        const gap=Math.min(y,0)+Math.max(y-.35*scale,0)
        if(x*x+gap*gap<.069) continue
        if(trees.some(t=>(t.x-x)**2+(t.y-y)**2<.014)) continue
        const tree={x,y,scale,kind:species}
        trees.push(tree)
        root??=tree
        break
      }
    }
  }
  return trees
}

export function grove(c:Brush,relief:Relief,left:number,top:number,rivers:ReadonlySet<number>,depth?:Uint8Array) {
  const still:Plant[]=[], moving:Plant[]=[]
  for(let row=-1;row<=CHUNK+1;row++) for(let col=-2;col<=CHUNK+1;col++) {
    if(top+row<0 || top+row>=HEIGHT) continue
    const id=index(left+col,top+row), kind=terrain[id]
    if(kind==='ice'||kind==='ocean') continue
    const rand=random(Math.imul(id+130,6937)), lat=Math.abs(90-(top+row)*180/HEIGHT)
    const forest=kind==='forest'||kind==='jungle', hill=kind==='hills'||kind==='mountains'
    const cx=col+.5+.5*((top+row)&1), cy=row+.5
    const center=scatter(rand)
    // Keep major silhouettes centred on their actual hexes. On lower ridges,
    // a secondary shoulder breaks up parallel lines of identical peaks.
    if(kind==='mountains'||kind==='desert' && rand()<.058) {
      const x=(cx+center.x*.34)*GRAIN, y=(cy+.29+center.y*.29)*GRAIN
      const snow=lat>44 ? rand()<.84 : lat>22 && rand()<.46
      const type=kind==='desert'?'mesa':snow?'snow':'peak'
      const scale=type==='mesa'?1.5+rand()*.67:2.22+rand()*1.23
      const rise=.97+rand()*.46
      const ridge=art(type,rand)
      if(ridge) still.push({x,y,scale,art:ridge,rise})
      if(rand()<.64) {
        const shoulder=art(type==='mesa'?'mesa':'peak',rand)
        const offset=(rand()<.5?-1:1)*.23*GRAIN
        if(shoulder) still.push({x:x+offset,y:y+5,scale:scale*.61,art:shoulder,rise:.89})
      }
    }
    const tint=random(Math.imul(id+47,71999))
    for(const tree of treeStands(id,rivers)) {
      const x=GRAIN*(cx+tree.x), y=GRAIN*(cy+tree.y)
      const height=relief.altitude(x,y), shade=tint()
      if(height<1 || height>18) continue
      if(depth && x>=0 && x<SIZE && y>=0 && y<SIZE && depth[Math.floor(y)*SIZE+Math.floor(x)]!==255) continue
      // Mangroves follow the narrow tidal margin, giving way to palms inland.
      const inland=tree.kind==='mangrove' && relief.altitude(x-16,y) && relief.altitude(x+16,y)
        && relief.altitude(x,y-16) && relief.altitude(x,y+16)
      const species=inland?'jungle':tree.kind
      still.push({x,y,scale:tree.scale,art:art(species,()=>shade)})
    }
    const count=kind==='coast'?0:forest?14:kind==='desert'?3:hill?8:5
    for(let i=0;i<count;i++) {
      const pos=scatter(rand), cluster=(!forest && i%4!==0) || i%3===0
      const dx=cluster?center.x*.64+pos.x*.36:pos.x
      const dy=cluster?center.y*.64+pos.y*.36:pos.y
      const x=GRAIN*(cx+dx), y=GRAIN*(cy+dy)
      const type=rand(), desert=kind==='desert'
      const stone=desert||type<(hill ? .56 : .17)
      const outcrop=type<.055 && lat<48 && (Math.abs(dx)>.27 || dy<-.27)
      const species:Feature=stone ? (outcrop?'outcrop':'rock') : type>.8?'bloom':'olive'
      const scale=(.57+rand()*.63)*(outcrop ? 1 : stone ? .51 : .47)
      const plant={x,y,scale,art:art(species,rand)}
      const height=relief.altitude(x,y)
      if(height<1 || height>18) continue
      if(rivers.has(id) && dx*dx+dy*dy<.071) continue
      if(x>=0 && x<SIZE && y>=0 && y<SIZE && depth?.[Math.floor(y)*SIZE+Math.floor(x)]===134) continue
      if(!stone && i%3===0 && x>10 && y>19 && x<SIZE-12 && y<SIZE-4) {
        moving.push({...plant,x:x+2,y:y+1,scale:scale*.86})
      }
      still.push(plant)
    }
    // Shingle and outcrops lining the edge of the water. Each large boulder
    // has a broken tail of smaller rocks on its lee side.
    for(let i=0;i<36;i++) {
      const pos=scatter(rand), x=GRAIN*(cx+pos.x), y=GRAIN*(cy+pos.y)
      const scale=.38+rand()*.72, rock=art('rock',rand)
      if(!relief.altitude(x,y)) continue
      if(relief.altitude(x-4,y) && relief.altitude(x+4,y) &&
         relief.altitude(x,y-4) && relief.altitude(x,y+4)) continue
      still.push({x,y,scale,art:rock},{x:x+6,y:y+2,scale:scale*.45,art:rock})
    }
    // Break the line of a river with small, uneven stands of bank vegetation.
    if(depth && rivers.has(id)) for(let i=0;i<98;i++) {
      const pos=scatter(rand), x=GRAIN*(cx+pos.x), y=GRAIN*(cy+pos.y)
      if(x<4||x>=SIZE-4||y<4||y>=SIZE-4) continue
      const p=Math.floor(y)*SIZE+Math.floor(x)
      if(depth[p]!==255) continue
      if(depth[p-4]!==134 && depth[p+4]!==134 &&
         depth[p-4*SIZE]!==134 && depth[p+4*SIZE]!==134) continue
      const brush=rand()<.52?'rock':'olive'
      still.push({x,y,scale:.18+rand()*.28,art:art(brush,rand)})
    }
  }
  for(const p of still) castShadow(c,p)
  for(const p of still.sort((a,b)=>a.y-b.y)) draw(c,p)
  return moving
}
