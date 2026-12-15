// SPDX-License-Identifier: AGPL-3.0-only
// Optional software-renderer study. See docs/art.md for the Canvas adapter.
// Run from the repository root in a fresh Node process for each configuration.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import './ignore-css.mts'

const [device='phone',graphics='auto',scale='2',output]=process.argv.slice(2)
assert.ok(device==='phone'||device==='desktop')
assert.ok(['low','auto','ultra'].includes(graphics))
assert.ok(Number(scale)>=1&&Number(scale)<=3)
const {createCanvas,Path2D,loadImage,ImageData,DOMMatrix}=createRequire(import.meta.url)('@napi-rs/canvas')
const noop=()=>{}
const element=()=>({hidden:true,addEventListener:noop,style:{},setAttribute:noop,after:noop,dataset:{},remove:noop})
const canvas=(w=300,h=150)=>Object.assign(createCanvas(w,h),element(),{clientWidth:w,clientHeight:h})

// Predecode the first six sheets before timing. Use the actual image objects
// in drawImage and verify that the map requested the sheet we handed it.
const initial=['fauna','trees','nature','cities','units','resources']
const decoded=await Promise.all(initial.map(name=>loadImage('public/art/'+name+'.webp')))
class Sheet {
  constructor() {
    const expected=initial.shift()+'.webp'
    return Object.defineProperty(decoded.shift(),'src',{set:url=>assert.ok(url.endsWith(expected))})
  }
}
Object.assign(globalThis,{
  Image:Sheet,ImageData,Path2D,DOMMatrix,
  document:{createElement:t=>t==='canvas'?canvas():element(),querySelector:()=>null,addEventListener:noop,body:{append:noop}},
  window:{devicePixelRatio:Number(scale),addEventListener:noop,clearTimeout},
  requestAnimationFrame:()=>1,cancelAnimationFrame:noop,matchMedia:()=>({matches:false,addEventListener:noop}),
  ResizeObserver:class {observe(){} disconnect(){}}
})

const {EarthMap}=await import('../src/earth/map.ts')
const {applyCommand,createGame,project}=await import('../src/earth/engine.ts')
const {prefs}=await import('../src/earth/preferences.ts')
const {displayWorld,radius,land,hexNeighbor}=await import('../src/earth/geography.ts')

// This is a staged projected view for art review. It never writes a save.
const game=applyCommand(createGame(['finland'],1,17,'normal',true,'living'),0,{type:'found',unit:1})
displayWorld(17,2)
const view=project(game,0)
const town=view.cities[0],tile=town.tile
view.players[0].era=5
town.population=12
town.buildings=['market','library','university','factory','institute','walls']
view.self.living=true
view.self.techs=['steam','writing','physics','flight','transport','electricity','mars']
view.units=[]
view.frontier=undefined
let i=0
for(const id of radius(tile,2))if(land(id)&&id!==tile)view.improvements[id]=++i%2?'mine':'farm'
for(const id of [tile+1,tile+2,hexNeighbor(tile,2),hexNeighbor(hexNeighbor(tile,2),2)])view.improvements[id]='road'
view.exchanges=[{id:7,home:town.id,away:99,from:0,to:1,started:1}]
view.claims=Object.fromEntries(radius(tile,2).map(t=>[t,town.id]))
prefs.dayNight=true
prefs.graphics=graphics

const c=device==='phone'?canvas(390,844):canvas(1485,1012)
const map=new EarthMap(c,canvas(220,110),noop,element(),noop)
const initialZoom=map.tileSize
const flush=()=>c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1)
let builds=0
const paint=map.terrain.relief.paint.bind(map.terrain.relief)
map.terrain.relief.paint=(...args)=>{builds++;return paint(...args)}

function frame(stage,size,t) {
  map.focus(tile)
  map.tileSize=size
  map.update({...view},-1,null,[])
  builds=0
  const start=performance.now()
  map.draw(t)
  flush()
  const ms=Math.round(performance.now()-start)
  const rasterMiB=Number((map.terrain.bytes/2**20).toFixed(2))
  console.log({stage,hex:Math.round(size),ms,builds,rasterMiB})
}

console.log(device,graphics,'DPR',map.dpr,'pixels',c.width,c.height)
frame('cold',initialZoom,500)
const times=[]
for(let j=0;j<15;j++){
  const start=performance.now()
  map.draw(59000+j*200)
  flush()
  times.push(performance.now()-start)
}
times.sort((a,b)=>a-b)
console.log('median idle ms',times[7].toFixed(2))
if(output)writeFileSync(output,c.toBuffer('image/png'),{flag:'wx'})
frame('warm',initialZoom,63000)
assert.equal(builds,0)
frame('regional',126,64000)
frame('close',198,65000)
frame('strategic',58,66000)
frame('restored',initialZoom,67000)
map.destroy()
