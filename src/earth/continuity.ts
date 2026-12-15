// SPDX-License-Identifier: AGPL-3.0-only
import type { Command, View } from './types.ts'
import { tr,term } from './i18n.ts'
import { roster } from './roster.ts'

// Numeric action indices can point to a different unit or treaty after a poll.
// Keep the command itself as the identity of a focused order.
function identity(node:HTMLElement,actions:Command[]) {
  if(node.dataset.action!==undefined) return JSON.stringify(actions[Number(node.dataset.action)])
  if(node.id) return '#'+node.id
  if(node.tagName==='SUMMARY') return 'summary:'+sectionKey(node.closest('details')!)
  if(node.dataset.do==='economy') return 'economy:'+node.title
  return JSON.stringify(node.dataset)
}
const sectionKey=(section:HTMLDetailsElement)=>section.dataset.section||section.id||section.className||'plan'

export function restoreInput(field:HTMLInputElement) {
  const {selectionStart,selectionEnd,selectionDirection,scrollLeft}=field
  return ()=>{
    field.focus({preventScroll:true})
    if(selectionStart!==null && selectionEnd!==null)
      field.setSelectionRange(selectionStart,selectionEnd,selectionDirection??'none')
    field.scrollLeft=scrollLeft
  }
}

// Capture the pieces that the renderer replaces. A native modal, the map
// and the persistent bar controls own their own focus.
export function rememberPanel(details:HTMLElement,actions:Command[]) {
  const states=new Map([...details.querySelectorAll('details')].map(d=>[sectionKey(d),d.open]))
  const y=details.scrollTop
  const draft=details.querySelector<HTMLInputElement>('#found-name')
  const active=document.activeElement as HTMLElement|null
  const group=active?.closest<HTMLElement>('#details,#tabs,#footer,#resources,#date,#report')
  const key=active&&group?identity(active,actions):undefined
  const editing=draft && active===draft ? restoreInput(draft) : undefined
  return (next:Command[])=>{
    for(const section of details.querySelectorAll('details')) {
      const open=states.get(sectionKey(section))
      if(open!==undefined) section.open=open
    }
    const field=details.querySelector<HTMLInputElement>('#found-name')
    if(draft && field && field.dataset.unit===draft.dataset.unit && draft!==field) {
      field.replaceWith(draft)
      editing?.()
    }
    if(group && key && !active?.isConnected) {
      const controls=[...group.querySelectorAll<HTMLElement>('button:enabled,input:enabled,summary,select:enabled')]
      controls.find(node=>identity(node,next)===key)?.focus({preventScroll:true})
    }
    details.scrollTop=y
  }
}

export function selectionLost(previous:View,next:View,tile:number,id:number|null) {
  if(next.winner!==null || previous.me!==next.me) return
  const old=previous.units.find(u=>u.owner===previous.me && u.id===id)
  if(old && !next.units.some(u=>u.owner===next.me && u.id===id))
    return tr('Your ','Tu unidad ')+term(roster[old.kind].name)+tr(' is no longer available.',' ya no está disponible.')
  if(id!==null) return
  const city=previous.cities.find(c=>c.owner===previous.me && c.tile===tile)
  if(city && !next.cities.some(c=>c.owner===next.me && c.id===city.id))
    return city.name+tr(' is no longer under your control.',' ya no está bajo tu control.')
}
