// SPDX-License-Identifier: AGPL-3.0-only
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drawCetaceans, swimmingArea } from '../src/earth/cetaceans.ts'
import { coord, hexCenter } from '../src/earth/geography.ts'
import { CHUNK, GRAIN, SIZE, Relief } from '../src/earth/relief.ts'
import { channels } from '../src/earth/channels.ts'

const open={hasWater:()=>true}
const closed={hasWater:()=>false}
const waters=[
  {species:'whale',tile:coord(136.75,33.75)},
  {species:'dolphins',tile:coord(135.25,36.25)}
] as const

test('animals avoid dry tiles and shift their entire lane away from a headland',()=>{
  const shore={hasWater:(_tile:number,x:number)=>x<.151}
  for(const {tile,species} of waters) {
    assert.equal(swimmingArea(tile,closed,species),undefined)
    assert.deepEqual(swimmingArea(tile,open,species),{dx:0,dy:0,scale:1})
    const area=swimmingArea(tile,shore,species)
    assert.ok(area && area.dx<0 && area.scale<1)
    assert.ok(area.dx+.45*area.scale<.151)
    // An occluded tile must not even request a canvas.
    drawCetaceans({} as CanvasRenderingContext2D,0,0,140,104,tile,0,species,closed)
  }
})

// The two coastal lanes near Kyoto span different Earth texture chunks.
test('the opening encounters fit the actual coastline even at maximum extension',()=>{
  const relief=new Relief()
  const patches=new Map<string,Uint8Array>()
  const coast={hasWater(tile:number,dx:number,dy:number) {
    const center=hexCenter(tile)
    const x=Math.floor((center.x+dx)*GRAIN),y=Math.floor((center.y+dy)*GRAIN)
    const col=Math.floor(x/SIZE),row=Math.floor(y/SIZE),key=col+'/'+row
    let mask=patches.get(key)
    if(!mask) {
      const rgba=new Uint8ClampedArray(SIZE*SIZE*4)
      mask=relief.paint(rgba,col*CHUNK,row*CHUNK)
      channels(rgba,mask,col*CHUNK,row*CHUNK)
      patches.set(key,mask)
    }
    return mask[y%SIZE*SIZE+x%SIZE]<179
  }}
  for(const {tile,species} of waters) {
    const area=swimmingArea(tile,coast,species)
    assert.ok(area && area.scale>.7)
    for(let i=-16;i<=16;i++) for(let j=-16;j<=16;j++) {
      assert.ok(coast.hasWater(tile,area.dx+.028*i*area.scale,area.dy+.027*j*area.scale))
    }
  }
})

test('reduced motion is stable and all swimming, breathing and jumping poses stay in the hex',t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  t.after(()=>{
    if(previous) Object.defineProperty(globalThis,'document',previous)
    else Reflect.deleteProperty(globalThis,'document')
  })
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){
    const canvas={image:null as ImageData|null,getContext(){return {
      createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(4*width*height)}),
      putImageData:(image:ImageData)=>{canvas.image=image}
    }}}
    return canvas
  }}})
  for(const {species,tile} of waters) {
    const area=swimmingArea(tile,open,species)!
    const frames=new Set<ImageData>()
    let depth=0,displayed:ImageData|undefined
    const c={
      save(){depth++},restore(){depth--},translate(){},scale(){},
      drawImage(canvas:{image:ImageData}){displayed=canvas.image}
    } as unknown as CanvasRenderingContext2D
    function render(ms:number) {
      displayed=undefined
      drawCetaceans(c,10,20,140,104,tile,ms,species,closed,area)
      assert.equal(depth,0)
      const current=displayed as ImageData|undefined
      assert.ok(current)
      return current
    }
    drawCetaceans(c,10,20,620,460,tile,0,species,open,area)
    const preview=displayed as ImageData|undefined
    assert.ok(preview && preview.width>=620 && preview.data.some(v=>v>192))
    const frozen=preview.data.slice()
    drawCetaceans(c,10,20,620,460,tile,1600,species,open,area)
    assert.equal(displayed,preview,'preview buffer is reused')
    assert.ok(preview.data.some((v,i)=>v!==frozen[i]))
    drawCetaceans(c,10,20,620,460,tile,0,species,open,area)
    assert.deepEqual(preview.data,frozen,'reduced-motion guide restores the same visible pose')
    const still=render(0)
    assert.equal(still.width,256,'close-ups do not enlarge the map cache')
    const first=render(1)
    for(let time=1;time<=12000;time+=40) {
      const current=render(time)
      if(frames.size>1 && current===first) {
        assert.ok(time>=(species==='whale'?9800:6000),'passing animals should not loop rapidly')
        break
      }
      frames.add(current)
    }
    assert.ok(frames.size>=60)
    assert.equal(still,render(0))
    const areas=new Set<number>()
    for(const {width,height,data} of frames) {
      let opaque=0,bright=0
      for(let p=0;p<data.length/4;p++) {
        const a=data[p*4+3]
        if(a<22) continue
        const dx=Math.abs((p%width)/width-.5)
        const dy=Math.abs(Math.floor(p/width)/height-.5)
        if(2*dx+3*dy>2 || dx>.46 || dy>.46) assert.fail('Cropped or off-water pose')
        if(a>196) opaque++
        if(a>196 && data[p*4]>210) bright++
      }
      assert.ok(bright<width*height*.003,'foam and glints should remain small')
      areas.add(opaque)
    }
    assert.ok(areas.size>24,'Silhouette should change during the dive and leap')
    // Both the dark cape and the lighter flanks are legible at rest, without
    // depending on a single near-white reflection.
    let dark=0,light=0
    for(let i=0;i<still.data.length;i+=4) if(still.data[i+3]>196) {
      if(still.data[i]<64) dark++
      if(still.data[i]>136) light++
    }
    assert.ok(dark>500 && light>40)
  }
})
