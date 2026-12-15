// SPDX-License-Identifier: AGPL-3.0-only
import './access.css'
import { language, setLanguage, tr } from './i18n.ts'
import { prefs, qualities, readPref, writePref } from './preferences.ts'

const sizes=[100,115,130,150,200]
const stored=Number(readPref('textScale'))
let scale=sizes.includes(stored)?stored:100
let large=readPref('largeTargets')==='true'

export function applyDisplay() {
  const root=document.documentElement
  root.lang=language()
  translateShell()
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
    <label>${tr('Graphics','Gráficos')}<select data-display="graphics">
      ${qualities.map((q,i)=>'<option value="'+q+'" '+(prefs.graphics===q?'selected':'')+'>'+
        [tr('Low','Bajos'),tr('Automatic','Automáticos'),tr('Ultra','Ultra')][i]+'</option>').join('')}</select></label>
    ${check('dayNight',tr('Day and night','Día y noche'),prefs.dayNight)}
    ${check('largeTargets',tr('Larger touch targets','Controles táctiles grandes'),large)}
    ${check('contrast',tr('High contrast and crests','Alto contraste y emblemas'),prefs.contrast)}
    ${check('reduceMotion',tr('Reduce motion','Reducir movimiento'),prefs.reduceMotion)}
    ${check('captions',tr('Event captions','Subtítulos de eventos'),readPref('captions')!=='false')}
    ${check('persistentCaptions',tr('Keep captions on screen','Mantener subtítulos en pantalla'),readPref('persistentCaptions')==='true')}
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
    } else if(name==='graphics') {
      const quality=qualities.find(q=>q===field.value)
      if(!quality) return
      prefs.graphics=quality
      writePref(name,quality)
    } else if(name==='textScale'&&sizes.includes(+field.value)) {
      scale=+field.value
      writePref(name,field.value)
    } else if(field instanceof HTMLInputElement) {
      if(name==='largeTargets') large=field.checked
      else if(name==='contrast'||name==='reduceMotion'||name==='dayNight') prefs[name]=field.checked
      else if(name==='persistentCaptions'&&field.checked) writePref('captions','true')
      else if(name==='captions'&&!field.checked) writePref('persistentCaptions','false')
      else if(name!=='captions'&&name!=='persistentCaptions') return
      writePref(name,String(field.checked))
    }
    applyDisplay()
    refresh()
    document.querySelector<HTMLElement>('[data-display="'+name+'"]')?.focus()
  })
}

// Static shell elements survive a mid-turn switch. Dynamic controls use the
// same vocabulary when their own render functions run.
export function translateShell() {
  const name=(selector:string,en:string,es:string)=>{
    const node=document.querySelector<HTMLElement>(selector)!
    node.setAttribute('aria-label',tr(en,es))
    if(node.hasAttribute('title')) node.title=tr(en,es)
  }
  name('.brand','OpenDynasty menu','Menú de OpenDynasty')
  const overview=document.querySelector('#overview')!
  overview.textContent=overview.getAttribute('aria-expanded')==='true'?tr('Hide world map','Ocultar mapa mundial'):tr('World map','Mapa mundial')
  name('#mini','World overview, select a location to center','Mapa mundial, selecciona una ubicación para centrarla')
  name('#sound','Music and sounds','Música y sonidos')
  name('#menu','Game menu','Menú del juego')
  name('#resources','Empire income','Ingresos del imperio')
  name('#tabs','Council','Consejo')
  name('#details','Selection','Selección')
  name('#hex-controls','Map keys','Teclas del mapa')
  name('.neighbors','Six neighbors','Seis vecinos')
  name('#modal [data-do=close]','Close','Cerrar')
  name('header [data-do=help]','How to play','Cómo jugar')
  name('#navigation [data-do=in]','Zoom in','Acercar')
  name('#navigation [data-do=out]','Zoom out','Alejar')
  document.querySelector('#save')!.textContent=tr('Save game','Guardar partida')
  document.querySelector('#register')!.textContent=tr('Create account','Crear cuenta')
  document.querySelector('#navigation [data-do=center]')!.textContent=tr('Center','Centrar')
  document.querySelector('#mapstyle')!.lastChild!.textContent=tr(' Map style',' Estilo del mapa')
  document.querySelector('#map-instructions')!.textContent=tr(
    'M for map keys. Q W, A D and Z X move the cursor. Shift + arrows pan. Home returns to your selection. Enter confirms. Escape cancels.',
    'M activa las teclas del mapa. Q W, A D y Z X mueven el cursor. Mayús + flechas desplazan el mapa. Inicio vuelve a tu selección. Intro confirma y Esc cancela.')
}
