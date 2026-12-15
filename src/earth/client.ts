// SPDX-License-Identifier: AGPL-3.0-only
import { displayDate, turnDate } from './calendar.ts'
import { openEmpire, closeEmpire, refreshEmpire } from './empire.ts'
import { term, tr, count, newsText } from './i18n.ts'
import {version} from '../../package.json'
import './hover.css'
import './session.css'
import { pace, remaining } from './clock.ts'
import './unitlist.css'
import './hex-cursor.css'
import { fullscreenAction } from './fullscreen.ts'
import { accessTitle, accessSettings, applyDisplay, displayControls } from './access.ts'
import { hexCursor } from './hex-cursor.ts'
import { awaiting, orderList, report, stackList } from './unitlist.ts'
import { isSoundtrack, soundtracks, type Soundtrack } from './music.ts'
import { MAX_PLAYERS, validDifficulty, type Difficulty } from './types.ts'
import { displayWorld, validMapSeed } from './geography.ts'
import type { HoverAction } from './hover.ts'
import { movementCue, readyForOrders as available } from './duty.ts'
import { roster } from './roster.ts'
import { eventHighlights, freshEvents } from './events.ts'
import { Failure, Server } from './api.ts'
import { Soundscape } from './audio.ts'
import './captions.css'
import { captionControls, captionsEnabled, clearCaption, refreshCaption, showCaption, toggleCaptions } from './captions.ts'
import { isMilestone, milestoneBatch } from './milestones.ts'
import { listeningControls, playingLabel, updateListener } from './sound-panel.ts'
import { civs, techs } from './content.ts'
import { citiesOf, council, dateCard, resources, sections, summary, unitsOf, type Section, type Selection } from './council.ts'
import { frontierSites } from './frontier.ts'
import { dismissTip, resetTips } from './frontier-guide.ts'
import { upgradeQuote } from './upgrades.ts'
import { battleForecast } from './battle.ts'
import { globe } from './globe.ts'
import { icon } from './icons.ts'
import { cityName, escapeHtml } from './names.ts'
import { byId as el, botLabel, difficultyNames, levelHint, describe, displayName, filterNations, lobby, mapName, waiting, type Mode } from './lobby.ts'
import { openCity, refreshCity, closeCity } from './city.ts'
import { openResearch, refreshResearch } from './research.ts'
import { inspect } from './inspection.ts'
import { prefs, readPref, writePref } from './preferences.ts'
import { rememberPanel, selectionLost } from './continuity.ts'
import { inspector } from './inspector.ts'
import { EarthMap } from './map.ts'
import { availableMoves } from './rules.ts'
import type {Command, Room, RoomSummary, Unit, View} from './types.ts'

const tray=inspector(el('game'))
const api=new Server()
const score=new Soundscape()
const spin=globe(el('planet') as HTMLCanvasElement)
const dialog=el('modal') as HTMLDialogElement
let id='egypt',mode:Mode='solo',bots=3,invite=''
let difficulty:Difficulty='normal'
let taken:string[]=[]
let inviteSeats=0
const storedTrack=readPref('soundtrack')
let soundtrack:Soundtrack=isSoundtrack(storedTrack)?storedTrack:'auto'
let frontier=false,clockMinutes=0
let seed:number|undefined, invitationSeed:number|undefined
const previewSeed=()=>room?room.mapSeed:mode==='join'?invitationSeed:mode==='resume'?undefined:seed
function randomMap() {
  let n=0
  while(!n||n===seed) n=crypto.getRandomValues(new Uint32Array(1))[0]&0x7fffffff
  return n
}
let room:Room|null=null,rooms:RoomSummary[]=[]
let map:EarthMap|null=null
let busy=false,polling=false,muted=readPref("muted")==="true",noticeTimer=0
let s:Selection={unit:null,tile:0,section:'land',route:false}
let lastReport='',dismissedOrders=''
let actions:Command[]=[],legal:number[]=[]
let lastDetails=''
const cursor=hexCursor(el('earth'),el('hex-controls'),
  ()=>room?.view&&map?{v:room.view,s,legal,map}:null,()=>tray.reveal(),
  tile=>void run(()=>onTile(tile,false)),()=>void run(()=>control('route')))
const audioButton=el('sound')
audioButton.textContent='♫'
el('menu').innerHTML=icon('menu')
score.setSoundtrack(soundtrack)
score.setMusicVolume(prefs.music)
score.setEffectsVolume(prefs.effects)
score.setAmbienceVolume(prefs.ambience)
let enabled=false
function sound(on:boolean) {
  enabled=on
  muted=!on
  writePref('muted',String(!on))
  score.setEnabled(on)
  audioButton.setAttribute('aria-pressed',String(on))
  audioButton.title=on?'Mute music and sounds':'Enable music and sounds'
}
function message(text:string) {
  const sheet=document.querySelector('dialog[open]:not(#modal)')
  if(sheet) {
    const alert=sheet.querySelector<HTMLElement>('.dialog-error')??document.createElement('div')
    alert.className='dialog-error'
    alert.setAttribute('role','status')
    alert.textContent=text
    sheet.prepend(alert)
    clearTimeout(noticeTimer)
    noticeTimer=window.setTimeout(()=>alert.remove(),4800)
    return
  }
  const box=dialog.open?el('warning'):el('notice')
  box.hidden=false
  box.textContent=text
  if(box===el('notice')) {
    clearTimeout(noticeTimer)
    noticeTimer=window.setTimeout(()=>box.hidden=true,5200)
  }
}
function modal(title:string,html:string) {
  el('modal-title').textContent=title
  el('content').innerHTML=html+'<p class="danger" id="warning" role="alert" hidden></p>'
  el('content').scrollTop=0
  if(!dialog.open) dialog.showModal()
}
const sessionTools=document.createElement('div')
sessionTools.id='session-tools'
el('board').append(sessionTools)
const clockButton=document.createElement('button')
clockButton.dataset.do='timer'
sessionTools.append(clockButton)
const delivery=document.createElement('button')
delivery.hidden=true
delivery.dataset.do='retry'
delivery.setAttribute('aria-live','polite')
sessionTools.append(delivery)
let confirmation=0
function orderStatus(text='',retry=false) {
  clearTimeout(confirmation)
  delivery.textContent=text
  delivery.disabled=!retry
  delivery.hidden=!text
}
function syncPending() {
  const prior=room?.view&&api.pending(room)
  if(prior) orderStatus(tr('Check '+prior.command.type+' order · Retry','Comprobar la orden pendiente · Reintentar'),true)
  else if(!room?.view || !delivery.disabled) orderStatus()
}
async function submitOrder(cmd?:Command) {
  if(!room?.view) return
  orderStatus(tr('Sending order…','Enviando orden…'))
  try {
    const next=cmd?await api.change(room,cmd):await api.retry(room)
    receive(next,cmd)
    orderStatus(tr('Order confirmed','Orden confirmada'))
    confirmation=window.setTimeout(()=>orderStatus(),1800)
  } catch(error) {
    orderStatus()
    syncPending()
    if(!delivery.hidden) throw new Failure('No confirmation yet. Close any open panels and use Retry to check the original order.',503)
    throw error
  }
}
function updateClock() {
  const clock=room?.view&&room.clock
  clockButton.hidden=!clock
  clockButton.title=tr('Turn clock and grace period','Reloj de turnos y periodo de cortesía')
  if(clock) {
    const text=remaining(clock,api.now())
    if(text!==clockButton.textContent) clockButton.textContent=text
    clockButton.dataset.grace=String(text.startsWith(tr('Grace ','Cortesía ')))
  }
}
function profile() {
  updateClock()
  syncPending()
  document.body.classList.toggle("playing",!!room?.view)
  const guest=api.guest
  el('profile').textContent=api.managed?tr('Profile','Perfil'):(guest?undefined:api.user)??tr('Sign in','Iniciar sesión')
  el('profile').dataset.do=guest?'login':'account'
  el('register').hidden=!api.registrationOpen||!!room?.view||!!(api.user&&!guest)
  el('save').hidden=!canSave()
  el('profile').hidden=!!room?.view
  el('menu').hidden=!room?.view
}
function guestNote(link=false) {
  if(!api.guest) return ''
  const expires=api.guestExpiresAt
  const hours=expires?Math.ceil((expires-api.now())/3600000):undefined
  if(hours!==undefined&&hours<=0) return '<small>'+tr('Guest access expired. Reload to continue. Expired guest seats cannot be recovered.','La sesión de invitado ha caducado. Recarga para continuar. Las plazas caducadas no se pueden recuperar.')+'</small>'
  const time=hours===undefined?tr('14 days from creation','14 días desde la creación'):
    (hours>=48?count(Math.ceil(hours/24),'day','days','día','días'):hours+' h')+
    tr(' left · ',' hasta la caducidad · ')+new Date(expires!).toLocaleString(tr('en','es-ES'))
  const keep=api.registrationOpen?tr('Register here before expiry to keep your seats and saves on other devices.',
    'Regístrate antes de que caduque la sesión para conservar tus plazas y partidas en otros dispositivos.'):
    tr('Registration is closed. Guest seats and saves cannot be recovered after expiry.',
    'El registro está cerrado. No podrás recuperar tus plazas ni partidas cuando caduque la sesión.')
  return '<small>'+tr('Guest · ','Invitado · ')+time+'. '+keep+'</small>'+(link&&api.registrationOpen?
    '<button data-do="register">'+tr('Keep my games · Register','Conservar mis partidas · Registrarme')+'</button>':'')
}
function account(register=false) {
  if(!api.registrationOpen) register=false
  if(api.managed) return modal(tr('Your profile','Tu perfil'),'<p>'+tr(
    'Worlds on this server are saved to your signed-in account after every order. Your display name here is ',
    'Tus mundos se guardan en la cuenta de este servidor tras cada orden. Tu nombre visible es ')+
    '<b>'+escapeHtml(displayName(api.user!))+'</b>.</p><p>'+tr('Room codes work only for players with access to this server.',
    'Solo los jugadores con acceso a este servidor pueden usar los códigos de sala.')+'</p>')
  if(api.user && !api.guest) {
    return modal(tr('Your account','Tu cuenta'),'<p>'+tr('Signed in as ','Sesión iniciada como ')+
      '<b>'+escapeHtml(api.user)+'</b>. '+tr('Worlds are saved on this server after every order.',
      'Los mundos se guardan en este servidor tras cada orden.')+'</p><button data-do="logout">'+tr('Sign out','Cerrar sesión')+'</button>')
  }
  const signIn=tr('Sign in','Iniciar sesión'), create=tr('Create account','Crear cuenta')
  modal(register?create:signIn,`
    ${guestNote()}${api.guest&&!register?'<p>'+tr('Signing in to an existing account ends guest access without transferring any worlds.',
      'Si inicias sesión en una cuenta existente, perderás el acceso como invitado y tus mundos no se transferirán.')+'</p>':''}
    <form id="auth" class="stack" method="post" data-register="${register}">
      <label>${tr('Username','Usuario')}<input name="user" autocomplete="username" minlength="3" maxlength="24" required pattern="[A-Za-z0-9_\\-]{3,24}"></label>
      <label>${tr('Password','Contraseña')}<input name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="12" maxlength="128" required></label>
      ${register?'<small>'+tr('Use 3–24 letters, numbers, underscores or dashes, and at least 12 characters for your password.',
        'Usa de 3 a 24 letras sin tildes, números, guiones o guiones bajos. La contraseña debe tener 12 caracteres como mínimo.')+'</small>':''}
      <button class="gold" type="submit">${register?tr('Register','Registrarme'):signIn}</button>
    </form>
    ${api.registrationOpen?`<button data-do="${register?'login':'register'}">${register?tr('Use an existing account','Usar una cuenta existente'):create}</button>`:''}`)
}
function canSave() {
  return !api.managed&&room?.status==='active'&&room.players.length===1&&room.view?.me===0
}
function saveGame() {
  if(!canSave()) return
  const view=room!.view!
  modal(tr('Save game','Guardar partida'),`<p>${tr('Every order is saved automatically. Keep a named copy of this turn to return to it later.',
    'Cada orden se guarda automáticamente. Guarda una copia con nombre para volver a este turno más tarde.')}</p>
    <form class="stack" id="checkpoint">
    <label>${tr('Save name','Nombre de la partida')}<input name="name" maxlength="48" required value="${civs[view.self.civ].name} · ${displayDate(view.turn)}"></label>
    <button class="gold" type="submit">${tr('Save this turn','Guardar este turno')}</button></form>
    ${guestNote(true)}
    <button data-do="saves">${tr('Load a save','Cargar partida')}</button>`)
}
async function saves() {
  if(!api.user) return account()
  const entries=await api.saves()
  modal(tr('Load a save','Cargar partida'),`<p>${tr('Restoring opens a new world. Your current game and the original save are kept.',
    'La partida se cargará como un mundo nuevo. Conservarás la partida actual y la copia original.')}</p>
    ${entries.map(x=>`<div class="saved-row"><button class="choice" data-restore="${x.id}"><b>${escapeHtml(x.name)}</b><small>${mapName(x.mapSeed,x.frontier)} · ${term(civs[x.civ].name)} · ${term(difficultyNames[x.difficulty??'normal'])} · ${turnDate(x.turn)}</small><small>${new Date(x.saved).toLocaleString(tr('en','es-ES'))}</small></button>
    <button class="delete" data-delete="${x.id}" aria-label="${tr('Delete save','Eliminar partida')} ${x.id}">×</button></div>`).join('')||'<p>'+tr('No named saves yet. Choose Save game during a solo campaign to make one.',
      'Todavía no hay copias. Pulsa Guardar partida durante una campaña individual para crear una.')+'</p>'}
    ${guestNote(true)}`)
}
function shareLink() {
  const url=new URL(location.pathname,location.origin)
  url.hash='join='+room!.code+'&seats='+(room!.players.length+room!.bots+1)+'&taken='+room!.players.map(p=>p.civ).join(',')+(room!.mapSeed?'&seed='+room!.mapSeed:'')
  return url.href
}
function parseInvite(value:string) {
  const [code,...other]=value.trim().split(/#join=/i).pop()!.split('&')
  // Only a hint from a link. The server validates current availability at join.
  const params=new URLSearchParams(other.join('&'))
  const hint=Number(params.get('seed'))
  invitationSeed=validMapSeed(hint)?hint:undefined
  const count=Number(params.get('seats'))
  inviteSeats=Number.isInteger(count) && count>0 && count<=MAX_PLAYERS?count:0
  taken=(params.get('taken')??'').split(',').filter(x=>Object.hasOwn(civs,x)).slice(0,MAX_PLAYERS)
  if(taken.includes(id)) id=Object.keys(civs).find(key=>!taken.includes(key))!
  return code.replace(/[^0-9a-f]/gi,'').toUpperCase()
}
function showPlaying() {
  const box=document.getElementById('playing-track')
  if(!box) return
  const label=playingLabel(score,enabled,prefs.music)
  updateListener(dialog,score)
  if(box.textContent!==label) box.textContent=label
  const ready=score.readySamples()
  const banks=el('ready-samples')
  banks.hidden=!enabled||!ready.length
  if(!banks.hidden) banks.textContent='Stereo samples loaded · '+ready.join(' · ')
  for(const button of dialog.querySelectorAll<HTMLButtonElement>('[data-preview]')) {
    button.disabled=!enabled || !(button.dataset.preview==='nature'||button.dataset.preview==='shore'?prefs.ambience:prefs.effects)
  }
}
function soundPanel() {
  modal('Music and sound',`<button data-do="toggle">${enabled?'Mute all':'Enable audio'}</button>
    <label class="album">Soundtrack<select id="soundtrack">${Object.entries(soundtracks).map(([key,title])=>
      `<option value="${key}" ${key===soundtrack?'selected':''}>${title}</option>`).join('')}</select></label>
    <small id="playing-track"></small>
    <label>Music<input id="music" type="range" min="0" max="100" value="${Math.round(prefs.music*100)}"></label>
    <label>Ambient sounds<input id="ambience" type="range" min="0" max="100" value="${Math.round(prefs.ambience*100)}"></label>
    ${listeningControls()}
    <label>Sound effects<input id="effects" type="range" min="0" max="100" value="${Math.round(prefs.effects*100)}"></label>
    <div class="kicker">Preview sounds</div>
    <div class="row sound-tests"><button data-preview="nature">${icon('wood')} Nature</button>
      <button data-preview="march">${icon('guard')} March</button>
      <button data-preview="recruit">${icon('tower')} Recruit</button></div>
    <div class="row sound-tests"><button data-preview="shore">${icon('port')} Shore</button>
      <button data-preview="battle">${icon('treaty')} Battle</button>
      <button data-preview="trade">${icon('coin')} Trade</button></div>
    ${captionControls()}
    <small id="ready-samples" hidden></small>
    <small>Towns and music change with the era. Sound settings are saved on this device.</small>`)
  showPlaying()
}
function manageCity(id:number) {
  openCity(room!.view!,id,cmd=>void run(()=>send(cmd)),pickUnit)
}
function help() {
  modal('A race to Mars',`
    <h3>${turnDate(1)}</h3><p>Earth uses historical homelands. New World generates continents with balanced river starts. Shuffle the map to see another layout. The host chooses the map for everyone. Each civilization starts with 100 gold. Choose up to 15 rivals. Easy rivals favor peace, Normal rivals balance growth and diplomacy, and Hard rivals invest early in expansion and science. Select your settler, then found a city. The city governor starts building as technologies unlock. Train another settler to expand at least three hexes away.</p>
    <h3>Move across the world</h3><p>Select a unit and one of its six neighboring hexes highlighted for movement. Drag the world to pan. Zoom with the wheel or pinch. Select Go to for longer journeys or to move onto your own city or unit. Sailing opens coastal waters, Ocean navigation unlocks the open sea.</p>
    <p>Automate workers and explorers to take their actions at turn end. Improvements supply nearby cities within two hexes. Building another improvement replaces the current one. Rest to regain health.</p>
    <h3>Resources</h3><p>Each citizen automatically works one resource on the city hex or a neighboring hex. Fruit and deer provide food from the start. Learn Sailing to fish, or Masonry to work stone and gold. Open Local resources in a city to see its yields.</p>
    <p>Hover over a resource or select its hex to see details in the side panel. Open Map style and choose Nature to browse animals and trees or change how often wildlife appears. Wild animals leave the hex when a unit arrives. They have no effect on harvests.</p>
    <h3>Unit orders</h3><p>Choose Awaiting orders next to End turn to review idle units. New recruits appear first. Select a numbered stack to see every unit on its hex. Open Garrison in a city to review its defenders. Hover over a unit or city for details and quick orders. Zoom in to see a unit on watch or holding its ground. A badge shows its orders. Go to previews the path and travel time. The first turn uses remaining movement. A ≈ marks an estimate beyond sight. Sentry wakes if an enemy comes within two hexes. Fortify holds a fresh combat unit in place and raises its defense next turn. Recover rests until fully healed. Wait skips one turn. Use Wake to resume manual control.</p>
    <p>Look in a city’s Units tab for land, naval, air and civilian roles. Train ships in a coastal city. Fleets return to friendly ports with Go to. Aircraft can contest occupied hexes but cannot capture cities. A single-use unit retires after one clash.</p>
    <h3>Research and rule</h3><p>Pick a distant research goal and your scholars will learn the prerequisites. Agriculture is the opening default. Scholars then pursue Mars unless you select another goal. Society lets you establish a religion and change government. City panels let you spend gold and faith.</p>
    <h3>Living Frontiers</h3><p>In Solo, choose Living Frontiers to meet one AI at a river crossing. Settle at the harbor or walk inland for a shorter trip to the fair. Select an explorer and choose Seek neighbors. The explorer stops on contact. Open World to consider an agreement.</p>
    <h3>Other civilizations</h3><p>Explore to meet your neighbors. Under World, propose an alliance or declare war. A warrior entering an enemy tile contests it. Take an undefended city to keep its buildings. A civilization without cities or settlers falls.</p>
    <h3>End the age</h3><p>Build an orbital shipyard, fusion core and living habitat, then complete a Mars colony. The last independent civilization can also win. The calendar advances 100 years per turn and there is no turn limit.</p>
    <h3>Hosting a game</h3><p>Choose Host and a civilization, create a room and send the invite link to friends. Each friend needs a separate account or browser. Wait until their names appear, then start the game. Use My games to rejoin after disconnecting.</p><h3>Shared turns</h3><p>Orders take effect on the server. All human players must finish before the next harvest. Bots act then. Closing this window keeps your seat. ${api.managed?'This server saves your worlds to your signed-in account.':'Register during your 14-day guest session to make your worlds recoverable.'}</p>
    <p>Press M to focus the map. Move the cursor with Q W, A D and Z X. Shift and the arrows pan the view. Enter confirms the action shown in the inspector. Press G to preview a route or R to research.</p>
    <p>Keyboard shortcuts include N for the next unit, U for units awaiting orders, F to found a city, G for Go to and E to end the turn. On touchscreens, tap once to preview a route and again to confirm.</p>`)
}
function labelMap(v:View) {
  document.title='OpenDynasty · '+mapName(v.mapSeed,!!v.frontier)
  el('earth').setAttribute('aria-label',mapName(v.mapSeed,!!v.frontier)+tr(
    ' map, drag to pan, click a highlighted hex to move',' · Mapa. Arrastra para desplazarlo o pulsa M para usar el teclado.'))
}
function displayMenu() {
  modal(accessTitle(),accessSettings())
}
displayControls(()=>{
  if(room?.view) {
    labelMap(room.view)
    renderGame(false)
    map?.refresh()
  } else renderLobby()
  displayMenu()
})
function menu() {
  modal('OpenDynasty',`
    <button data-do="display">${accessTitle()}</button>
    ${fullscreenAction()}
    ${room?'<p>'+mapName(room.mapSeed,room.frontier)+(room.mapSeed?tr(' · Seed ',' · Semilla ')+room.mapSeed:'')+' · '+botLabel(room.bots,room.difficulty)+' · <b>'+room.code+'</b> · '+tr('Saved on the server','Guardado en el servidor')+'</p><button data-do="back" class="gold">'+tr('Return to worlds','Volver a tus mundos')+'</button>':''}
    ${room?.clock&&room.view?'<button data-do="timer">'+tr('Turn clock · ','Reloj de turnos · ')+remaining(room.clock,api.now())+'</button>':''}
    ${canSave()?'<button data-do="save">'+tr('Save game','Guardar partida')+'</button>':''}
    ${!api.managed&&api.user?'<button data-do="saves">'+tr('Load a save','Cargar partida')+'</button>':''}
    ${room?.view?`<button data-do="log">${tr('Chronicle','Crónica')}</button>
    <button data-do="motion" aria-pressed="${prefs.reduceMotion}">${tr('Reduce map motion','Reducir movimiento')} · ${prefs.reduceMotion?tr('On','Sí'):tr('Off','No')}</button>
    <button data-do="contrast" aria-pressed="${prefs.contrast}">${tr('High-contrast crests','Emblemas de alto contraste')} · ${prefs.contrast?tr('On','Sí'):tr('Off','No')}</button>
    <button data-do="calendar" aria-pressed="${prefs.calendar}">${tr('Show calendar years','Mostrar años del calendario')} · ${prefs.calendar?tr('On','Sí'):tr('Off','No')}</button>
    <small>${tr('Each turn spans 100 years of alternate history. Hiding dates keeps the same pace.','Cada turno representa 100 años de historia alternativa. Ocultar las fechas conserva el ritmo de juego.')}</small>
    <button data-do="keys">${tr('Map keys','Teclas del mapa')} · M</button>
    <button data-do="inspect">${tr('Unit formations · 3D view','Formaciones · Vista 3D')}</button><button data-do="grid">${prefs.grid?tr('Hide hex grid','Ocultar cuadrícula'):tr('Show hex grid','Mostrar cuadrícula')}</button>`:''}
    ${guestNote()}
    <button data-do="account">${api.managed?tr('Profile','Perfil'):api.guest&&api.registrationOpen?tr('Keep my worlds · Register','Conservar mis mundos · Registrarme'):api.user?tr('Account · ','Cuenta · ')+api.user:tr('Sign in','Iniciar sesión')}</button>
    ${room?.view?.frontier?'<button data-do="reset-tips">'+tr('Show frontier tips','Mostrar consejos de frontera')+'</button>':''}
    <button data-do="help">${tr('How to play','Cómo jugar')}</button>
    <button data-do="mix">${tr('Music and sound settings','Ajustes de música y sonido')}</button>
    ${room?'<button data-do="leave">'+tr('Leave this world permanently','Abandonar este mundo definitivamente')+'</button>':''}
    <div class="between"><a href="./source.zip">${tr('Source code','Código fuente')}</a>${api.managed?'':'<a href="./atlas.html" target="_blank" rel="noopener">'+tr('Art studies','Estudios de arte')+'</a>'}</div>
    <small>OpenDynasty ${version} · ${tr('AGPL-3.0-only code · CC BY-SA 4.0 original art and music','Código AGPL-3.0-only · Arte y música originales CC BY-SA 4.0')}</small>`)
}
function renderLobby() {
  profile()
  el('lobby').hidden=false
  el('game').hidden=true
  el('resources').innerHTML=''
  const preview=previewSeed()
  document.title='OpenDynasty · '+mapName(preview,frontier)
  const seats=room?room.players.length+room.bots:mode==='join'?Math.max(inviteSeats,taken.length+1):frontier?2:bots+1
  displayWorld(preview,seats)
  if(room) {
    waiting(room,api.user!)
    const seat=room.players.findIndex(p=>p.user===api.user)
    spin(room.players[seat]?.civ??id,Math.max(0,seat))
  }
  else {
    if(mode==='join'&&taken.includes(id)) id=Object.keys(civs).find(key=>!taken.includes(key))!
    lobby(id,mode,rooms,bots,invite,api.managed,mode==='join'?taken:[],preview,difficulty,frontier,clockMinutes)
    if(mode==='resume'&&api.guest) el('settings').insertAdjacentHTML('afterbegin',guestNote(true))
    spin(id,mode==='join'?taken.length:0,frontier?frontierSites(true).frontier.harbor:undefined)
  }
}
function clearWorld() {
  closeEmpire()
  cursor.stop()
  clearCaption()
  score.setLocation()
  tray.reset()
  closeCity()
  document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(x=>x.close())
  map?.destroy()
  room=null
  map=null
  lastReport=''
  dismissedOrders=''
  el('report').replaceChildren()
  s={unit:null,tile:0,section:'land',route:false}
}
async function home(keepInvite=false) {
  clearWorld()
  if(!keepInvite) {
    invite='';taken=[];inviteSeats=0;invitationSeed=undefined
    history.replaceState(null,'',location.pathname)
  }
  score.setFrontier(false)
  score.setEra(0)
  rooms=[]
  mode='solo';bots=3;frontier=false;clockMinutes=0
  renderLobby()
  rooms=await api.list()
  mode=keepInvite?'join':rooms.length?'resume':'solo'
  renderLobby()
}
function select(tile:number,unit:number|null=null,focus=false) {
  cursor.stop()
  s={tile,unit,section:'land',route:false}
  if(focus) map?.focus(tile)
}
function first(v:View) {
  const mine=unitsOf(v)
  const unit=awaiting(v)[0]
  const tile=unit?.tile??citiesOf(v)[0]?.tile??mine[0]?.tile??0
  select(tile,unit?.id??null,true)
}
function renderGame(reset=true) {
  const v=room!.view!,p=v.self
  const u=unitsOf(v).find(x=>x.id===s.unit)
  const interactive=!p.ready&&!p.eliminated&&v.winner===null
  if(!u||!interactive) s.route=false
  legal=u && interactive && available(u) && !s.route?availableMoves(u,p,v.units,v.cities,v.relations,v.improvements):[]
  const town=citiesOf(v).find(c=>c.tile===s.tile)
  tray.describe(s.section!=='land'?term(sections[s.section]):u?term(roster[u.kind].name):town?.name??tr('Map details','Detalles del mapa'))
  const details=el('details')
  const restore=reset?undefined:rememberPanel(details,actions)
  actions=[]
  el('resources').innerHTML=resources(v)
  el('date').innerHTML=dateCard(v)
  const directory=el('open-empire'), label=tr('Empire','Imperio')
  directory.setAttribute('aria-label',label)
  directory.title=label+' (I)'
  directory.innerHTML=icon('search')+'<span>'+label+'</span>'
  refreshEmpire(v)
  el('tabs').innerHTML=Object.entries(sections).map(([k,label])=>`<button data-tab="${k}" aria-pressed="${s.section===k}">${term(label)}</button>`).join('')
  const priorStrip=el('details').querySelector('.unitlist')?.scrollLeft??0
  const content=council(v,s,actions,map?.selectedWildlife(v,s.tile))
  // Preserve native typing, selection and IME composition on unrelated polls.
  if(reset || content!==lastDetails) details.innerHTML=content
  lastDetails=content
  const strip=el('details').querySelector<HTMLElement>('.unitlist')
  if(strip) {
    strip.scrollLeft=priorStrip
    const active=strip.querySelector<HTMLElement>('button[aria-pressed=true]')
    if(active && reset) {
      const row=strip.getBoundingClientRect(), pos=active.getBoundingClientRect()
      if(pos.right>row.right) strip.scrollLeft+=pos.right-row.right
      if(pos.left<row.left) strip.scrollLeft+=pos.left-row.left
    }
  }
  if(reset) details.scrollTop=0
  const queue=awaiting(v), open=queue.length
  const others=v.players.filter(x=>!x.bot&&!x.ready&&!x.eliminated)
  el('footer').innerHTML=v.winner!==null?
    '<button data-do="result" class="gold">View outcome</button>':p.eliminated?
    '<button data-do="back">Civilization lost · Worlds</button>':p.ready?
    '<div class="between"><b>Orders submitted</b><small>Waiting for '+others.length+' · '+others.map(x=>civs[x.civ].name).join(', ')+'</small></div>':
    `<div class="order-tools">
       <button data-do="orders" aria-label="${term('Units awaiting orders')} · ${open}" title="${term('Units awaiting orders')} (U)">
         <b>${open}</b><span>${open?tr('Awaiting<br>orders','Sin<br>órdenes'):tr('All orders<br>given','Órdenes<br>dadas')}</span></button>
       <button data-do="next" aria-label="${term('Next unit')}" title="${term('Next unit')} (N)" ${open?'':'disabled'}>${icon('next')}</button>
     </div><button data-do="end" class="gold">${term('End turn')} ${icon('next')}</button>`
  const story=report(v,queue,dismissedOrders)
  if(story!==lastReport) {
    lastReport=story
    el('report').innerHTML=story
  }
  restore?.(actions)
  refreshRoster(v)
  el('board').classList.toggle('route',s.route)
  score.setLocation(v,s.tile)
  map?.update(v,s.tile,s.unit,legal,s.route)
  cursor.render()
  refreshCaption()
  const lostCity=refreshCity(v)
  if(lostCity) message(lostCity+' is no longer under your control.')
  refreshResearch(v)
}
function pickUnit(id:number) {
  const v=room?.view
  const u=v?.units.find(x=>x.owner===v.me&&x.id===id)
  if(!u) return
  dialog.close()
  tray.reveal()
  select(u.tile,u.id,true)
  score.play('select')
  renderGame()
}
function showRoster(v:View,tile?:number) {
  const content=tile===undefined?orderList(v,s.unit):stackList(v,tile,s.unit)
  modal(tile===undefined?term('Units awaiting orders'):tr('Units on this hex','Unidades en este hexágono'),`<div class="unit-review" data-group="${tile??'orders'}">${content}</div>`)
}
function refreshRoster(v:View) {
  if(!dialog.open) return
  const list=dialog.querySelector<HTMLElement>('.unit-review')
  if(!list) return
  const group=list.dataset.group!
  if(group!=='orders' && !unitsOf(v).some(u=>u.tile===+group)) {
    dialog.close()
    return message('You no longer have units on this hex.')
  }
  const html=group==='orders'?orderList(v,s.unit):stackList(v,+group,s.unit)
  const active=(document.activeElement as HTMLElement)?.dataset
  const selector=active?.pickUnit?`[data-pick-unit="${active.pickUnit}"]`:active?.city?`[data-city="${active.city}"]`:''
  const y=el('content').scrollTop
  list.innerHTML=html
  if(selector) {
    const target=list.querySelector<HTMLButtonElement>(selector)
    if(!target) message('The selected item is no longer in this list.')
    const fallback=list.querySelector<HTMLButtonElement>('button')??dialog.querySelector<HTMLButtonElement>('[data-do="close"]')
    ;(target??fallback)?.focus({preventScroll:true})
  }
  el('content').scrollTop=y
}
function outcome() {
  const v=room!.view!
  if(v.winner===null) return
  modal(v.winner===v.me?tr('Victory','Victoria'):tr('The campaign ends','Fin de la campaña'),`<h3>${civs[v.players[v.winner].civ].name} · ${turnDate(v.turn)}</h3>
    <p>${escapeHtml(term(v.reason))}</p>${v.players.map(x=>`<div class="between line"><b>${civs[x.civ].name}</b><span>${x.eliminated?term('Fallen'):x.progress+tr('% toward Mars','% hacia Marte')}</span></div>`).join('')}
    <button data-do="back" class="gold">${tr('Return to worlds','Volver a tus mundos')}</button><button data-do="close">${tr('Inspect Earth','Ver el mapa')}</button>`)
}
function receive(next:Room,cmd?:Command) {
  const before=room?.code===next.code?room.view:null
  const v=next.view
  room=next
  profile()
  if(!v) return renderLobby()
  displayWorld(v.mapSeed,v.players.length)
  document.title='OpenDynasty · '+mapName(v.mapSeed,!!v.frontier)
  const changed=before?.turn!==v.turn
  const lost=before && !cmd && selectionLost(before,v,s.tile,s.unit)
  if(!map) {
    dialog.close()
    el('lobby').hidden=true
    el('game').hidden=false
    labelMap(v)
    map=new EarthMap(el('earth') as HTMLCanvasElement,el('mini') as HTMLCanvasElement,
      (tile,label)=>void run(()=>onTile(tile,label)),el('survey'),action=>void run(()=>quickOrder(action)))
    map.onCamera=(x,y,size)=>score.listener.setCamera(x,y,size)
  }
  const u=unitsOf(v).find(x=>x.id===s.unit)
  if(changed) {
    const section=s.section
    first(v)
    if(before) s.section=section
  }
  else if(u) s.tile=u.tile
  else s.unit=null
  if(cmd) s.route=false
  score.setFrontier(!!v.frontier)
  score.setEra(v.self.era)
  const fresh=freshEvents(before,v)
  const highlights=eventHighlights(fresh)
  // Prefer one urgent cue per update, even after a slow multiplayer poll.
  // The complete seat-local list stays available in the chronicle.
  const result=milestoneBatch(before,v,fresh)
  if(v.winner!==null&&before?.winner!==v.winner) {
    closeCity()
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(x=>x.close())
    outcome()
    if(result) score.play(result.cue,result.response)
  } else if(!before) score.play('join')
  else {
    const learned=v.self.techs.length>before.self.techs.length
    const recruited=changed && awaiting(v).some(x=>x.trained===v.turn)
    const headline=highlights[0]
    const manual=cmd?.type==='move'||cmd?.type==='goto'||cmd?.type==='seek'
    const move=(changed||manual)?movementCue(before,v):undefined
    if(result) score.play(result.cue,result.response)
    else if(learned) score.play('research')
    else if(recruited) score.play('recruit')
    else if(move) score.move(move.unit,move.to)
    else if(changed) score.play('turn')
    else if(cmd) score.play(cmd.type==='found'?'found':
      ['improve','build','festival','rush'].includes(cmd.type)?'build':'select')
    if(!result || !captionsEnabled()) {
      if(headline && highlights.length>1) {
        const n=highlights.length-1
        message(newsText(headline)+' · '+count(n,'more report','more reports','informe más','informes más')+tr(' in Chronicle',' en la crónica'))
      } else if(learned) message('Discovered '+techs[v.self.techs.at(-1)!].name)
      else if(headline && headline!==fresh.at(-1)) message(newsText(headline))
    }
  }
  renderGame((changed&&s.section==='land')||cmd?.type==='found'||cmd?.type==='build'||cmd?.type==='research')
  if(fresh.length) map?.effects(fresh)
  if(lost) message(lost)
  if(cmd?.type==='found') {
    const city=citiesOf(v).find(c=>c.tile===s.tile)
    if(city) manageCity(city.id)
  }
  if(result) showCaption(result)
}
function enter(next:Room) {
  history.replaceState(null,'','#'+next.code)
  receive(next)
}
async function send(cmd:Command) {
  if(!room?.view||room.view.self.ready||room.view.winner!==null) return
  if(cmd.type==='found') {
    const field=document.querySelector<HTMLInputElement>('#found-name')
    if(field?.dataset.unit===String(cmd.unit) && field.value.trim())
      cmd={...cmd,name:cityName(field.value,citiesOf(room.view))}
  }
  if(cmd.type==='upgrade') {
    const v=room.view, id=cmd.unit, unit=v.units.find(x=>x.owner===v.me&&x.id===id)
    if(!unit) return
    const {price,problem,cancelled}=upgradeQuote(unit,cmd.choice,v.self,v.cities)
    if(problem) return message(term(problem))
    if(!confirm(tr('Upgrade ','¿Mejorar ')+term(roster[unit.kind].name)+tr(' to ',' a ')+term(roster[cmd.choice].name)+tr(' for ',' por ')+price+tr(' gold? ',' de oro? ')+
      term('Uses all movement.')+(cancelled?tr(' Cancels ',' Cancela ')+term(cancelled)+'.':''))) return
  }
  if(cmd.type==='move') {
    const forecast=battleForecast(room.view,cmd.unit,cmd.tile)
    if(forecast&&!confirm(forecast.text+tr('\nContinue?','\n¿Continuar?'))) return
  }
  if(cmd.type==='tradition') {
    const name=document.querySelector<HTMLInputElement>('#heritage-name')?.value.trim()
    if(!room.view.self.heritage&&!confirm(tr('This tradition will last for the whole campaign. Continue?','Esta tradición durará toda la campaña. ¿Continuar?'))) return
    if(name) cmd={...cmd,name}
  }
  if(cmd.type==='religion'&&!confirm(tr('Found '+cmd.choice+'? Your faith will last for the rest of the campaign.','¿Fundar '+term(cmd.choice)+'? Tu fe durará toda la campaña.'))) return
  if(cmd.type==='diplomacy'&&cmd.choice==='war'&&!confirm(tr('Declare war on ','¿Declarar la guerra a ')+civs[room.view.players[cmd.player].civ].name+'?')) return
  return submitOrder(cmd)
}
function quickOrder(action:HoverAction) {
  const view=room?.view
  if(!view) return
  if(action.type==='city') {
    const city=citiesOf(view).find(c=>c.id===action.city)
    if(!city) return
    select(city.tile)
    renderGame()
    return manageCity(city.id)
  }
  const u=unitsOf(view).find(x=>x.id===action.unit)
  if(!u) return
  if(action.type==='select') tray.reveal()
  select(u.tile,u.id)
  s.route=action.type==='route'
  renderGame()
  if(action.type!=='select' && action.type!=='route') return send(action)
  score.play('select')
}

async function onTile(tile:number,cityLabel:boolean) {
  const v=room!.view!
  const here=unitsOf(v).filter(x=>x.tile===tile)
  const city=citiesOf(v).find(c=>c.tile===tile)
  if(s.route&&s.unit!==null && tile!==s.tile) return send({type:'goto',unit:s.unit,tile})
  if(s.unit!==null&&legal.includes(tile)&&!here.length&&!city)
    return send({type:'move',unit:s.unit,tile})
  if(here.length>1&&!(city&&cityLabel)) {
    score.play('select')
    return showRoster(v,tile)
  }
  if(city) {
    select(tile)
    renderGame()
    score.play('select')
    return manageCity(city.id)
  }
  const chosen=here[0]
  if(chosen) tray.reveal()
  select(tile,chosen?.id??null)
  score.play('select')
  renderGame()
}
async function run(work:()=>void|Promise<void>) {
  if(busy) return message('Waiting for the server. Your next action has not been sent.')
  busy=true
  try {await work()}
  catch(error) {
    if(error instanceof Failure && error.status===409 && room) {
      try {receive(await api.read(room.code))} catch { /* retain the error and current view */ }
    }
    if(error instanceof Failure && mode==='join' && !room && error.message.includes('chose that civilization')) {
      taken=[...new Set([...taken,id])].slice(-MAX_PLAYERS)
      renderLobby()
    }
    message(error instanceof Failure ? error.message : 'Connection interrupted. Refresh to check the latest saved state.')
  } finally {busy=false}
}
async function create() {
  if(!muted) sound(true)
  if(mode==='join') {
    if(!/^[A-F0-9]{8}$/.test(invite)) throw new Failure('Enter the eight-character code or paste the invitation link.',400)
    if(rooms.some(entry=>entry.code===invite)) throw new Failure('You already have a seat here. Open My games to return. A second player needs their own browser or device.',409)
    try {return enter(await api.join(id,invite))}
    finally {profile()}
  }
  const scenario=mode==='solo'&&frontier
  const made=await api.create(id,scenario?1:bots,seed,difficulty,mode==='host'?clockMinutes:0)
  seed=undefined
  frontier=false
  if(mode==='solo') {
    try {return enter(await api.start(made,scenario))}
    catch(error) {enter(made);throw error}
  }
  enter(made)
}
async function control(key:string) {
  const v=room?.view
  switch(key) {
    case 'retry':return submitOrder()
    case 'timer': {
      if(!room?.clock) return
      const clock=room.clock
      return modal(tr('Turn clock','Reloj de turnos'),`<p>${pace(clock)} · ${remaining(clock,api.now())}</p>
        <p>${tr('During grace you can still give orders. After grace, the next visit or update ends unfinished turns. Existing routes continue and everyone keeps their seat.',
          'Durante el periodo de cortesía aún puedes dar órdenes. Al terminar, la siguiente visita o actualización cierra los turnos pendientes. Se mantienen las rutas y las plazas.')}</p>
        <p>${tr('Pausing freezes the countdown. Everyone can still issue orders and finish the turn.',
          'La pausa detiene el reloj. Todos pueden seguir dando órdenes y terminar el turno.')}</p>
        ${api.user===room.host?`<button data-do="clock-toggle">${clock.remainingMs===undefined?tr('Pause clock','Pausar reloj'):tr('Resume clock','Reanudar reloj')}</button>`:
          '<small>'+tr('Only the host can pause or resume.','Solo el anfitrión puede pausar o reanudar el reloj.')+'</small>'}`)
    }
    case 'clock-toggle':
      if(room?.clock) receive(await api.clock(room,room.clock.remainingMs===undefined))
      return dialog.close()
    case 'save':return saveGame()
    case 'saves':return saves()
    case 'display':return displayMenu()
    case 'motion':case 'contrast':case 'calendar': {
      const flag=key==='motion'?'reduceMotion':key
      prefs[flag]=!prefs[flag]
      writePref(flag,String(prefs[flag]))
      if(flag==='calendar'&&v) renderGame(false)
      else {applyDisplay();map?.refresh()}
      menu()
      el('content').querySelector<HTMLButtonElement>('[data-do="'+key+'"]')?.focus()
      return
    }
    case 'grid':prefs.grid=!prefs.grid;writePref('grid',String(prefs.grid));map?.refresh();dialog.close();return
    case 'mapstyle':
    case 'inspect':dialog.close();return inspect(v!,s.unit,()=>{map?.refresh();renderGame(false)},key==='inspect')
    case 'copy':{
      const link=shareLink()
      try {await navigator.clipboard.writeText(link);message(tr('Invitation link copied. Wait for your friends to appear here.','Enlace de invitación copiado. Espera a que aparezcan tus amigos.'))}
      catch {modal(tr('Share this room','Compartir sala'),'<label>'+tr('Invite link','Enlace de invitación')+'<input readonly id="invite-link"></label>');const box=el('invite-link') as HTMLInputElement;box.value=link;box.select()}
      return
    }
    case 'mix':return soundPanel()
    case 'sound-captions':return toggleCaptions(dialog.querySelector<HTMLElement>('[data-do="sound-captions"]')!)
    case 'pin-sound':score.listener.pin(true);return showPlaying()
    case 'follow-sound':score.listener.pin(false);return showPlaying()
    case 'toggle':sound(!enabled);return soundPanel()
    case 'create':return create()
    case 'start':return enter(await api.start(room!))
    case 'close':return dialog.close()
    case 'menu':return menu()
    case 'reset-tips':resetTips();dialog.close();s.section='land';return renderGame()
    case 'help':return help()
    case 'account':return account(!!api.guest)
    case 'register':return account(true)
    case 'login':return account()
    case 'logout':await api.identify('logout');return home()
    case 'back':return home()
    case 'leave':
      if(!room || !confirm(tr('Leave this world permanently? A bot will take your seat. If you are the last human, the server will delete the world.',
        '¿Abandonar este mundo definitivamente? La IA ocupará tu plaza. Si no queda ningún jugador humano, el servidor eliminará el mundo.'))) return
      await api.leave(room)
      return home()
    case 'sound':sound(!enabled);return
    case 'overview':{
      const button=el('overview')
      const expand=button.getAttribute('aria-expanded')!=='true'
      button.setAttribute('aria-expanded',String(expand))
      button.textContent=expand?tr('Hide world map','Ocultar mapa mundial'):tr('World map','Mapa mundial')
      return
    }
    case 'keys':dialog.close();cursor.start();return
    case 'center':return map?.focus(s.tile)
    case 'out':return map?.zoom(.8)
    case 'in':return map?.zoom(1.25)
    case 'route':{
      const unit=v?.units.find(u=>u.id===s.unit && u.owner===v.me)
      if(!unit || unit.stance || unit.asleep || unit.auto || unit.target!==null) return
      s.route=!s.route
      return renderGame(false)
    }
    case 'result':return outcome()
    case 'end':return send({type:'end'})
    case 'dismiss-orders':
      dismissedOrders=el('report').querySelector<HTMLElement>('[data-alert]')?.dataset.alert??''
      return renderGame(false)
    case 'orders':return showRoster(v!)
    case 'stack':return showRoster(v!,s.tile)
    case 'next':{
      const list=awaiting(v!)
      if(!list.length) return
      const u=list[(list.findIndex(x=>x.id===s.unit)+1)%list.length]
      if(u) {tray.reveal();select(u.tile,u.id,true);renderGame()}
      return
    }
    case 'economy':return modal(tr('Empire income','Ingresos del imperio'),summary(v!))
    case 'empire':
    case 'timeline':
      if(!v)return
      dialog.close();cursor.stop()
      return openEmpire(v,(tile,id)=>{tray.reveal();select(tile,id??null,true);renderGame()},
        cmd=>void run(()=>send(cmd)),key==='timeline')
    case 'log':return modal(tr('Chronicle','Crónica'),'<button data-do="timeline">'+tr('Campaign timeline','Cronología de la campaña')+'</button>'+v!.self.news.slice().reverse().map(e=>
      `<div class="line"><small>${turnDate(e.turn)}${e.kind&&e.kind!=='report'?' · '+escapeHtml(e.kind):''}</small><p>${escapeHtml(newsText(e))}</p>
      ${e.tile===undefined?'':'<button data-focus="'+e.tile+'">'+tr('Locate','Localizar')+'</button>'}</div>`).join(''))
  }
}
document.addEventListener('submit',e=>{
  e.preventDefault()
  const form=e.target as HTMLFormElement
  if(form.id==='found-city') {
    const button=form.querySelector('button')!
    if(!button.disabled) void run(()=>send(actions[Number(button.dataset.action)]))
    return
  }
  if(form.id==='checkpoint') {
    return void run(async()=>{
      await api.save(room!,String(new FormData(form).get('name')))
      dialog.close();message(tr('Saved this turn. Find it under My games → Load a save.','Turno guardado. Vuelve a él desde Mis partidas → Cargar partida.'))
    })
  }
  if(form.id!=='auth') return
  const register=form.dataset.register==='true'
  if(!register&&api.guest&&!confirm(tr('Signing in abandons any guest worlds. Continue?','Si inicias sesión, perderás tus mundos de invitado. ¿Continuar?'))) return
  void run(async()=>{
    await api.identify(register?'register':'login',Object.fromEntries(new FormData(form)))
    dialog.close()
    if(register&&room) receive(await api.read(room.code))
    else await home(mode==='join'&&!room&&!!invite)
  })
})
document.addEventListener('input',e=>{
  const input=e.target as HTMLInputElement
  if(input.id==='clock-minutes') clockMinutes=Number(input.value)
  if(input.id==='find-nation') return filterNations(input.value)
  if(input.id==='code') {
    const previous=taken.join(','), priorSeed=invitationSeed, priorSeats=inviteSeats
    invite=parseInvite(input.value)
    if(invite.length===8) input.value=invite
    if(previous!==taken.join(',')||priorSeed!==invitationSeed||priorSeats!==inviteSeats) {
      renderLobby()
      const field=el('code') as HTMLInputElement
      field.focus()
      field.setSelectionRange(field.value.length,field.value.length)
    }
  }
  if(input.id==='music'||input.id==='effects'||input.id==='ambience') {
    const level=input.valueAsNumber/100
    prefs[input.id]=level
    writePref(input.id,String(level))
    if(input.id==='music') score.setMusicVolume(level)
    else if(input.id==='ambience') score.setAmbienceVolume(level)
    else score.setEffectsVolume(level)
    if(!enabled) {sound(true);el('content').querySelector('[data-do="toggle"]')!.textContent='Mute all'}
    showPlaying()
  }
  if(input.id==='bots' || input.id==='difficulty') {
    if(input.id==='bots') {
      bots=+input.value
      displayWorld(seed,bots+1)
      spin(id)
    } else if(validDifficulty(input.value)) difficulty=input.value
    el('ai-hint').textContent=levelHint(difficulty,bots)
  }
  if(input.id==='event-motif'&&isMilestone(input.value)) el('preview-motif').dataset.preview=input.value
  if(input.id==='soundtrack' && isSoundtrack(input.value)) {
    soundtrack=input.value
    writePref('soundtrack',soundtrack)
    score.setSoundtrack(soundtrack)
    if(!enabled) {sound(true);el('content').querySelector('[data-do="toggle"]')!.textContent='Mute all'}
    showPlaying()
  }
})
document.addEventListener('click',e=>{
  const button=(e.target as Element).closest('button')
  if(!button||button.disabled||button.type==='submit'&&button.form) return
  if(button.closest('dialog:not(#modal)')) return
  const d=button.dataset
  if(e.detail>1 && (d.do==='end'||d.action!==undefined)) return
  void run(async()=>{
    if(isMilestone(d.preview)) return void score.preview(d.preview)
    if(d.preview==='nature'||d.preview==='march'||d.preview==='recruit'||d.preview==='shore'||d.preview==='battle'||d.preview==='trade') return void score.preview(d.preview)
    if(d.pickUnit) return pickUnit(+d.pickUnit)
    if(d.do) return control(d.do)
    if(d.hideTip) {dismissTip(d.hideTip);return renderGame(false)}
    if(d.mode) {
      if(frontier) {frontier=false;seed=undefined}
      mode=d.mode as Mode
      if(mode==='host') bots=0
      if(mode==='solo') bots=3
      if(mode==='resume') rooms=await api.list()
      if(mode!=='join'&&location.hash.startsWith('#join=')) history.replaceState(null,'',location.pathname)
      return renderLobby()
    }
    if(d.delete && confirm(tr('Delete this named save? Other worlds will remain unchanged.','¿Eliminar esta partida guardada? Los demás mundos se conservarán.'))) {
      await api.remove(+d.delete)
      return saves()
    }
    if(d.restore) {
      if(!muted) sound(true)
      const next=await api.restore(+d.restore)
      clearWorld()
      return enter(next)
    }
    if(d.resume) {if(!muted) sound(true);return enter(await api.read(d.resume))}
    if(d.map && !room && (mode==='host'||mode==='solo')) {
      if(d.map==='earth'&&!seed || d.map==='new'&&seed&&!frontier || d.map==='frontier'&&frontier) return
      const position=el('roster').scrollTop
      const term=(el('find-nation') as HTMLInputElement).value
      if(d.map!=='shuffle') frontier=mode==='solo'&&d.map==='frontier'
      seed=d.map==='earth'?undefined:d.map==='frontier'?17:randomMap()
      renderLobby()
      if(term) {
        (el('find-nation') as HTMLInputElement).value=term
        filterNations(term)
      }
      el('roster').scrollTop=position
      document.querySelector<HTMLButtonElement>(`[data-map="${d.map}"]`)?.focus({preventScroll:true})
      score.play('select')
      return
    }
    if(d.civ) {
      id=d.civ
      document.querySelectorAll<HTMLElement>('[data-civ]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.civ===id)))
      describe(id,previewSeed(),mode==='join',frontier);spin(id,mode==='join'?taken.length:0,frontier?frontierSites(true).frontier.harbor:undefined);score.play('select')
      return
    }
    if(d.action!==undefined) return send(actions[+d.action])
    if(d.tab) {
      tray.reveal()
      s.section=d.tab as Section
      if(s.section==='science') openResearch(room!.view!,choice=>void run(()=>send({type:'research',choice})))
    }
    else if(d.focus) {dialog.close();select(+d.focus,null,true)}
    else if(d.unit) return pickUnit(+d.unit)
    else if(d.city) {
      const c=citiesOf(room!.view!).find(x=>x.id===Number(d.city))
      if(!c) return
      dialog.close()
      select(c.tile,null,true);manageCity(c.id)
    } else return
    renderGame()
  })
})
document.addEventListener('keydown',e=>{
  if(e.isComposing || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
  if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||!room?.view) return
  if(cursor.key(e)) {e.preventDefault();return}
  if(e.repeat) return
  const key=e.key.toLowerCase()
  if(key==='r') return el('tabs').querySelector<HTMLButtonElement>('[data-tab=science]')?.click()
  if(key==='escape'&&s.route) {s.route=false;renderGame();return}
  if(key==='f'&&s.unit&&room.view.units.some(u=>u.id===s.unit&&roster[u.kind].skill==='found'))
    return void run(()=>send({type:'found',unit:s.unit!}))
  const choice=({i:'empire',e:'end',n:'next',u:'orders',g:'route',escape:'menu','?':'help','+':'in','-':'out'} as Record<string,string>)[key]
  if(choice) void run(()=>control(choice))
})
window.setInterval(updateClock,1000)
window.setInterval(async()=>{
  if(dialog.open) showPlaying()
  if(polling||busy||!room||document.hidden||room.status==='finished'||(room.view&&room.players.length===1)) return
  const old=room
  polling=true
  try {
    const next=await api.poll(old)
    if(!('unchanged'in next)&&room===old&&!busy&&next.revision>old.revision) receive(next)
  } catch(error) {
    if(room===old&&!busy) message(error instanceof Failure?error.message:'Connection interrupted. Retrying…')
  } finally {polling=false}
},1800)
// Reloaded worlds need a fresh user gesture before the browser permits playback.
function unlockAudio(e:KeyboardEvent|PointerEvent) {
  if(!room?.view || muted || (e.target as Element)?.closest?.('#sound,[data-do="toggle"]')) return
  if(e instanceof KeyboardEvent && (e.isComposing || e.repeat || e.altKey || e.ctrlKey || e.metaKey ||
    ['Escape','Shift','Meta','Control','Alt'].includes(e.key))) return
  if(!enabled) sound(true)
  else score.resume()
}
document.addEventListener('pointerdown',unlockAudio,true)
document.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse') unlockAudio(e)},true)
document.addEventListener('keydown',unlockAudio,true)
window.addEventListener('pagehide',event=>{if(!event.persisted) score.dispose()})
// Same-document navigation only changes the fragment. Re-enter through the
// normal boot sequence so the list, identity and invitation are refreshed.
window.addEventListener('hashchange',()=>{
  if(/^#join=[a-f0-9]{8}(&|$)/i.test(location.hash)) location.reload()
})
renderLobby()
el('lobby').inert=true
void run(async()=>{
  // The world list can arrive after identity. Keep the setup controls
  // inert until both requests settle, so the second render cannot undo a pick.
  try {
    await api.identify('session')
    profile()
    rooms=await api.list()
  } finally {el('lobby').inert=false}
  const code=location.hash.slice(1)
  if(/^join=[a-f0-9]{8}(&|$)/i.test(code)) {
    invite=parseInvite(location.hash)
    if(rooms.some(entry=>entry.code===invite)) {
      enter(await api.read(invite))
      message(tr('You already have a seat. A second player needs a separate browser or device.','Ya tienes una plaza. El otro jugador necesita otro navegador o dispositivo.'))
      return
    }
    mode='join'
    return renderLobby()
  }
  if(rooms.some(entry=>entry.code===code)) return enter(await api.read(code))
  if(rooms.length) mode='resume'
  renderLobby()
  if(api.guestEnded || (!api.user && /^[0-9A-F]{8}$/.test(code))) {
    modal(tr('World access','Acceso a los mundos'),`<p>${tr('Sign in to recover worlds saved to your account. An expired or cleared guest session cannot be recovered with a room code.',
      'Inicia sesión para recuperar los mundos de tu cuenta. El código de sala no permite recuperar una sesión de invitado caducada o eliminada.')}</p>
      <button data-do="login">${tr('Sign in','Iniciar sesión')}</button><button data-do="close">${tr('Start fresh','Empezar de nuevo')}</button>`)
  }
})
