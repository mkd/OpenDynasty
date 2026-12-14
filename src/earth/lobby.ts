// SPDX-License-Identifier: AGPL-3.0-only
import { civs, year } from './content.ts'
import { icon } from './icons.ts'
import type { Room, RoomSummary } from './types.ts'

export type Mode='solo'|'host'|'join'|'resume'
export const byId=(id:string)=>document.getElementById(id)!
export const glyph=(id:string)=>icon(({stone:'city',tile:'tower',step:'compass',adobe:'sun',timber:'port'} as const)[civs[id].style])
export const displayName=(s:string)=>/^Ruler-[a-f0-9]{16}$/i.test(s)?'Ruler '+s.slice(-6).toUpperCase():/^Guest-[0-9a-f]{12}$/i.test(s)?'Guest '+s.slice(-4).toUpperCase():s
const modes={solo:'Solo',host:'Host',join:'Join',resume:'My games'}

export const mapName=(seed?:number)=>seed?'New World':'Earth'

export function describe(id:string,seed?:number,joining=false) {
  const c=civs[id]
  const location=seed?'Seed '+seed:joining?'Host chooses the map':c.region
  const label=joining&&!seed?'Multiplayer':mapName(seed)
  byId('homeland').innerHTML=`<div class="kicker">${label} &nbsp; / &nbsp; 10,000 BC</div><h1>${c.name}</h1>
   <div class="origin">${location} <span>·</span> +1 ${c.gift} per city</div>`
}

function mapPicker(seed?:number) {
  return `<div class="map-picker" role="group" aria-label="World map">
    <button data-map="earth" aria-pressed="${!seed}" title="Start on the real world map">${icon('globe')} Earth</button>
    <button data-map="new" aria-pressed="${!!seed}" title="Start on randomly generated continents">${icon('compass')} New World</button>
    ${seed?`<button data-map="shuffle" aria-label="Generate another map" title="Generate another map">${icon('shuffle')}</button>`:''}
  </div>`
}

const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
const aliases:Record<string,string>={
  spain:'Spanish España Castilla', england:'English', america:'American USA US', france:'French',
  finland:'Finnish', sweden:'Swedish Sverige', portugal:'Portuguese', vietnam:'Vietnamese', indonesia:'Indonesian'
}
export function filterNations(value:string) {
  const term=fold(value.trim())
  let visible=0
  for(const item of document.querySelectorAll<HTMLElement>('#roster [data-civ]')) {
    const id=item.dataset.civ!, c=civs[id]
    item.hidden=!fold([id,c.name,c.modern,aliases[id],c.region,c.cities[0]].join(' ')).includes(term)
    if(!item.hidden) visible++
  }
  byId('no-match').hidden=!!visible
  byId('roster').scrollTop=0
}
export function lobby(id:string,mode:Mode,rooms:RoomSummary[],bots:number,invite:string,managed:boolean,taken:string[],seed?:number) {
  byId('setup-heading').innerHTML=`<nav class="modes">${(Object.keys(modes) as Mode[]).map(k=>
    `<button data-mode="${k}" aria-pressed="${mode===k}">${modes[k]}${k==='resume'&&rooms.length?' ('+rooms.length+')':''}</button>`).join('')}</nav>
    ${mode==='resume'?'<h2>Your worlds</h2>':`<div class="choose-heading"><h2>Choose a civilization</h2>
      <label class="find-nation">${icon('search')}<input type="search" id="find-nation" placeholder="Search" aria-label="Find a civilization" autocomplete="off"></label></div>`}`
  if(mode==='resume') byId('homeland').innerHTML='<div class="kicker">Campaigns</div><h1>Your worlds</h1><div class="origin">Every order saves automatically</div>'
  else describe(id,seed,mode==='join')
  const roster=byId('roster')
  roster.className=mode==='resume'?'stack':'grid'
  if(mode==='resume') {
    roster.innerHTML=rooms.map(room=>`<button class="choice" data-resume="${room.code}"><b>${room.status==='lobby'?'Waiting room':year(room.turn)} · ${room.code}</b>
      <small>${mapName(room.mapSeed)} · ${room.players.map(p=>civs[p.civ].name).join(', ')} · ${room.bots} bots · ${room.status==='active'?'Turn '+room.turn:room.status}</small></button>`).join('')||
      '<p>No saved worlds in this session. Sign in to resume on another device.</p>'
  } else {
    roster.innerHTML=Object.entries(civs).map(([key,c])=>`<button class="flag" style="--flag:${c.color}" data-civ="${key}" ${taken.includes(key)?'disabled':''} aria-pressed="${key===id}">
      <i>${glyph(key)}</i><span><b>${c.name}</b><small>${taken.includes(key)?'Already chosen':(c.modern?c.modern+' · ':'')+'+1 '+c.gift}</small></span></button>`).join('')+
      '<small id="no-match" hidden>No matches. Try a country or capital.</small>'
  }
  const hint=mode==='host'?'Create a room, share the invite link and wait for your friends before starting.':mode==='join'?'Choose an available civilization and enter your friend’s code or link.':''
  byId('settings').innerHTML=mode==='resume'?`<div class="row">${managed?'':'<button data-do="saves">Load a save</button>'}<button data-mode="solo" class="gold">New campaign</button></div>`:
    (hint?`<p class="hint">${hint}</p>`:'')+
    (mode==='join'?`<label class="between">Invitation code<input id="code" maxlength="256" value="${invite}" placeholder="Code or invite link" autocapitalize="characters" autocomplete="off"></label>`:
      `${mapPicker(seed)}<label class="between">AI civilizations<select id="bots">${Array.from({length:7},(_,i)=>mode==='solo'?i+1:i).map(n=>`<option value="${n}" ${n===bots?'selected':''}>${n} ${n===1?'opponent':'opponents'}</option>`).join('')}</select></label>`)+
    `<button data-do="create" class="gold">${mode==='solo'?'Begin civilization':mode==='host'?'Create multiplayer room':'Join world'} ${icon('next')}</button>`
}
export function waiting(room:Room,user:string) {
  const current=room.players.find(p=>p.user===user)
  if(current) describe(current.civ,room.mapSeed)
  const isHost=user===room.host
  const n=room.players.length+room.bots
  byId('setup-heading').innerHTML='<div class="kicker">'+mapName(room.mapSeed)+' · Multiplayer · '+n+' / 8 seats</div><h2>Gather your rivals</h2>'
  byId('roster').className='stack'
  byId('roster').innerHTML=`<div class="code"><div class="kicker">Invitation code</div><strong>${room.code}</strong></div>
    <button class="share" data-do="copy">Copy invite link</button>
    <p>Send this link to a friend. They can open it in a different browser or on another device, choose an unused civilization and join before you start.</p>
    ${room.players.map(p=>`<div class="between line"><span>${displayName(p.user)}${p.user===user?' · You':''}</span><b style="color:${civs[p.civ].color}">${civs[p.civ].name}</b></div>`).join('')}
    <small>${room.bots} computer-controlled civilizations will join at the start.</small>`
  byId('settings').innerHTML=(isHost?`<button data-do="start" class="gold" ${n<2?'disabled':''}>${n<2?'Waiting for a rival':'Start world'}</button>`:
    '<p>Waiting for '+displayName(room.host)+' to begin…</p>')+'<div class="between"><button data-do="back">Back to worlds</button><button data-do="leave">Leave room</button></div>'
}
