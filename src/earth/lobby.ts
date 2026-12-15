// SPDX-License-Identifier: AGPL-3.0-only
import './fullscreen.ts'
import { ageLabel } from './ages.ts'
import { mediaPath } from './media.ts'
import { displayDate } from './calendar.ts'
import { term, tr, count } from './i18n.ts'
import { civs } from './content.ts'
import { pace } from './clock.ts'
import { escapeHtml } from './names.ts'
import { icon } from './icons.ts'
import { difficulties, MAX_PLAYERS, type Difficulty, type Room, type RoomSummary } from './types.ts'

export type Mode='solo'|'host'|'join'|'resume'
export const byId=(id:string)=>document.getElementById(id)!
export const glyph=(id:string)=>icon(({stone:'city',tile:'tower',step:'compass',adobe:'sun',timber:'port'} as const)[civs[id].style])
export const displayName=(s:string)=>/^Ruler-[a-f0-9]{16}$/i.test(s)?tr('Ruler ','Gobernante ')+s.slice(-6).toUpperCase():/^Guest-[0-9a-f]{12}$/i.test(s)?tr('Guest ','Invitado ')+s.slice(-4).toUpperCase():s
const modes={solo:'Solo',host:'Host',join:'Join',resume:'My games'}

export const mapName=(seed?:number,frontier=false)=>term(frontier?'Living Frontiers':seed?'New World':'Earth')

// The opt-in gallery shows what later ages can look like. It never writes
// map choices or eagerly fetches a whole album on the launch screen.
let page=3
export const lobbyAge=()=>page
function gallery() {
  const box=byId('gallery'),scene=byId('landscape')
  if(!box||!scene)return
  box.innerHTML=`<button data-step="-1" aria-label="${tr('Previous illustration','Ilustración anterior')}">${icon('next')}</button>
    <button class="open-art" data-do="gallery" title="${tr('Open art gallery','Abrir galería de arte')}"
      aria-label="${tr('Open art gallery','Abrir galería de arte')}">
      <span aria-live="polite"></span>${icon('layers')}</button>
    <button data-step="1" aria-label="${tr('Next illustration','Ilustración siguiente')}">${icon('next')}</button>`
  function update(){
    scene.style.backgroundImage='url("'+mediaPath('panoramas/age-'+page+'.webp')+'")'
    box.querySelector('span')!.innerHTML='<small>'+tr('Art gallery','Galería')+' · '+(page+1)+' / 8</small>'+ageLabel(page)
  }
  box.onclick=event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('[data-step]')
    if(!button)return
    event.stopPropagation()
    page=(page+Number(button.dataset.step)+8)%8
    update()
  }
  update()
}

const giftIcon={food:'grain',gold:'coin',faith:'sun',production:'wood',science:'lore'} as const
function trait(gift:keyof typeof giftIcon){
  return {
    food:tr('Grow your cities faster.','Acelera el crecimiento de tus ciudades.'),
    science:tr('Reach discoveries sooner.','Adelanta tus descubrimientos.'),
    production:tr('Finish buildings and train units sooner.','Termina edificios y forma unidades antes.'),
    gold:tr('Fund construction and improvements to your units.','Financia la construcción y la mejora de tus unidades.'),
    faith:tr('Establish a religion earlier.','Funda una religión antes.')
  }[gift]
}

export function describe(id:string,seed?:number,joining=false,frontier=false) {
  const c=civs[id]
  const location=seed?tr('Seed ','Semilla ')+seed:joining?tr('Host chooses the map','El anfitrión elige el mapa'):term(c.region)
  const label=joining&&!seed?tr('Multiplayer','Multijugador'):mapName(seed,frontier)
  byId('homeland').innerHTML=`<div class="kicker">${label} &nbsp; / &nbsp; ${displayDate(1)}</div><h1>${term(c.name)}</h1>
   <div class="origin">${location} <span>·</span> ${icon('city')} ${c.cities[0]}</div>
   <div class="nation-gift">${icon(giftIcon[c.gift])}<b>+1${tr(' ',' de ')}${term(c.gift)} ${tr('per city','por ciudad')}</b>
     <span>${trait(c.gift)}</span></div>`
  const selected=byId('selected-nation')
  if(selected) selected.textContent=term(c.name)
}

function mapPicker(mode:Mode,frontier:boolean,seed?:number) {
  return `<div class="map-picker" role="group" aria-label="${tr('World map','Mapa del mundo')}">
    <button data-map="earth" aria-pressed="${!seed}" title="${tr('Start on the real world map','Comienza en el mapa de la Tierra')}">${icon('globe')} ${term('Earth')}</button>
    <button data-map="new" aria-pressed="${!!seed&&!frontier}" title="${tr('Start on randomly generated continents','Comienza en continentes generados al azar')}">${icon('compass')} ${term('New World')}</button>
    ${mode==='solo'?`<button data-map="frontier" aria-pressed="${frontier}" title="${tr('Choose a harbor or an inland site and meet a rival at the River Fair','Elige el puerto o el interior y conoce a un rival en la Feria del Río')}">${term('Living Frontiers')}</button>`:''}
    ${seed?`<button data-map="shuffle" aria-label="${tr('Generate another map','Generar otro mapa')}" title="${tr('Generate another map','Generar otro mapa')}">${icon('shuffle')}</button>`:''}
  </div>`
}

const fold=(s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
const aliases:Record<string,string>={
  spain:'Spanish España Castilla', england:'English', america:'American USA US', france:'French',
  finland:'Finnish', sweden:'Swedish Sverige', portugal:'Portuguese', vietnam:'Vietnamese', indonesia:'Indonesian'
}
export function filterNations(value:string) {
  const words=fold(value.trim()).split(/\s+/)
  let visible=0
  for(const item of document.querySelectorAll<HTMLElement>('#roster [data-civ]')) {
    const id=item.dataset.civ!, c=civs[id]
    const index=fold([id,c.name,term(c.name),c.modern,term(c.modern??''),aliases[id],c.region,
      term(c.region),c.gift,term(c.gift),...c.cities].join(' '))
    item.hidden=!words.every(word=>index.includes(word))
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
export const botLabel=(n:number,d?:Difficulty)=>n?tr(
  n+' '+difficultyNames[d??'normal']+(n===1?' bot':' bots'),
  count(n,'bot','bots','bot','bots')+' · '+term(difficultyNames[d??'normal'])):tr('No bots','Sin bots')
export function levelHint(level:Difficulty,bots:number) {
  return bots?term(strategies[level]):tr('Players only. A bot can take over a departing player’s seat.',
    'Solo personas. Un bot puede ocupar el lugar de quien abandone la partida.')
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
  gallery()
  byId('setup-heading').innerHTML=`<nav class="modes">${(Object.keys(modes) as Mode[]).map(k=>
    `<button data-mode="${k}" aria-pressed="${mode===k}">${term(modes[k])}${k==='resume'&&rooms.length?' ('+rooms.length+')':''}</button>`).join('')}</nav>
    ${mode==='resume'?'<h2>'+tr('Your worlds','Tus mundos')+'</h2>':`<div class="choose-heading"><h2>${tr('Choose a civilization','Elige una civilización')}</h2>
      <label class="find-nation" title="${tr('Search by name, city or bonus','Buscar por nombre, ciudad o bonificación')}">${icon('search')}<input type="search" id="find-nation" placeholder="${tr('Search','Buscar')}" aria-label="${tr('Find a civilization','Buscar civilización')}" autocomplete="off"></label></div>`}`
  if(mode==='resume') byId('homeland').innerHTML=tr('<div class="kicker">Campaigns</div><h1>Your worlds</h1><div class="origin">Every order saves automatically</div>','<div class="kicker">Campañas</div><h1>Tus mundos</h1><div class="origin">Cada orden se guarda automáticamente</div>')
  else describe(id,seed,mode==='join',frontier)
  const roster=byId('roster')
  roster.className=mode==='resume'?'stack':'grid'
  if(mode==='resume') {
    roster.innerHTML=rooms.map(room=>`<button class="choice" data-resume="${room.code}"><b>${room.status==='lobby'?term('Waiting room'):displayDate(room.turn)} · ${room.code}</b>
      <small>${mapName(room.mapSeed,room.frontier)} · ${room.players.map(p=>term(civs[p.civ].name)).join(', ')} · ${botLabel(room.bots,room.difficulty)} · ${room.clock?pace(room.clock)+' · ':''}${room.status==='active'?term('Turn')+' '+room.turn:room.status==='lobby'?term('Waiting room'):tr('Finished','Finalizada')}</small></button>`).join('')||
      '<p>'+tr('No saved worlds in this session. Sign in to resume on another device.',
        'No hay mundos guardados en esta sesión. Inicia sesión para continuar en otro dispositivo.')+'</p>'
  } else {
    roster.innerHTML=Object.entries(civs).map(([key,c])=>`<button class="flag" style="--flag:${c.color}" data-civ="${key}" title="${term(c.region)} · ${c.cities[0]} · ${trait(c.gift)}" ${taken.includes(key)?'disabled':''} aria-pressed="${key===id}">
      <i>${glyph(key)}</i><span><b>${term(c.name)}</b><small>${taken.includes(key)?tr('Already chosen','Ya elegida'):(c.modern?term(c.modern)+' · ':'')+tr('+1 ','+1 de ')+term(c.gift)}</small></span></button>`).join('')+
      '<small id="no-match" hidden>'+tr('No matches. Try a nation, place or bonus.','Sin resultados. Prueba con un país, lugar o bonificación.')+'</small>'
  }
  const hint=mode==='host'?tr('Share the room link with friends. Up to 16 players including bots.',
    'Comparte el enlace de la sala. Caben 16 jugadores, incluidos los bots.'):mode==='join'?tr(
    'Choose an available civilization and enter your friend’s code or link.',
    'Elige una civilización disponible e introduce el código o enlace de invitación.'):''
  byId('settings').innerHTML=mode==='resume'?`<div class="row">${managed?'':'<button data-do="saves">'+tr('Load a save','Cargar partida')+'</button>'}<button data-do="hall">${tr('Hall of Fame','Salón de la fama')}</button><button data-mode="solo" class="gold">${tr('New campaign','Nueva campaña')}</button></div>`:
    (hint?`<p class="hint">${hint}</p>`:'')+
    (mode==='join'?`<label class="between">${tr('Invitation code','Código de invitación')}<input id="code" maxlength="384" value="${escapeHtml(invite)}" placeholder="${tr('Code or invite link','Código o enlace')}" autocapitalize="characters" autocomplete="off"></label>`:
      mapPicker(mode,frontier,seed)+botSetup(mode,frontier?1:bots,level,frontier))+
    (mode==='host'?`<label class="pace">${tr('Turn clock','Reloj de turnos')}<select id="clock-minutes">${[0,5,60,1440].map((n,i)=>
      `<option value="${n}" ${n===minutes?'selected':''}>${n?[null,'5 min','1 h','24 h'][i]+' + '+(n===5?1:5)+tr(' min grace',' min de cortesía'):tr('Unlimited','Sin límite')}</option>`).join('')}</select></label>`:'')+
    `<button data-do="create" class="gold" aria-describedby="selected-nation">
      ${term(mode==='solo'?'Begin civilization':mode==='host'?'Create multiplayer room':'Join world')}
      <span id="selected-nation" aria-hidden="true">${term(civs[id].name)}</span>${icon('next')}</button>`
}
export function waiting(room:Room,user:string) {
  gallery()
  const current=room.players.find(p=>p.user===user)
  if(current) describe(current.civ,room.mapSeed)
  const isHost=user===room.host
  const n=room.players.length+room.bots
  byId('setup-heading').innerHTML='<div class="kicker">'+mapName(room.mapSeed,room.frontier)+tr(' · Multiplayer · ',' · Multijugador · ')+n+' / '+MAX_PLAYERS+tr(' seats',' plazas')+'</div><h2>'+tr('Gather your rivals','Reúne a tus rivales')+'</h2>'
  byId('roster').className='stack'
  byId('roster').innerHTML=`<div class="code"><div class="kicker">${tr('Invitation code','Código de invitación')}</div><strong>${room.code}</strong></div>
    <button class="share" data-do="copy">${tr('Copy invite link','Copiar invitación')}</button>
    ${room.clock?`<p><b>${pace(room.clock)}</b>${tr(' per turn. The host can pause. Unissued orders wait after grace and everyone keeps their seat.',
      ' por turno. El anfitrión puede pausar la partida. Al vencer el plazo, las unidades sin órdenes esperan y cada persona conserva su plaza.')}</p>`:''}
    <p>${tr('Share the link so friends can join from another browser or device. Each player needs a different civilization.',
      'Comparte el enlace para que tus amigos se unan desde otro navegador o dispositivo. Cada persona debe elegir una civilización distinta.')}</p>
    ${room.players.map(p=>`<div class="between line"><span>${escapeHtml(displayName(p.user))}${p.user===user?' · '+term('You'):''}</span><b style="color:${civs[p.civ].color}">${term(civs[p.civ].name)}</b></div>`).join('')}
    <small>${botLabel(room.bots,room.difficulty)} · ${count(MAX_PLAYERS-n,'open seat','open seats','plaza libre','plazas libres')}</small>`
  const ready=n>=2&&(!room.clock||room.players.length>=2)
  byId('settings').innerHTML=(isHost?`<button data-do="start" class="gold" ${!ready?'disabled':''}>${!ready?tr('Waiting for a rival','Esperando a un rival'):tr('Start world','Iniciar mundo')}</button>`:
    '<p>'+tr('Waiting for ','Esperando a que ')+escapeHtml(displayName(room.host))+tr(' to begin…',' inicie la partida…')+'</p>')+
    '<div class="between"><button data-do="back">'+tr('Back to worlds','Volver a los mundos')+'</button><button data-do="leave">'+tr('Leave room','Salir de la sala')+'</button></div>'
}
