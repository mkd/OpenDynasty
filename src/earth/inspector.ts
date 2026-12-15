// SPDX-License-Identifier: AGPL-3.0-only
import { tr } from './i18n.ts'
import { readPref, writePref } from './preferences.ts'

type Size='compact'|'half'|'full'

// The inspector has no effect on a world's saved state. Desktop pinning is a
// device preference. The amount of detail shown is local to this session.
export function inspector(game:HTMLElement) {
  const panel=game.querySelector<HTMLElement>('#panel')!
  const bar=game.querySelector<HTMLElement>('#inspector-bar')!
  const toggle=game.querySelector<HTMLButtonElement>('#panel-toggle')!
  const pin=game.querySelector<HTMLButtonElement>('#panel-pin')!
  const size=game.querySelector<HTMLButtonElement>('#sheet-size')!
  const summary=game.querySelector<HTMLElement>('#selection-label')!
  const stacked=window.matchMedia('(max-width:760px) and (orientation:portrait)')
  let current:Size='half'
  function setSize(next:Size) {
    current=next
    game.dataset.size=current
    const hide=next==='compact'
    toggle.title=hide?tr('Show inspector','Mostrar panel'):tr('Hide inspector','Ocultar panel')
    toggle.setAttribute('aria-label',toggle.title)
    toggle.setAttribute('aria-expanded',String(!hide))
    size.setAttribute('aria-label',next==='full'?tr('Reduce inspector','Reducir panel'):tr('Enlarge inspector','Ampliar panel'))
  }
  function dock(value:boolean) {
    game.classList.toggle('floating',!value)
    pin.setAttribute('aria-pressed',String(value))
    pin.setAttribute('aria-label',tr('Pin inspector','Fijar panel'))
    pin.title=value?tr('Float over the map','Superponer al mapa'):tr('Pin beside the map','Fijar junto al mapa')
  }
  dock(readPref('dock')!=='false')
  pin.onclick=()=>{
    const value=game.classList.contains('floating')
    dock(value)
    writePref('dock',String(value))
  }
  toggle.onclick=()=>setSize(current==='compact'?'half':'compact')
  size.onclick=()=>setSize(current==='half'?'full':'half')
  // Restrict swipes to the rail. The list, map pan and two-tap travel
  // confirmation keep their own touch behaviors.
  let start:{id:number,y:number}|undefined
  bar.onpointerdown=e=>{
    if(!stacked.matches || e.pointerType==='mouse' || !e.isPrimary) return
    start={id:e.pointerId,y:e.clientY}
  }
  bar.onpointercancel=()=>{start=undefined}
  bar.onpointerup=e=>{
    if(!start || e.pointerId!==start.id) return
    const delta=e.clientY-start.y
    start=undefined
    if(Math.abs(delta)<28) return
    // A drag beginning on a button can still synthesize a click.
    const swallow=(e:MouseEvent)=>{e.preventDefault();e.stopPropagation()}
    bar.addEventListener('click',swallow,{capture:true,once:true})
    window.setTimeout(()=>bar.removeEventListener('click',swallow,true),350)
    if(delta>0) setSize(current==='full'?'half':'compact')
    else setSize(current==='compact'?'half':'full')
  }
  return {
    describe(label:string) {
      summary.textContent=label
      panel.setAttribute('aria-label',tr('Inspector · ','Panel · ')+label)
      // Controls outlive an in-game language change.
      setSize(current)
      dock(!game.classList.contains('floating'))
    },
    reveal() { if(current==='compact') setSize('half') },
    reset() { setSize('half') }
  }
}
