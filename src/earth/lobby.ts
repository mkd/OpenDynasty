// SPDX-License-Identifier: AGPL-3.0-only
import { civs, year } from './content.ts'
import { icon } from './icons.ts'
import type { Room, RoomSummary } from './types.ts'

export type Mode='solo'|'host'|'join'|'resume'
export const byId=(id:string)=>document.getElementById(id)!
export const glyph=(id:string)=>icon(({stone:'city',tile:'tower',step:'compass',adobe:'sun',timber:'port'} as const)[civs[id].style])
export const displayName=(s:string)=>/^Ruler-[a-f0-9]{16}$/i.test(s)?'Ruler '+s.slice(-6).toUpperCase():/^Guest-[0-9a-f]{12}$/i.test(s)?'Guest '+s.slice(-4).toUpperCase():s
const modes={solo:'Solo',host:'Host',join:'Join',resume:'My games'}

export function describe(id:string) {
  const c=civs[id]
  byId('homeland').innerHTML=`<div class="kicker">Earth &nbsp; / &nbsp; 10,000 BC</div><h1>${c.name}</h1>
   <div class="origin">${c.region} <span>·</span> +1 ${c.gift} per city</div>`
}
export function lobby(id:string,mode:Mode,rooms:RoomSummary[],bots:number,invite:string,managed:boolean,taken:string[]) {
  byId('setup-heading').innerHTML=`<nav class="modes">${(Object.keys(modes) as Mode[]).map(k=>
    `<button data-mode="${k}" aria-pressed="${mode===k}">${modes[k]}${k==='resume'&&rooms.length?' ('+rooms.length+')':''}</button>`).join('')}</nav>
    <h2>${mode==='resume'?'Your worlds':'Choose a civilization'}</h2>`
  if(mode==='resume') byId('homeland').innerHTML='<div class="kicker">Campaigns</div><h1>Your worlds</h1><div class="origin">Every order saves automatically</div>'
  else describe(id)
  const roster=byId('roster')
  roster.className=mode==='resume'?'stack':'grid'
  if(mode==='resume') {
    roster.innerHTML=rooms.map(room=>`<button class="choice" data-resume="${room.code}"><b>${room.status==='lobby'?'Waiting room':year(room.turn)} · ${room.code}</b>
      <small>${room.players.map(p=>civs[p.civ].name).join(', ')} · ${room.bots} bots · ${room.status==='active'?'Turn '+room.turn:room.status}</small></button>`).join('')||
      '<p>No saved worlds in this session. Sign in to resume on another device.</p>'
  } else {
    roster.innerHTML=Object.entries(civs).map(([key,c])=>`<button class="flag" style="--flag:${c.color}" data-civ="${key}" ${taken.includes(key)?'disabled':''} aria-pressed="${key===id}">
      <i>${glyph(key)}</i><span><b>${c.name}</b><small>${taken.includes(key)?'Already chosen':'+1 '+c.gift}</small></span></button>`).join('')
  }
  const hint=mode==='host'?'Create a room, share the invite link and wait for your friends before starting.':mode==='join'?'Choose an available civilization and enter your friend’s code or link.':''
  byId('settings').innerHTML=mode==='resume'?`<div class="row">${managed?'':'<button data-do="saves">Load a save</button>'}<button data-mode="solo" class="gold">New world</button></div>`:
    (hint?`<p class="hint">${hint}</p>`:'')+
    (mode==='join'?`<label class="between">Invitation code<input id="code" maxlength="256" value="${invite}" placeholder="Code or invite link" autocapitalize="characters" autocomplete="off"></label>`:
      `<label class="between">AI civilizations<select id="bots">${Array.from({length:7},(_,i)=>mode==='solo'?i+1:i).map(n=>`<option value="${n}" ${n===bots?'selected':''}>${n} ${n===1?'opponent':'opponents'}</option>`).join('')}</select></label>`)+
    `<button data-do="create" class="gold">${mode==='solo'?'Begin civilization':mode==='host'?'Create multiplayer room':'Join world'} ${icon('next')}</button>`
}
export function waiting(room:Room,user:string) {
  const current=room.players.find(p=>p.user===user)
  if(current) describe(current.civ)
  const isHost=user===room.host
  const n=room.players.length+room.bots
  byId('setup-heading').innerHTML='<div class="kicker">Multiplayer · '+n+' / 8 seats</div><h2>Gather your rivals</h2>'
  byId('roster').className='stack'
  byId('roster').innerHTML=`<div class="code"><div class="kicker">Invitation code</div><strong>${room.code}</strong></div>
    <button class="share" data-do="copy">Copy invite link</button>
    <p>Send this link to a friend. They can open it in a different browser or on another device, choose an unused civilization and join before you start.</p>
    ${room.players.map(p=>`<div class="between line"><span>${displayName(p.user)}${p.user===user?' · You':''}</span><b style="color:${civs[p.civ].color}">${civs[p.civ].name}</b></div>`).join('')}
    <small>${room.bots} computer-controlled civilizations will join at the start.</small>`
  byId('settings').innerHTML=(isHost?`<button data-do="start" class="gold" ${n<2?'disabled':''}>${n<2?'Waiting for a rival':'Start world'}</button>`:
    '<p>Waiting for '+displayName(room.host)+' to begin…</p>')+'<div class="between"><button data-do="back">Back to worlds</button><button data-do="leave">Leave room</button></div>'
}
