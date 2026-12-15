// SPDX-License-Identifier: AGPL-3.0-only
// World decoration. Neither the order engine nor a save needs animal state.
import { term,tr } from './i18n.ts'
import { stamp } from './atlas.ts'
import { contact } from './figures.ts'
import type { Animal } from './habitats.ts'

export const landAnimals={
  elephant:'Elephant', zebra:'Zebra', tiger:'Tiger', kangaroo:'Red kangaroo',
  bison:'American bison', bear:'Brown bear', fox:'Red fox', boar:'Wild boar',
  ibex:'Ibex', llama:'Llama', polar:'Polar bear', yak:'Yak'
}
export const oceanAnimals={whale:'Humpback whale',dolphins:'Bottlenose dolphins'}
export const fishes={sardines:'Sardines',tuna:'Yellowfin tuna',butterflyfish:'Butterflyfish',
  salmon:'Salmon',perch:'Lake perch'}
export const trees={
  birch:'Silver birch',maple:'Autumn maple',fir:'Fir',willow:'Weeping willow',acacia:'Umbrella acacia',
  baobab:'Baobab',cedar:'Cedar',mangrove:'Mangrove',blossom:'Cherry blossom'
}
export type Mammal=keyof typeof landAnimals
export type Swimmer=keyof typeof oceanAnimals
const names:Record<Animal,string>={...landAnimals,...oceanAnimals}
// Atlas cells vary in aspect. Frame each species by its body length
// rather than scaling a fox and an elephant into equally large stickers.
const lengths:Record<Mammal,number>={
  elephant:.185,zebra:.108,tiger:.101,kangaroo:.093,bison:.123,bear:.104,
  fox:.044,boar:.063,ibex:.071,llama:.1,polar:.124,yak:.11
}
export function animalSize(width:number,id:Mammal) {
  return 12+width*lengths[id]
}

export function paintAnimal(c:CanvasRenderingContext2D,x:number,y:number,w:number,tile:number,
  id:Mammal,water:{hasWater(tile:number,dx:number,dy:number):boolean}) {
  const size=animalSize(w,id)
  const feet=water.hasWater(tile,0,.18)?0:.14
  const hash=Math.imul(tile+7,0x9e3779b1)>>>0
  c.save()
  c.translate(x,y+Math.min(feet*w*.74,size*.32))
  // Vary the animals' headings without changing their shape or footing.
  c.scale(hash&16?1:-1,1)
  c.imageSmoothingQuality='high'
  contact(c,0,-.045*size,size*1.03,.22)
  stamp(c,'fauna',id,0,0,size,size*.94)
  c.restore()
}

export function wildlifeNote(id:Animal) {
  return `<div class="resource-row"><div><div class="resource-label"><b>${term(names[id])}</b><span>${tr('Wildlife','Fauna')}</span></div>
    <small>${tr('Wildlife has no effect on city yields.','La fauna no afecta al rendimiento de las ciudades.')}</small></div></div>`
}
