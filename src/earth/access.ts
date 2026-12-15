// SPDX-License-Identifier: AGPL-3.0-only
import './access.css'
import { language, setLanguage, tr } from './i18n.ts'
import { prefs, readPref, writePref } from './preferences.ts'

const sizes=[100,115,130,150,200]
const stored=Number(readPref('textScale'))
let scale=sizes.includes(stored)?stored:100
let large=readPref('largeTargets')==='true'

export function applyDisplay() {
  const root=document.documentElement
  root.lang=language()
  root.toggleAttribute('data-quiet',prefs.reduceMotion)
  root.toggleAttribute('data-contrast',prefs.contrast)
  root.toggleAttribute('data-large',large)
  root.toggleAttribute('data-scale',scale!==100)
  root.style.setProperty('--read-scale',String(scale/100))
}

export const accessTitle=()=>tr('Language and accessibility','Idioma y accesibilidad')
export function accessSettings() {
  const check=(id:string,label:string,on:boolean)=>
    '<label>'+label+'<input type="checkbox" data-display="'+id+'" '+(on?'checked':'')+'></label>'
  return `<div class="reading-settings">
    <label>${tr('Language','Idioma')}<select data-display="language">
      <option lang="en" value="en">English</option>
      <option lang="es" value="es" ${language()==='es'?'selected':''}>Español</option></select></label>
    <label>${tr('Text scale','Tamaño de texto')}<select data-display="textScale">
      ${sizes.map(n=>'<option value="'+n+'" '+(n===scale?'selected':'')+'>'+n+'%</option>').join('')}</select></label>
    ${check('largeTargets',tr('Larger touch targets','Controles táctiles grandes'),large)}
    ${check('contrast',tr('High contrast and crests','Alto contraste y emblemas'),prefs.contrast)}
    ${check('reduceMotion',tr('Reduce motion','Reducir movimiento'),prefs.reduceMotion)}
    ${check('captions',tr('Keep captions on screen','Mantener subtítulos en pantalla'),readPref('captions')!=='false')}
    <small>${tr('Saved on this device. Press M for map keys, R for research and U for units.',
      'Se guarda en este dispositivo. Pulsa M para el mapa, R para investigar y U para las unidades.')}</small></div>`
}
export function displayControls(refresh:()=>void) {
  applyDisplay()
  document.addEventListener('change',e=>{
    const field=e.target
    if(!(field instanceof HTMLInputElement||field instanceof HTMLSelectElement)) return
    const name=field.dataset.display
    if(!name) return
    if(name==='language') {
      setLanguage(field.value==='es'?'es':'en')
    } else if(name==='textScale'&&sizes.includes(+field.value)) {
      scale=+field.value
      writePref(name,field.value)
    } else if(field instanceof HTMLInputElement) {
      if(name==='largeTargets') large=field.checked
      else if(name==='contrast'||name==='reduceMotion') prefs[name]=field.checked
      else if(name!=='captions') return
      writePref(name,String(field.checked))
    }
    applyDisplay()
    refresh()
    document.querySelector<HTMLElement>('[data-display="'+name+'"]')?.focus()
  })
}
