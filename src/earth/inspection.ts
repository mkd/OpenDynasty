// SPDX-License-Identifier: AGPL-3.0-only
import { civs } from './content.ts'
import { terrain,type Terrain } from './geography.ts'
import { drawFormation } from './models.ts'
import { formations,prefs,writePref } from './preferences.ts'
import type { Kind,View } from './types.ts'

type Study={kind:Kind,ground:Terrain,era:number,title:string}
const choices={vanguard:'Vanguard',company:'Company',column:'Column'}
const roles={warrior:'Warrior',explorer:'Explorer',worker:'Worker',settler:'Settler'}
const studies:Study[]=[
  {kind:'settler',ground:'plains',era:0,title:'Settlers'},
  {kind:'explorer',ground:'forest',era:0,title:'Explorer'},
  {kind:'worker',ground:'plains',era:0,title:'Worker'},
  {kind:'warrior',ground:'plains',era:0,title:'Warrior'},
  {kind:'explorer',ground:'desert',era:1,title:'Camel rider'},
  {kind:'warrior',ground:'hills',era:2,title:'Mounted knight'},
  {kind:'explorer',ground:'coast',era:1,title:'Sailing vessel'},
]
export function inspect(view:View,id:number|null,refresh:()=>void) {
  const u=view.units.find(x=>x.id===id)
  const nation=civs[view.self.civ]
  const catalog=u?[{kind:u.kind,ground:terrain[u.tile],era:view.self.era,title:'On map · '+roles[u.kind]},...studies]:studies
  const sheet=document.createElement('dialog')
  sheet.className='inspection'
  sheet.setAttribute('aria-label','Unit formations')
  sheet.innerHTML=`<div class="between"><div><div class="kicker">${nation.name} · Unit studies</div><h2>Unit formations</h2></div>
    <button class="plain" aria-label="Close formations" data-inspect="close">×</button></div>
    <div class="exhibit"><canvas width="680" height="540" aria-label="Drag to rotate the model"></canvas>
    <button aria-label="Rotate left" data-inspect="left">‹</button><button aria-label="Rotate right" data-inspect="right">›</button></div>
    <div class="inspection-tools">
      <div class="between"><select aria-label="Model preview">${catalog.map((s,i)=>`<option value="${i}">${s.title}</option>`).join('')}</select>
      <button data-inspect="march">March</button></div>
      <div class="formations">${formations.map(id=>`<button data-formation="${id}"><canvas width="240" height="164"></canvas>${choices[id]}</button>`).join('')}</div>
      <small>Drag to rotate. Choose a formation to change how your units appear on this device. The number of units in play stays the same.</small>
    </div>`
  document.body.append(sheet)
  const hero=sheet.querySelector('canvas')!,select=sheet.querySelector('select')!
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let angle=0,walk=false,drag=0,last=-500,frame=0
  function model(canvas:HTMLCanvasElement,variant:typeof prefs.formation,time:number,yaw:number) {
    const c=canvas.getContext('2d')!,{kind,ground,era}=catalog[+select.value]
    const w=canvas.width,h=canvas.height
    c.clearRect(0,0,w,h)
    drawFormation(c,w*.5,h*.52,h*1.08,kind,nation.color,era,ground,time,walk,1,yaw,nation.style,variant)
  }
  function paint(time:number) {model(hero,prefs.formation,time,angle)}
  function show() {
    for(const button of sheet.querySelectorAll<HTMLButtonElement>('[data-formation]')) {
      const variant=formations.find(f=>f===button.dataset.formation)!
      button.setAttribute('aria-pressed',String(variant===prefs.formation))
      model(button.querySelector('canvas')!,variant,0,0)
    }
    sheet.dataset.ground=catalog[+select.value].ground
    paint(0)
  }
  function animate(t:number) {
    if(!sheet.open) return
    if((walk||!reduce.matches)&&t-last>(walk?50:200)) {paint(t);last=t}
    frame=requestAnimationFrame(animate)
  }
  hero.onpointerdown=e=>{hero.setPointerCapture(e.pointerId);drag=e.clientX}
  hero.onpointermove=e=>{
    if(!hero.hasPointerCapture(e.pointerId)) return
    angle+=(e.clientX-drag)*.023;drag=e.clientX;paint(performance.now())
  }
  select.onchange=show
  sheet.onclick=e=>{
    const button=(e.target as Element).closest('button')
    if(!button) return
    const action=button.dataset.inspect
    if(action==='close') return sheet.close()
    if(action==='left'||action==='right') angle+=action==='left'?-.52:.52
    if(action==='march') {walk=!walk;button.textContent=walk?'Stand still':'March'}
    const choice=formations.find(f=>f===button.dataset.formation)
    if(choice) {prefs.formation=choice;writePref('formation',choice);refresh()}
    show()
  }
  sheet.onclose=()=>{cancelAnimationFrame(frame);sheet.remove()}
  show();sheet.showModal();frame=requestAnimationFrame(animate)
}
