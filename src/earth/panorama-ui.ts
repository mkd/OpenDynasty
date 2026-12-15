// SPDX-License-Identifier: AGPL-3.0-only
import './panorama.css'
import { tr } from './i18n.ts'
import { civicSummary, galleryPage, landscapes, type Landscape } from './panorama.ts'
import type { View } from './types.ts'

type Jump='population'|'district'|'garrison'|'catalogue'
type Focus={id:number,view:View,visit:(part:Jump)=>void}
let popup:HTMLDialogElement|undefined
let focus:Focus|undefined
let age=0,site:Landscape='age'

function render() {
  const panel=popup!
  const city=focus?.view.cities.find(c=>c.id===focus!.id&&c.owner===focus!.view.me)
  if(focus&&!city) return closePanorama()
  const key=panel.querySelector<HTMLElement>(':focus')?.getAttribute('data-jump')
  const last=panel.scrollTop
  panel.innerHTML=`<button class="pv-x" type="button" aria-label="${tr('Close panorama','Cerrar panorámica')}" autofocus>×</button>`+
    (focus&&city?civicSummary(focus.view,city):galleryPage(site,age))
  const frame=panel.querySelector('img')!
  frame.onerror=()=>{
    if(!frame.isConnected)return
    frame.hidden=true
    const note=document.createElement('span')
    note.textContent=tr('Illustration unavailable','Ilustración no disponible')
    panel.querySelector('.pv-head')!.append(note)
  }
  panel.scrollTop=last
  if(key) panel.querySelector<HTMLElement>('[data-jump="'+key+'"]')?.focus({preventScroll:true})
}
function open() {
  if(!popup){
    const panel=popup=document.createElement('dialog')
    panel.className='panorama'
    panel.setAttribute('aria-labelledby','pv-title')
    panel.addEventListener('close',()=>{if(!panel.open){focus=undefined;panel.replaceChildren()}})
    panel.addEventListener('click',e=>{
      if(!(e.target instanceof Element)) return
      e.stopPropagation()
      const button=e.target.closest('button')
      if(!button) return
      const {jump,age:choice,site:place}=button.dataset
      if(jump&&focus) {
        const {visit}=focus
        closePanorama()
        return visit(jump as Jump)
      }
      if(button.classList.contains('pv-x')) return closePanorama()
      if(focus) return
      if(choice!==undefined) age=+choice
      if(place) site=place as Landscape
      render()
      panel.querySelector<HTMLElement>(choice!==undefined?'[data-age="'+age+'"]':'[data-site="'+site+'"]')?.focus({preventScroll:true})
    })
    panel.addEventListener('keydown',e=>{
      if(focus||e.altKey||e.ctrlKey||e.metaKey) return
      const offset=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
      if(!offset) return
      e.preventDefault()
      if((e.target as HTMLElement)?.dataset?.site){
        site=landscapes[(landscapes.indexOf(site)+offset+landscapes.length)%landscapes.length]
        panel.querySelector<HTMLElement>('[data-site="'+site+'"]')?.click()
      }else panel.querySelector<HTMLElement>('[data-age="'+((age+offset+8)%8)+'"]')?.click()
    })
    document.body.append(panel)
  }
  render()
  if(!popup.open)popup.showModal()
  popup.scrollTop=0
}
export function openPanorama(view:View,id:number,visit:Focus['visit']){
  focus={view,id,visit}
  open()
}
export function openGallery(start=0) {
  focus=undefined
  age=start
  site='age'
  open()
}
export function refreshPanorama(view:View) {
  if(!popup?.open||!focus) return
  focus.view=view
  render()
}
export function closePanorama() {
  popup?.close()
  focus=undefined
}

