// SPDX-License-Identifier: AGPL-3.0-only
import { term, tr } from './i18n.ts'
import { civs, techs } from './content.ts'
import { terrain,type Terrain } from './geography.ts'
import { currentRatings, designDetails } from './ratings.ts'
import { unitRatings } from './rules.ts'
import { kinds, roster } from './roster.ts'
import { drawFormation } from './models.ts'
import { illustration } from './figures.ts'
import { natureGuide } from './natureguide.ts'
import { onArt } from './atlas.ts'
import { displays,formations,prefs,writePref } from './preferences.ts'
import type { Kind,View } from './types.ts'

type Study={kind:Kind,ground:Terrain,era:number,title:string}
const choices={vanguard:'Vanguard',company:'Company',column:'Column'}
const modes={
  cinematic:['Cinematic','Painted formations keep the same appearance as they travel and zoom.'],
  sculpted:['Sculpted','Animated 3D units and modeled settlements. Drag the preview to rotate.'],
  tactical:['Tactical','Smaller figures and stronger hex lines make movement easier to plan.']
}

const studies:Study[]=[
  {kind:'settler',ground:'plains',era:0,title:'Settlers'},
  {kind:'explorer',ground:'forest',era:0,title:'Explorer'},
  {kind:'worker',ground:'plains',era:0,title:'Worker'},
  {kind:'warrior',ground:'plains',era:0,title:'Warrior'},
  {kind:'explorer',ground:'desert',era:1,title:'Camel rider'},
  {kind:'knight',ground:'hills',era:2,title:'Mounted knight'},
  {kind:'settler',ground:'desert',era:1,title:'Desert settlers'},
  {kind:'explorer',ground:'coast',era:1,title:'Coastal boat'},
  {kind:'explorer',ground:'ocean',era:2,title:'Sailing vessel'},
  ...kinds.filter(id=>!['settler','worker','explorer','warrior','knight'].includes(id)).map((kind):Study=>{
    const unit=roster[kind]
    return {kind,ground:unit.domain==='sea'?'ocean':'plains',era:techs[unit.requires]?.era??0,title:unit.name}
  }).sort((a,b)=>a.title.localeCompare(b.title)),
]
export function inspect(view:View,id:number|null,refresh:()=>void,preview3D=false) {
  const u=view.units.find(x=>x.id===id)
  const nation=civs[view.self.civ]
  const catalog=u?[{kind:u.kind,ground:terrain[u.tile],era:view.self.era,title:tr('On map · ','En el mapa · ')+term(roster[u.kind].name)},...studies]:studies
  const sheet=document.createElement('dialog')
  sheet.className='inspection'
  sheet.setAttribute('aria-label',term('Unit formations'))
  sheet.innerHTML=`<div class="between"><div><div class="kicker">${term(nation.name)} · ${term('Earth')}</div><h2>${term('Unit formations')}</h2></div>
    <div class="row"><button data-inspect="guide">${term('Nature')}</button>
    <button class="plain" aria-label="${tr('Close formations','Cerrar formaciones')}" data-inspect="close">×</button></div></div>
    <section class="unit-studies">
    <div class="exhibit"><canvas width="820" height="620" aria-label="${tr('Drag to rotate the model','Arrastra para girar el modelo')}"></canvas>
    <button aria-label="${tr('Rotate left','Girar a la izquierda')}" data-inspect="left">‹</button><button aria-label="${tr('Rotate right','Girar a la derecha')}" data-inspect="right">›</button></div>
    <div class="inspection-tools">
      <div class="between"><select aria-label="${tr('Model preview','Vista previa del modelo')}">${catalog.map((s,i)=>`<option value="${i}">${term(s.title)}</option>`).join('')}</select>
      <button data-inspect="rotate">${term('3D view')}</button><button data-inspect="march">${term('March')}</button></div>
      <small class="unit-summary"></small>
      <div class="kicker">${tr('Map style','Estilo del mapa')}</div>
      <div class="map-modes">${displays.map(id=>`<button data-display="${id}">${term(modes[id][0])}</button>`).join('')}</div>
      <small class="mode-detail"></small>
      <div class="formations">${formations.map(id=>`<button data-formation="${id}"><canvas width="240" height="164"></canvas>${term(choices[id])}</button>`).join('')}</div>
      <small>${tr('Style and formation change the appearance of your army on this device.','El estilo y la formación cambian el aspecto de tus tropas en este dispositivo.')}</small>
    </div></section>
    <section class="nature-guide" hidden></section>`
  document.body.append(sheet)
  const hero=sheet.querySelector('canvas')!,select=sheet.querySelector('select')!
  const reduce=prefs.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches
  const stop=new AbortController()
  const panel=sheet.querySelector<HTMLElement>('.nature-guide')!
  const units=sheet.querySelector<HTMLElement>('.unit-studies')!
  let guide:ReturnType<typeof natureGuide>|undefined
  let orbit=preview3D||prefs.display==='sculpted'
  let angle=0,walk=false,drag=0,last=-500,frame=0
  function model(canvas:HTMLCanvasElement,variant:typeof prefs.formation,time:number,yaw:number) {
    const c=canvas.getContext('2d')!,{kind,ground,era}=catalog[+select.value]
    const w=canvas.width,h=canvas.height
    c.clearRect(0,0,w,h)
    const modeling=canvas===hero?orbit:prefs.display==='sculpted'
    const size=canvas===hero?h*1.32:h*(prefs.display==='tactical'?.89:1.14)
    if(!modeling && illustration(c,w*.5,h*.55,size,kind,era,ground,variant)) return
    drawFormation(c,w*.5,h*.52,h*1.08,kind,nation.color,era,ground,time,walk,1,yaw,nation.style,variant,+select.value===0?u:undefined)
  }
  function paint(time:number) {model(hero,prefs.formation,time,angle)}
  function show() {
    if(!panel.hidden) return guide?.show()
    for(const button of sheet.querySelectorAll<HTMLButtonElement>('[data-formation]')) {
      const variant=formations.find(f=>f===button.dataset.formation)!
      button.setAttribute('aria-pressed',String(variant===prefs.formation))
      model(button.querySelector('canvas')!,variant,0,0)
    }
    for(const button of sheet.querySelectorAll<HTMLButtonElement>('[data-display]'))
      button.setAttribute('aria-pressed',String(button.dataset.display===prefs.display))
    sheet.querySelector('.mode-detail')!.textContent=term(modes[prefs.display][1])
    sheet.querySelector('[data-inspect="rotate"]')!.textContent=term(orbit?'Portrait':'3D view')
    sheet.querySelector('[data-inspect="march"]')!.textContent=term(walk?'Stand still':'March')
    const study=catalog[+select.value], entry=roster[study.kind]
    sheet.dataset.ground=study.ground
    sheet.querySelector('.unit-summary')!.textContent=term(techs[entry.requires]?.name??'Available at start')+
      ' · '+entry.cost+' '+term('production')+' · '+designDetails(study.kind,
        u&&+select.value===0?currentRatings(view,u):unitRatings(study.kind,view.self))
    paint(0)
  }
  function animate(t:number) {
    if(!sheet.open) return
    if(!panel.hidden) {
      if(!reduce) guide?.animate(t)
    } else if(orbit&&(walk||!reduce)&&t-last>(walk?50:85)) {paint(t);last=t}
    frame=requestAnimationFrame(animate)
  }
  hero.onpointerdown=e=>{hero.setPointerCapture(e.pointerId);drag=e.clientX}
  hero.onpointermove=e=>{
    if(!hero.hasPointerCapture(e.pointerId)) return
    if(!orbit) {orbit=true;show()}
    angle+=(e.clientX-drag)*.023;drag=e.clientX;paint(reduce && !walk?0:performance.now())
  }
  select.onchange=show
  sheet.onclick=e=>{
    const button=(e.target as Element).closest('button')
    if(!button) return
    const action=button.dataset.inspect
    if(action==='close') return sheet.close()
    if(action==='guide') {
      guide??=natureGuide(panel,refresh)
      panel.hidden=!panel.hidden
      units.hidden=!panel.hidden
      const title=term(panel.hidden?'Unit formations':'Nature')
      sheet.querySelector('h2')!.textContent=title
      sheet.setAttribute('aria-label',title)
      button.textContent=term(panel.hidden?'Nature':'Units')
      sheet.querySelector('[data-inspect="close"]')!.setAttribute('aria-label',panel.hidden?tr('Close formations','Cerrar formaciones'):tr('Close nature','Cerrar naturaleza'))
      sheet.scrollTop=0
      return show()
    }
    if(action==='left'||action==='right') {orbit=true;angle+=action==='left'?-.52:.52}
    if(action==='march') {orbit=true;walk=!walk}
    if(action==='rotate') {orbit=!orbit;walk=false}
    const display=displays.find(f=>f===button.dataset.display)
    if(display) {
      prefs.display=display;writePref('display',display)
      orbit=display==='sculpted';walk=false;angle=0
      refresh()
    }
    const choice=formations.find(f=>f===button.dataset.formation)
    if(choice) {prefs.formation=choice;writePref('formation',choice);refresh()}
    show()
  }
  onArt(show,stop.signal)
  sheet.onclose=()=>{stop.abort();cancelAnimationFrame(frame);sheet.remove()}
  show();sheet.showModal();frame=requestAnimationFrame(animate)
}
