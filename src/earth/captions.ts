// SPDX-License-Identifier: AGPL-3.0-only
import { ageCrest } from './age-crest.ts'
import { tr } from './i18n.ts'
import { cueTitle, motifs, type Announcement, type Milestone } from './milestones.ts'
import { prefs, readPref, writePref } from './preferences.ts'

export const captionsEnabled=()=>readPref('captions')!=='false'
const persistent=()=>readPref('persistentCaptions')==='true'
let timer:number|undefined
let strip:HTMLElement|undefined

export function clearCaption() {
  window.clearTimeout(timer)
  strip?.remove()
  strip=undefined
}

export function toggleCaptions(button:HTMLElement) {
  const enabled=!captionsEnabled()
  writePref('captions',String(enabled))
  button.setAttribute('aria-pressed',String(enabled))
  if(!enabled) {writePref('persistentCaptions','false');clearCaption()}
}

export function captionControls() {
  const choices=Object.keys(motifs) as Milestone[]
  return `<button data-do="sound-captions" aria-pressed="${captionsEnabled()}">${tr('Event captions','Subtítulos de eventos')}</button>
    <div class="row sound-tests"><select id="event-motif" aria-label="${tr('Event motif','Motivo musical')}">
      ${choices.map(cue=>`<option value="${cue}">${cueTitle(cue)}</option>`).join('')}
    </select><button id="preview-motif" data-preview="${choices[0]}">${tr('Preview event','Escuchar evento')}</button></div>`
}

export function showCaption(event:Announcement) {
  clearCaption()
  if(!captionsEnabled()) return
  const dialog=document.querySelector('dialog[open]')
  const host=dialog??document.getElementById('report')
  if(!host) return
  const caption=document.createElement('div')
  caption.className='event-caption'+(prefs.reduceMotion?'':' animate-caption')
  caption.dataset.cue=event.cue
  if(event.age) caption.innerHTML=ageCrest(event.age)
  // The main report already has a polite live region. An active modal
  // takes over that role while it makes the board inert.
  if(dialog) caption.setAttribute('role','status')
  const title=document.createElement('strong')
  title.textContent=event.title
  caption.append(title)
  if(event.detail && (event.age||dialog||!host.textContent?.includes(event.detail))) {
    const body=document.createElement('span')
    body.textContent=event.detail
    caption.append(body)
  }
  host.append(caption)
  strip=caption
  if(!persistent()) {
    timer=window.setTimeout(clearCaption,6500)
    return
  }
  const dismiss=document.createElement('button')
  dismiss.type='button'
  dismiss.textContent=tr('Dismiss caption','Cerrar subtítulo')
  dismiss.onclick=clearCaption
  caption.classList.add('pinned-caption')
  caption.append(dismiss)
  // Modal announcements move back to the board when the dialog closes.
  dialog?.addEventListener('close',()=>{
    if(strip===caption) document.getElementById('report')?.append(caption)
  },{once:true})
}

export function refreshCaption() {
  if(!strip) return
  if(!captionsEnabled()||persistent()!==strip.classList.contains('pinned-caption')) {
    clearCaption()
    return
  }
  // The main report is replaced on a new order or dismissal. Preserve the
  // separate caption without repeating the cue or changing its text.
  if(persistent()&&!strip.isConnected) document.getElementById('report')?.append(strip)
}
