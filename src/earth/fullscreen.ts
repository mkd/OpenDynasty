// SPDX-License-Identifier: AGPL-3.0-only
import { tr } from './i18n.ts'

const action=()=>document.fullscreenElement?tr('Exit fullscreen','Salir de pantalla completa'):
  tr('Enter fullscreen','Pantalla completa')
export function fullscreenAction() {
  return document.fullscreenEnabled?'<button data-fullscreen="menu">'+action()+'</button>':''
}

// Native document fullscreen keeps modal dialogs, the canvas and the
// accessibility tree together. Never trap Escape or persist this choice.
function update() {
  for(const button of document.querySelectorAll<HTMLButtonElement>('[data-fullscreen]')) {
    button.hidden=!document.fullscreenEnabled
    if(button.dataset.fullscreen==='menu') button.textContent=action()
    else {
      button.title=action()
      button.setAttribute('aria-label',action())
    }
  }
}

if(typeof document!=='undefined'&&document.fullscreenEnabled) {
  update()
  document.addEventListener('fullscreenchange',update)
  new MutationObserver(update).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
  document.addEventListener('click',async event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('[data-fullscreen]')
    if(!button)return
    event.stopImmediatePropagation()
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      const note=document.createElement('span')
      note.textContent=tr('Fullscreen is unavailable in this window.','La pantalla completa no está disponible en esta ventana.')
      note.setAttribute('role','status')
      note.className='screen-error'
      ;(button.closest('dialog')??document.body).append(note)
      setTimeout(()=>note.remove(),4500)
    }
  },true)
}
