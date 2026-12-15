// SPDX-License-Identifier: AGPL-3.0-only
import { tr } from './i18n.ts'
import { cueTitle, motifs, type Announcement, type Milestone } from './milestones.ts'
import { prefs, readPref, writePref } from './preferences.ts'

export const captionsEnabled=()=>readPref('captions')!=='false'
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
  if(!enabled) clearCaption()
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
  // The main report already has a polite live region. An active modal
  // takes over that role while it makes the board inert.
  if(dialog) caption.setAttribute('role','status')
  const title=document.createElement('strong')
  title.textContent=event.title
  caption.append(title)
  if(event.detail && (dialog||!host.textContent?.includes(event.detail))) {
    const body=document.createElement('span')
    body.textContent=event.detail
    caption.append(body)
  }
  host.append(caption)
  strip=caption
  timer=window.setTimeout(clearCaption,6500)
}
