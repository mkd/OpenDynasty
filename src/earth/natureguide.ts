// SPDX-License-Identifier: AGPL-3.0-only
// A close look at the same art, fish and swimming models used on the board.
// No world state is needed, so this never reveals unexplored hexes.
import { term, tr } from './i18n.ts'
import { stamp } from './atlas.ts'
import { drawCetaceans } from './cetaceans.ts'
import { contact } from './figures.ts'
import { CHUNK, Landscape } from './paint.ts'
import { densities, prefs, writePref } from './preferences.ts'
import { drawShoal, type Shoal } from './shoals.ts'
import { fishes, landAnimals, oceanAnimals, trees } from './wildlife.ts'

const groups=[
  {name:'Sea life',entries:Object.entries({...oceanAnimals,...fishes})},
  {name:'Land animals',entries:Object.entries(landAnimals)},
  {name:'Trees',entries:Object.entries(trees)}
]
const densityTitles={quiet:'Quiet',natural:'Natural',abundant:'Abundant'}
const explanations=[
  'Fish provide food after Sailing. Whales and dolphins are wildlife.',
  'Look for wild animals on open hexes. They move out of sight when a unit arrives.',
  'Tree varieties change with the climate, terrain and nearby water.'
]
const deepWater={hasWater:()=>true}
const empty=new Set<number>()

export function natureGuide(panel:HTMLElement,refresh:()=>void) {
  panel.innerHTML=`<div class="nature-scene"><canvas width="920" height="460"></canvas>
      <button aria-label="${tr('Previous species','Especie anterior')}" data-step="-1">‹</button>
      <button aria-label="${tr('Next species','Especie siguiente')}" data-step="1">›</button></div>
    <div class="inspection-tools">
      <div class="map-modes" role="group" aria-label="${tr('Nature collection','Colección de naturaleza')}">
        ${groups.map((group,i)=>`<button data-collection="${i}">${term(group.name)}</button>`).join('')}
      </div>
      <div class="between"><select aria-label="${tr('Species','Especie')}"></select><small class="page-count"></small></div>
      <small class="nature-detail"></small>
      <div class="kicker">${tr('Wildlife density','Densidad de fauna')}</div>
      <div class="map-modes" role="group" aria-label="${tr('Wildlife density','Densidad de fauna')}">
        ${densities.map(id=>`<button data-density="${id}">${term(densityTitles[id])}</button>`).join('')}
      </div>
      <small>${tr('Changes wildlife sightings on this device. Resources and city yields stay the same.','Ajusta la presencia de animales en este dispositivo sin cambiar los recursos ni el rendimiento de las ciudades.')}</small>
    </div>`
  const scene=panel.querySelector('canvas')!, select=panel.querySelector('select')!
  const c=scene.getContext('2d')!,w=scene.width,h=scene.height
  let ocean:Landscape|undefined
  let group=0,last=-100
  const positions=groups.map(()=>0)
  function paint(time:number) {
    const [key]=groups[group].entries[positions[group]]
    c.clearRect(0,0,w,h)
    if(group===0) {
      // A deep Pacific patch with its own moving reflections.
      ocean??=new Landscape()
      const unit=w/CHUNK
      c.drawImage(ocean.chunk(60,190),0,0,w,w*.74)
      ocean.animate(c,time,60,190,unit,unit*.74,w,h,empty)
      const width=h*1.35
      if(key==='whale'||key==='dolphins')
        drawCetaceans(c,w*.5,h*.5,width,h,0,time,key,deepWater)
      else drawShoal(c,w*.5,h*.5,width*1.1,h*1.15,0,time,undefined,key as Shoal)
    } else {
      const tree=group===2
      contact(c,w*.5,h*.87,h*(tree?.68:.84),.19)
      c.imageSmoothingQuality='high'
      stamp(c,tree?'trees':'fauna',key,w*.5,h*.91,w*.68,h*.82)
    }
  }
  function show() {
    const items=groups[group].entries,pos=positions[group]
    panel.dataset.collection=String(group)
    select.innerHTML=items.map(([key,name])=>`<option value="${key}">${term(name)}</option>`).join('')
    select.selectedIndex=pos
    scene.setAttribute('aria-label',term(items[pos][1]))
    panel.querySelector('.page-count')!.textContent=`${pos+1} / ${items.length}`
    panel.querySelector('.nature-detail')!.textContent=term(explanations[group])
    for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-collection]'))
      button.setAttribute('aria-pressed',String(Number(button.dataset.collection)===group))
    for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-density]'))
      button.setAttribute('aria-pressed',String(button.dataset.density===prefs.wildlife))
    paint(0)
  }
  select.onchange=()=>{positions[group]=select.selectedIndex;show()}
  panel.onclick=e=>{
    e.stopPropagation()
    const button=(e.target as Element).closest('button')
    if(!button) return
    const {collection,step,density}=button.dataset
    if(collection!==undefined) group=Number(collection)
    if(step) {
      const n=groups[group].entries.length
      positions[group]=(positions[group]+Number(step)+n)%n
    }
    const choice=densities.find(d=>d===density)
    if(choice) {
      prefs.wildlife=choice
      writePref('wildlife',choice)
      refresh()
    }
    show()
  }
  return {
    show,
    animate(t:number) {
      if(group===0 && t-last>=50) {paint(t);last=t}
    }
  }
}
