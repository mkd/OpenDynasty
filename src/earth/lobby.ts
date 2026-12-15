// SPDX-License-Identifier: AGPL-3.0-only
import { displayDate } from './calendar.ts'
import { term, tr, count } from './i18n.ts'
import { civs } from './content.ts'
import { pace } from './clock.ts'
import { icon } from './icons.ts'
import { difficulties, MAX_PLAYERS, type Difficulty, type Room, type RoomSummary } from './types.ts'

export type Mode='solo'|'host'|'join'|'resume'
export const byId=(id:string)=>document.getElementById(id)!
export const glyph=(id:string)=>icon(({stone:'city',tile:'tower',step:'compass',adobe:'sun',timber:'port'} as const)[civs[id].style])
export const displayName=(s:string)=>/^Ruler-[a-f0-9]{16}$/i.test(s)?'Ruler '+s.slice(-6).toUpperCase():/^Guest-[0-9a-f]{12}$/i.test(s)?'Guest '+s.slice(-4).toUpperCase():s
const modes={solo:'Solo',host:'Host',join:'Join',resume:'My games'}

export const mapName=(seed?:number,frontier=false)=>term(frontier?'Living Frontiers':seed?'New World':'Earth')

export function describe(id:string,seed?:number,joining=false,frontier=false) {
  const c=civs[id]
  const location=seed?tr('Seed ','Semilla ')+seed:joining?tr('Host chooses the map','El anfitrión elige el mapa'):term(c.region)
  const label=joining&&!seed?'Multiplayer':mapName(seed,frontier)
  byId('homeland').innerHTML=`<div class="kicker">${label} &nbsp; / &nbsp; ${displayDate(1)}</div><h1>${c.name}</h1>
   <div class="origin">${location} <span>·</span> +1 ${term(c.gift)} ${tr('per city','por ciudad')}</div>`
}

function mapPicker(mode:Mode,frontier:boolean,seed?:number) {
  return `<div class="map-picker" role="group" aria-label="${tr('World map','Mapa del mundo')}">
    <button data-map="earth" aria-pressed="${!seed}" title="Start on the real world map">${icon('globe')} ${term('Earth')}</button>
    <button data-map="new" aria-pressed="${!!seed&&!frontier}" title="Start on randomly generated continents">${icon('compass')} ${term('New World')}</button>
    ${mode==='solo'?`<button data-map="frontier" aria-pressed="${frontier}" title="Choose a harbor or an inland site and meet a rival at the River Fair">${term('Living Frontiers')}</button>`:''}
    ${seed?`<button data-map="shuffle" aria-label="${tr('Generate another map','Generar otro mapa')}" title="${tr('Generate another map','Generar otro mapa')}">${icon('shuffle')}</button>`:''}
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
export const difficultyNames={easy:'Easy',normal:'Normal',hard:'Hard'}
const strategies:Record<Difficulty,string>={
  easy:'Rivals build smaller empires and avoid starting wars.',
  normal:'Rivals balance expansion, research and diplomacy.',
  hard:'Rivals expand quickly and invest in research and spaceflight.'
}
export const botLabel=(n:number,d?:Difficulty)=>n?n+' '+difficultyNames[d??'normal']+(n===1?' bot':' bots'):'No bots'
export function levelHint(level:Difficulty,bots:number) {
  return bots?term(strategies[level]):'Players only. A bot can take over a departing player’s seat.'
}

function botSetup(mode:Mode,bots:number,level:Difficulty,frontier:boolean) {
  // Host keeps a seat free for a friend. Solo reserves only the founder.
  const numbers=Array.from({length:MAX_PLAYERS-1},(_,i)=>mode==='solo'?i+1:i)
  return `<div class="ai-setup">
    <label>${tr('AI civilizations','Civilizaciones de IA')}<select id="bots"${frontier?' disabled':''}>${numbers.map(n=>`<option value="${n}" ${n===bots?'selected':''}>${count(n,'opponent','opponents','oponente','oponentes')}</option>`).join('')}</select></label>
    <label>${tr('AI difficulty','Dificultad de la IA')}<select id="difficulty" aria-describedby="ai-hint">${difficulties.map(d=>`<option value="${d}" ${d===level?'selected':''}>${term(difficultyNames[d])}</option>`).join('')}</select></label>
    <small id="ai-hint">${levelHint(level,bots)}</small>
  </div>`
}

export function lobby(id:string,mode:Mode,rooms:RoomSummary[],bots:number,invite:string,managed:boolean,taken:string[],seed?:number,level:Difficulty='normal',frontier=false,minutes=0) {
  byId('setup-heading').innerHTML=`<nav class="modes">${(Object.keys(modes) as Mode[]).map(k=>
    `<button data-mode="${k}" aria-pressed="${mode===k}">${term(modes[k])}${k==='resume'&&rooms.length?' ('+rooms.length+')':''}</button>`).join('')}</nav>
    ${mode==='resume'?'<h2>'+tr('Your worlds','Tus mundos')+'</h2>':`<div class="choose-heading"><h2>${tr('Choose a civilization','Elige una civilización')}</h2>
      <label class="find-nation">${icon('search')}<input type="search" id="find-nation" placeholder="${tr('Search','Buscar')}" aria-label="${tr('Find a civilization','Buscar civilización')}" autocomplete="off"></label></div>`}`
  if(mode==='resume') byId('homeland').innerHTML=tr('<div class="kicker">Campaigns</div><h1>Your worlds</h1><div class="origin">Every order saves automatically</div>','<div class="kicker">Campañas</div><h1>Tus mundos</h1><div class="origin">Cada orden se guarda automáticamente</div>')
  else describe(id,seed,mode==='join',frontier)
  const roster=byId('roster')
  roster.className=mode==='resume'?'stack':'grid'
  if(mode==='resume') {
    roster.innerHTML=rooms.map(room=>`<button class="choice" data-resume="${room.code}"><b>${room.status==='lobby'?term('Waiting room'):displayDate(room.turn)} · ${room.code}</b>
      <small>${mapName(room.mapSeed,room.frontier)} · ${room.players.map(p=>civs[p.civ].name).join(', ')} · ${botLabel(room.bots,room.difficulty)} · ${room.clock?pace(room.clock)+' · ':''}${room.status==='active'?term('Turn')+' '+room.turn:room.status}</small></button>`).join('')||
      '<p>No saved worlds in this session. Sign in to resume on another device.</p>'
  } else {
    roster.innerHTML=Object.entries(civs).map(([key,c])=>`<button class="flag" style="--flag:${c.color}" data-civ="${key}" ${taken.includes(key)?'disabled':''} aria-pressed="${key===id}">
      <i>${glyph(key)}</i><span><b>${c.name}</b><small>${taken.includes(key)?tr('Already chosen','Ya elegida'):(c.modern?c.modern+' · ':'')+'+1 '+term(c.gift)}</small></span></button>`).join('')+
      '<small id="no-match" hidden>'+tr('No matches. Try a country or capital.','Sin resultados. Prueba con un país o una capital.')+'</small>'
  }
  const hint=mode==='host'?'Share the room link with friends. Up to 16 players including bots.':mode==='join'?'Choose an available civilization and enter your friend’s code or link.':''
  byId('settings').innerHTML=mode==='resume'?`<div class="row">${managed?'':'<button data-do="saves">Load a save</button>'}<button data-mode="solo" class="gold">${tr('New campaign','Nueva campaña')}</button></div>`:
    (hint?`<p class="hint">${hint}</p>`:'')+
    (mode==='join'?`<label class="between">${tr('Invitation code','Código de invitación')}<input id="code" maxlength="384" value="${invite}" placeholder="${tr('Code or invite link','Código o enlace')}" autocapitalize="characters" autocomplete="off"></label>`:
      mapPicker(mode,frontier,seed)+botSetup(mode,frontier?1:bots,level,frontier))+
    (mode==='host'?`<label class="pace">${tr('Turn clock','Reloj de turnos')}<select id="clock-minutes">${[0,5,60,1440].map((n,i)=>
      `<option value="${n}" ${n===minutes?'selected':''}>${['Unlimited','5 min + 1 min grace','1 h + 5 min grace','24 h + 5 min grace'][i]}</option>`).join('')}</select></label>`:'')+
    `<button data-do="create" class="gold">${term(mode==='solo'?'Begin civilization':mode==='host'?'Create multiplayer room':'Join world')} ${icon('next')}</button>`
}
export function waiting(room:Room,user:string) {
  const current=room.players.find(p=>p.user===user)
  if(current) describe(current.civ,room.mapSeed)
  const isHost=user===room.host
  const n=room.players.length+room.bots
  byId('setup-heading').innerHTML='<div class="kicker">'+mapName(room.mapSeed,room.frontier)+' · Multiplayer · '+n+' / '+MAX_PLAYERS+' seats</div><h2>Gather your rivals</h2>'
  byId('roster').className='stack'
  byId('roster').innerHTML=`<div class="code"><div class="kicker">${tr('Invitation code','Código de invitación')}</div><strong>${room.code}</strong></div>
    <button class="share" data-do="copy">${tr('Copy invite link','Copiar invitación')}</button>
    ${room.clock?`<p><b>${pace(room.clock)}</b> per turn. The host can pause. Unissued orders wait after grace and everyone keeps their seat.</p>`:''}
    <p>Send this link to a friend. They can open it in a different browser or on another device, choose an unused civilization and join before you start.</p>
    ${room.players.map(p=>`<div class="between line"><span>${displayName(p.user)}${p.user===user?' · You':''}</span><b style="color:${civs[p.civ].color}">${civs[p.civ].name}</b></div>`).join('')}
    <small>${botLabel(room.bots,room.difficulty)} · ${MAX_PLAYERS-n} open ${MAX_PLAYERS-n===1?'seat':'seats'}</small>`
  const ready=n>=2&&(!room.clock||room.players.length>=2)
  byId('settings').innerHTML=(isHost?`<button data-do="start" class="gold" ${!ready?'disabled':''}>${!ready?'Waiting for a rival':'Start world'}</button>`:
    '<p>Waiting for '+displayName(room.host)+' to begin…</p>')+'<div class="between"><button data-do="back">Back to worlds</button><button data-do="leave">Leave room</button></div>'
}
