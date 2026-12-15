// SPDX-License-Identifier: AGPL-3.0-only
import { tr } from './i18n.ts'
import { escapeHtml } from './names.ts'
import { PLAYER_NAME_LIMIT } from './player-name.ts'
import type { RoomSummary } from './types.ts'

type Member=RoomSummary['players'][number]
export const displayName=(s:string)=>/^Ruler-[a-f0-9]{16}$/i.test(s)?tr('Ruler ','Gobernante ')+s.slice(-6).toUpperCase():
  /^Guest-[0-9a-f]{12}$/i.test(s)?tr('Guest ','Invitado ')+s.slice(-4).toUpperCase():s

export function playerField(value='',editing=false) {
  const hint=tr('Optional','Opcional')
  return `<label class="player-name">${tr('Player name','Nombre de jugador')}
    <input id="${editing?'edit-player':'setup-player'}" name="displayName" maxlength="${PLAYER_NAME_LIMIT}"
      autocomplete="off" dir="auto" spellcheck="false" placeholder="${hint}" value="${escapeHtml(value)}"></label>`
}

export function nameButton(player?:Member) {
  if(!player)return ''
  const title=tr('Change player name','Cambiar nombre de jugador')
  return `<button data-do="player-name" aria-label="${title}">${title}${player.displayName?
    ' · <bdi>'+escapeHtml(player.displayName)+'</bdi>':''}</button>`
}

export function nameForm(player:Member) {
  return `<form class="stack" id="change-player">
    ${playerField(player.displayName,true)}
    <small>${tr('Visible in this game only. Leave blank to use ','Solo se ve en esta partida. Déjalo en blanco para usar ')}<bdi>${escapeHtml(displayName(player.user))}</bdi>.</small>
    <button class="gold" type="submit">${tr('Apply','Aplicar')}</button></form>`
}

export function rosterLabel(players:Member[],member:Member) {
  const name=member.displayName??displayName(member.user)
  const shared=players.some(p=>p.user!==member.user&&(p.displayName??displayName(p.user)).toLowerCase()===name.toLowerCase())
  // Each room has at most one seat for each civilization, even if a player leaves.
  const tag=shared?' · '+(players.indexOf(member)+1):''
  return '<bdi>'+escapeHtml(name)+'</bdi>'+tag
}
