// SPDX-License-Identifier: AGPL-3.0-only
import type { Soundscape } from './audio.ts'
import { tilePosition } from './grid.ts'
import { tr } from './i18n.ts'

export function scorePreviews() {
  return `<div class="row sound-tests">
    <button data-preview="city">${tr('City','Ciudad')}</button>
    <button data-preview="research">${tr('Discovery','Descubrimiento')}</button>
    <button data-preview="launch">${tr('Mars launch','Lanzamiento a Marte')}</button>
  </div>`
}

export function listeningControls() {
  return `<div class="row sound-tests">
    <button data-do="pin-sound" aria-describedby="listening">${tr('Pin selected hex','Fijar hexágono seleccionado')}</button>
    <button data-do="follow-sound" aria-describedby="listening">${tr('Follow map','Seguir el mapa')}</button>
  </div><small id="listening"></small>`
}

export function updateListener(root:HTMLElement,score:Soundscape) {
  const pin=root.querySelector<HTMLButtonElement>('[data-do="pin-sound"]')
  const follow=root.querySelector<HTMLButtonElement>('[data-do="follow-sound"]')
  const label=root.querySelector('#listening')
  if(!pin||!follow||!label) return
  const {pinned,canPin}=score.listener
  pin.disabled=!canPin
  pin.setAttribute('aria-pressed',String(pinned!==undefined))
  follow.setAttribute('aria-pressed',String(pinned===undefined))
  const status=pinned!==undefined ?
    tr('Pinned at ','Fijado en ')+tilePosition(pinned)+tr('. Hidden terrain stays silent.','. El terreno oculto permanece en silencio.') :
    tr('Listening near the map center. Zoom in for details or pin a visible hex.',
      'Escuchando el centro del mapa. Acércate para oír más detalles o fija un hexágono visible.')
  if(label.textContent!==status) label.textContent=status
}

export function playingLabel(score:Soundscape,enabled:boolean,level:number) {
  if(!enabled) return tr('Audio muted','Sonido desactivado')
  if(!level) return tr('Music volume is zero','Volumen de música a cero')
  const mood={quiet:tr('Quiet','Calma'),full:tr('Full','Pleno'),tension:tr('Tension','Tensión'),
    resolution:tr('Resolution','Resolución')}
  return tr('Now playing','En reproducción')+' · '+score.nowPlaying()+' · '+mood[score.mood()]
}
