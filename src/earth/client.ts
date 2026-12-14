// SPDX-License-Identifier: AGPL-3.0-only
import './hover.css'
import { displayWorld, validMapSeed } from './geography.ts'
import type { HoverAction } from './hover.ts'
import { combatCue, readyForOrders as available } from './duty.ts'
import { roster } from './roster.ts'
import { Failure, Server } from './api.ts'
import { Soundscape } from './audio.ts'
import { civs, techs, year } from './content.ts'
import { citiesOf, council, dateCard, resources, sections, summary, unitsOf, type Section, type Selection } from './council.ts'
import { globe } from './globe.ts'
import { icon } from './icons.ts'
import { cityName, escapeHtml } from './names.ts'
import { byId as el, describe, displayName, filterNations, lobby, mapName, waiting, type Mode } from './lobby.ts'
import { openCity, refreshCity, closeCity } from './city.ts'
import { openResearch, refreshResearch } from './research.ts'
import { inspect } from './inspection.ts'
import { prefs, readPref, writePref } from './preferences.ts'
import { EarthMap } from './map.ts'
import { availableMoves } from './rules.ts'
import type {Command, Room, RoomSummary, Unit, View} from './types.ts'

const api=new Server()
const score=new Soundscape()
const spin=globe(el('planet') as HTMLCanvasElement)
const dialog=el('modal') as HTMLDialogElement
let id='egypt',mode:Mode='solo',bots=3,invite=''
let taken:string[]=[]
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
let actions:Command[]=[],legal:number[]=[]
const audioButton=el('sound')
audioButton.textContent='♫'
el('menu').innerHTML=icon('menu')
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
function profile() {
  document.body.classList.toggle("playing",!!room?.view)
  const guest=api.guest
  el('profile').textContent=api.managed?'Profile':guest?'Sign in':api.user??'Sign in'
  el('profile').dataset.do=guest?'login':'account'
  el('register').hidden=api.managed||!!room?.view||!!(api.user&&!guest)
  el('save').hidden=!canSave()
  el('profile').hidden=!!room?.view
  el('menu').hidden=!room?.view
}
function account(register=false) {
  if(api.managed) return modal('Your profile','<p>Worlds on this server are saved to your signed-in account after every order. Your display name here is <b>'+displayName(api.user!)+'</b>.</p><p>Room codes work only for players with access to this server.</p>')
  if(api.user && !api.guest) {
    return modal('Your account','<p>Signed in as <b>'+api.user+'</b>. Worlds are saved on this server after every order.</p><button data-do="logout">Sign out</button>')
  }
  modal(register?'Create account':'Sign in',`
    ${api.guest?'<p>Guest sessions last 14 days. Register to keep your current games and saves. Signing in to an existing account ends guest access.</p>':''}
    <form id="auth" class="stack" method="post" data-register="${register}">
      <label>Username<input name="user" autocomplete="username" minlength="3" maxlength="24" required pattern="[A-Za-z0-9_\\-]{3,24}"></label>
      <label>Password<input name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="12" maxlength="128" required></label>
      ${register?'<small>Use 3–24 letters, numbers, underscores or dashes, and at least 12 characters for your password.</small>':''}
      <button class="gold" type="submit">${register?'Register':'Sign in'}</button>
    </form>
    <button data-do="${register?'login':'register'}">${register?'Use an existing account':'Create account'}</button>`)
}
function canSave() {
  return !api.managed&&room?.status==='active'&&room.players.length===1&&room.view?.me===0
}
function saveGame() {
  if(!canSave()) return
  const view=room!.view!
  modal('Save game',`<p>Every order is saved automatically. Keep a named copy of this turn to return to it later.</p>
    <form class="stack" id="checkpoint">
    <label>Save name<input name="name" maxlength="48" required value="${civs[view.self.civ].name} · ${year(view.turn)}"></label>
    <button class="gold" type="submit">Save this turn</button></form>
    ${api.guest?'<small>Guest access expires after 14 days. Create an account on this device to keep your worlds and saves.</small><button data-do="register">Create account</button>':''}
    <button data-do="saves">Load a save</button>`)
}
async function saves() {
  if(!api.user) return account()
  const entries=await api.saves()
  modal('Load a save',`<p>Restoring opens a new world. Your current game and the original save are kept.</p>
    ${entries.map(x=>`<div class="saved-row"><button class="choice" data-restore="${x.id}"><b>${escapeHtml(x.name)}</b><small>${mapName(x.mapSeed)} · ${civs[x.civ].name} · Turn ${x.turn} · ${year(x.turn)}</small><small>${new Date(x.saved).toLocaleString()}</small></button>
    <button class="delete" data-delete="${x.id}" aria-label="Delete save ${x.id}">×</button></div>`).join('')||'<p>No named saves yet. Choose Save game during a solo campaign to make one.</p>'}
    ${api.guest?'<button data-do="register">Create account to keep my games</button>':''}`)
}
function shareLink() {
  const url=new URL(location.pathname,location.origin)
  url.hash='join='+room!.code+'&taken='+room!.players.map(p=>p.civ).join(',')+(room!.mapSeed?'&seed='+room!.mapSeed:'')
  return url.href
}
function parseInvite(value:string) {
  const [code,...other]=value.trim().split(/#join=/i).pop()!.split('&')
  // Only a hint from a link. The server validates current availability at join.
  const params=new URLSearchParams(other.join('&'))
  const hint=Number(params.get('seed'))
  invitationSeed=validMapSeed(hint)?hint:undefined
  taken=(params.get('taken')??'').split(',').filter(x=>Object.hasOwn(civs,x)).slice(0,8)
  if(taken.includes(id)) id=Object.keys(civs).find(key=>!taken.includes(key))!
  return code.replace(/[^0-9a-f]/gi,'').toUpperCase()
}
function soundPanel() {
  modal('Music and sound',`<button data-do="toggle">${enabled?'Mute all':'Enable audio'}</button>
    <label>Music<input id="music" type="range" min="0" max="100" value="${Math.round(prefs.music*100)}"></label>
    <label>Ambient sounds<input id="ambience" type="range" min="0" max="100" value="${Math.round(prefs.ambience*100)}"></label>
    <label>Sound effects<input id="effects" type="range" min="0" max="100" value="${Math.round(prefs.effects*100)}"></label>
    <small>Select a hex to hear its surroundings. Towns and music change with the era. Volume settings are saved on this device.</small>`)
}
function manageCity(id:number) {
  openCity(room!.view!,id,cmd=>void run(()=>send(cmd)))
}
function help() {
  modal('A race to Mars',`
    <h3>10,000 BC</h3><p>Earth uses historical homelands. New World generates continents with balanced river starts. Shuffle the map to see another layout. The host chooses the map for everyone. Each civilization starts with 100 gold. Select your settler, then found a city. The city governor starts building as technologies unlock. Train another settler to expand at least three hexes away.</p>
    <h3>Move across the world</h3><p>Select a unit and one of its six neighboring hexes highlighted for movement. Drag the world to pan. Zoom with the wheel or pinch. Select Go to for longer journeys or to move onto your own city or unit. Sailing opens coastal waters, Ocean navigation unlocks the open sea.</p>
    <p>Automate workers and explorers to take their actions at turn end. Improvements supply nearby cities within two hexes. Building another improvement replaces the current one. Rest to regain health.</p>
    <h3>Resources</h3><p>Each citizen automatically works one resource on the city hex or a neighboring hex. Fruit and deer provide food from the start. Learn Sailing to fish, or Masonry to work stone and gold. Open Local resources in a city to see its yields.</p>
    <p>Hover over a resource or select its hex to see details in the side panel. Open Map style and choose Nature to browse animals and trees or change how often wildlife appears. Wild animals leave the hex when a unit arrives. They have no effect on harvests.</p>
    <h3>Unit orders</h3><p>Hover over a unit or city for details and quick orders. Zoom in to see a unit on watch or holding its ground. A badge shows its orders. Go to previews the path and travel time. The first turn uses remaining movement. A ≈ marks an estimate beyond sight. Sentry wakes if an enemy comes within two hexes. Fortify holds a fresh combat unit in place and raises its defense next turn. Recover rests until fully healed. Wait skips one turn. Use Wake to resume manual control.</p>
    <p>Look in a city’s Units tab for land, naval, air and civilian roles. Train ships in a coastal city. Fleets return to friendly ports with Go to. Aircraft can contest occupied hexes but cannot capture cities. A single-use unit retires after one clash.</p>
    <h3>Research and rule</h3><p>Pick a distant research goal and your scholars will learn the prerequisites. Agriculture is the opening default. Scholars then pursue Mars unless you select another goal. Society lets you establish a religion and change government. City panels let you spend gold and faith.</p>
    <h3>Other civilizations</h3><p>Explore to meet your neighbors. Under World, propose an alliance or declare war. A warrior entering an enemy tile contests it. Take an undefended city to keep its buildings. A civilization without cities or settlers falls.</p>
    <h3>End the age</h3><p>Build an orbital shipyard, fusion core and living habitat, then complete a Mars colony. The last independent civilization can also win. The calendar advances 100 years per turn and there is no turn limit.</p>
    <h3>Hosting a game</h3><p>Choose Host and a civilization, create a room and send the invite link to friends. Each friend needs a separate account or browser. Wait until their names appear, then start the game. Use My games to rejoin after disconnecting.</p><h3>Shared turns</h3><p>Orders take effect on the server. All human players must finish before the next harvest. Bots act then. Closing this window keeps your seat. ${api.managed?'This server saves your worlds to your signed-in account.':'Register during your 14-day guest session to make your worlds recoverable.'}</p>
    <p>Keyboard shortcuts include N for the next unit, F to found a city, G for Go to and E to end the turn. On touchscreens, tap once to preview a route and again to confirm.</p>`)
}
function menu() {
  modal('OpenDynasty',`
    ${room?'<p>'+mapName(room.mapSeed)+(room.mapSeed?' · Seed '+room.mapSeed:'')+' · <b>'+room.code+'</b> · Saved on the server</p><button data-do="back" class="gold">Return to worlds</button>':''}
    ${canSave()?'<button data-do="save">Save game</button>':''}
    ${!api.managed&&api.user?'<button data-do="saves">Load a save</button>':''}
    ${room?.view?`<button data-do="inspect">Unit formations · 3D view</button><button data-do="grid">${prefs.grid?'Hide':'Show'} hex grid</button>`:''}
    <button data-do="account">${api.managed?'Profile':api.guest?'Keep my worlds · Register':api.user?'Account · '+api.user:'Sign in'}</button>
    <button data-do="help">How to play</button>
    <button data-do="mix">Music and sound settings</button>
    ${room?'<button data-do="leave">Leave this world permanently</button>':''}
    <div class="between"><a href="./source.zip">Source code</a>${api.managed?'':'<a href="./atlas.html" target="_blank" rel="noopener">Art studies</a>'}</div>
    <small>OpenDynasty contributors · AGPL-3.0-only code · CC BY-SA 4.0 art and music</small>`)
}
function renderLobby() {
  profile()
  el('lobby').hidden=false
  el('game').hidden=true
  el('resources').innerHTML=''
  const preview=previewSeed()
  document.title='OpenDynasty · '+mapName(preview)
  displayWorld(preview)
  if(room) {
    waiting(room,api.user!)
    const seat=room.players.findIndex(p=>p.user===api.user)
    spin(room.players[seat]?.civ??id,Math.max(0,seat))
  }
  else {
    if(mode==='join'&&taken.includes(id)) id=Object.keys(civs).find(key=>!taken.includes(key))!
    lobby(id,mode,rooms,bots,invite,api.managed,mode==='join'?taken:[],preview)
    spin(id,mode==='join'?taken.length:0)
  }
}
function clearWorld() {
  closeCity()
  document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(x=>x.close())
  map?.destroy()
  room=null
  map=null
  s={unit:null,tile:0,section:'land',route:false}
}
async function home(keepInvite=false) {
  clearWorld()
  if(!keepInvite) {
    invite='';taken=[];invitationSeed=undefined
    history.replaceState(null,'',location.pathname)
  }
  score.setLocation()
  score.setEra(0)
  rooms=[]
  mode='solo';bots=3
  renderLobby()
  rooms=await api.list()
  mode=keepInvite?'join':rooms.length?'resume':'solo'
  renderLobby()
}
function select(tile:number,unit:number|null=null,focus=false) {
  s={tile,unit,section:'land',route:false}
  if(focus) map?.focus(tile)
}
function first(v:View) {
  const mine=unitsOf(v)
  const unit=mine.find(available)
  const tile=unit?.tile??citiesOf(v)[0]?.tile??mine[0]?.tile??0
  select(tile,unit?.id??null,true)
}
function renderGame(reset=true) {
  const v=room!.view!,p=v.self
  const u=unitsOf(v).find(x=>x.id===s.unit)
  const interactive=!p.ready&&!p.eliminated&&v.winner===null
  if(!u||!interactive) s.route=false
  legal=u && interactive && available(u) && !s.route?availableMoves(u,p,v.units,v.cities,v.relations,v.improvements):[]
  const offset=el('details').scrollTop
  // A rival's order can refresh the council while a name is being typed.
  const draft=!reset && document.querySelector<HTMLInputElement>('#found-name')
  const editing=draft===document.activeElement
  actions=[]
  el('resources').innerHTML=resources(v)
  el('date').innerHTML=dateCard(v)
  el('tabs').innerHTML=Object.entries(sections).map(([k,label])=>`<button data-tab="${k}" aria-pressed="${s.section===k}">${label}</button>`).join('')
  el('details').innerHTML=council(v,s,actions,map?.selectedWildlife(v,s.tile))
  if(draft && draft.dataset.unit===String(u?.id)) {
    document.querySelector('#found-name')?.replaceWith(draft)
    if(editing) draft.focus({preventScroll:true})
  }
  el('details').scrollTop=reset?0:offset
  const open=unitsOf(v).filter(available).length
  const others=v.players.filter(x=>!x.bot&&!x.ready&&!x.eliminated)
  el('footer').innerHTML=v.winner!==null?
    '<button data-do="result" class="gold">View outcome</button>':p.eliminated?
    '<button data-do="back">Civilization lost · Worlds</button>':p.ready?
    '<div class="between"><b>Orders submitted</b><small>Waiting for '+others.length+' · '+others.map(x=>civs[x.civ].name).join(', ')+'</small></div>':
    `<button data-do="next" ${open?'':'disabled'}>Next unit · ${open}</button><button data-do="end" class="gold">End turn ${icon('next')}</button>`
  const story=p.news.at(-1)
  el('report').innerHTML=story?`<button data-do="log">${icon('log')}<span>${escapeHtml(story.text)}</span></button>`:''
  el('board').classList.toggle('route',s.route)
  score.setLocation(v,s.tile)
  map?.update(v,s.tile,s.unit,legal,s.route)
  refreshCity(v)
  refreshResearch(v)
}
function outcome() {
  const v=room!.view!
  if(v.winner===null) return
  modal(v.winner===v.me?'Victory':'The campaign ends',`<h3>${civs[v.players[v.winner].civ].name} · ${year(v.turn)}</h3>
    <p>${v.reason}</p>${v.players.map(x=>`<div class="between line"><b>${civs[x.civ].name}</b><span>${x.eliminated?'Fallen':x.progress+'% toward Mars'}</span></div>`).join('')}
    <button data-do="back" class="gold">Return to worlds</button><button data-do="close">Inspect Earth</button>`)
}
function receive(next:Room,cmd?:Command) {
  const before=room?.view
  const v=next.view
  room=next
  profile()
  if(!v) return renderLobby()
  displayWorld(v.mapSeed)
  document.title='OpenDynasty · '+mapName(v.mapSeed)
  const changed=before?.turn!==v.turn
  if(!map) {
    dialog.close()
    el('lobby').hidden=true
    el('game').hidden=false
    el('earth').setAttribute('aria-label',mapName(v.mapSeed)+' map, drag to pan, click a highlighted hex to move')
    map=new EarthMap(el('earth') as HTMLCanvasElement,el('mini') as HTMLCanvasElement,
      tile=>void run(()=>onTile(tile)),el('survey'),action=>void run(()=>quickOrder(action)))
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
  score.setEra(v.self.era)
  const cue=before?combatCue(before.self,v.self):undefined
  if(cue) score.play(cue)
  if(v.winner!==null&&before?.winner!==v.winner) {
    closeCity()
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(x=>x.close())
    outcome()
    if(v.winner===v.me) score.play('victory')
  } else if(!before) score.play('join')
  else if(v.self.techs.length>before.self.techs.length) {
    score.play('research')
    message('Discovered '+techs[v.self.techs.at(-1)!].name)
  } else if(changed) score.play('turn')
  else if(cmd&&!cue) score.play(
    cmd.type==='move'||cmd.type==='goto'?'move':cmd.type==='found'?'found':
    ['improve','build','festival','rush'].includes(cmd.type)?'build':'select')
  renderGame((changed&&s.section==='land')||cmd?.type==='found'||cmd?.type==='build'||cmd?.type==='research')
  if(cmd?.type==='found') {
    const city=citiesOf(v).find(c=>c.tile===s.tile)
    if(city) manageCity(city.id)
  }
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
  if(cmd.type==='religion'&&!confirm('Found '+cmd.choice+'? Your faith will last for the rest of the campaign.')) return
  if(cmd.type==='diplomacy'&&cmd.choice==='war'&&!confirm('Declare war on '+civs[room.view.players[cmd.player].civ].name+'?')) return
  receive(await api.change(room,cmd),cmd)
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
  select(u.tile,u.id)
  s.route=action.type==='route'
  renderGame()
  if(action.type!=='select' && action.type!=='route') return send(action)
  score.play('select')
}

async function onTile(tile:number) {
  const v=room!.view!
  const here=unitsOf(v).filter(x=>x.tile===tile)
  const city=citiesOf(v).find(c=>c.tile===tile)
  if(s.route&&s.unit!==null && tile!==s.tile) return send({type:'goto',unit:s.unit,tile})
  if(s.unit!==null&&legal.includes(tile)&&!here.length&&!city)
    return send({type:'move',unit:s.unit,tile})
  if(city) {
    select(tile)
    renderGame()
    score.play('select')
    return manageCity(city.id)
  }
  const index=here.findIndex(x=>x.id===s.unit)
  const chosen=here[index+1]??here[0]
  select(tile,chosen?.id??null)
  score.play('select')
  renderGame()
}
async function run(work:()=>void|Promise<void>) {
  if(busy) return
  busy=true
  try {await work()}
  catch(error) {
    if(error instanceof Failure && error.status===409 && room) {
      try {receive(await api.read(room.code))} catch { /* retain the error and current view */ }
    }
    if(error instanceof Failure && mode==='join' && !room && error.message.includes('chose that civilization')) {
      taken=[...new Set([...taken,id])].slice(-8)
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
  const made=await api.create(id,bots,seed)
  seed=undefined
  if(mode==='solo') {
    try {return enter(await api.change(made))}
    catch(error) {enter(made);throw error}
  }
  enter(made)
}
async function control(key:string) {
  const v=room?.view
  switch(key) {
    case 'save':return saveGame()
    case 'saves':return saves()
    case 'grid':prefs.grid=!prefs.grid;writePref('grid',String(prefs.grid));map?.refresh();dialog.close();return
    case 'mapstyle':
    case 'inspect':dialog.close();return inspect(v!,s.unit,()=>{map?.refresh();renderGame(false)},key==='inspect')
    case 'copy':{
      const link=shareLink()
      try {await navigator.clipboard.writeText(link);message('Invitation link copied. Wait for your friends to appear here.')}
      catch {modal('Share this room','<label>Invite link<input readonly id="invite-link"></label>');const box=el('invite-link') as HTMLInputElement;box.value=link;box.select()}
      return
    }
    case 'mix':return soundPanel()
    case 'toggle':sound(!enabled);return soundPanel()
    case 'create':return create()
    case 'start':return enter(await api.change(room!))
    case 'close':return dialog.close()
    case 'menu':return menu()
    case 'help':return help()
    case 'account':return account(!!api.guest)
    case 'register':return account(true)
    case 'login':return account()
    case 'logout':await api.identify('logout');return home()
    case 'back':return home()
    case 'leave':
      if(!room || !confirm('Leave this world permanently? A bot will take your seat. If you are the last human, the server will delete the world.')) return
      await api.leave(room)
      return home()
    case 'sound':sound(!enabled);return
    case 'overview':{
      const button=el('overview')
      const expand=button.getAttribute('aria-expanded')!=='true'
      button.setAttribute('aria-expanded',String(expand))
      button.textContent=expand?'Hide world map':'World map'
      return
    }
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
    case 'next':{
      const list=unitsOf(v!).filter(available)
      const u=list[(list.findIndex(x=>x.id===s.unit)+1)%list.length]
      if(u) {select(u.tile,u.id,true);renderGame()}
      return
    }
    case 'economy':return modal('Empire income',summary(v!))
    case 'log':return modal('Chronicle',v!.self.news.slice().reverse().map(e=>
      `<div class="line"><small>${year(e.turn)} · Turn ${e.turn}</small><p>${escapeHtml(e.text)}</p>
      ${e.tile===undefined?'':'<button data-focus="'+e.tile+'">Locate</button>'}</div>`).join(''))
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
      dialog.close();message('Saved this turn. Find it under My games → Load a save.')
    })
  }
  if(form.id!=='auth') return
  const register=form.dataset.register==='true'
  if(!register&&api.guest&&!confirm('Signing in abandons any guest worlds. Continue?')) return
  void run(async()=>{
    await api.identify(register?'register':'login',Object.fromEntries(new FormData(form)))
    dialog.close()
    if(register&&room) receive(await api.read(room.code))
    else await home(mode==='join'&&!room&&!!invite)
  })
})
document.addEventListener('input',e=>{
  const input=e.target as HTMLInputElement
  if(input.id==='find-nation') return filterNations(input.value)
  if(input.id==='code') {
    const previous=taken.join(','), priorSeed=invitationSeed
    invite=parseInvite(input.value)
    if(invite.length===8) input.value=invite
    if(previous!==taken.join(',')||priorSeed!==invitationSeed) {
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
  }
  if(input.id==='bots') bots=+input.value
})
document.addEventListener('click',e=>{
  const button=(e.target as Element).closest('button')
  if(!button||button.disabled||button.type==='submit'&&button.form) return
  if(button.closest('dialog:not(#modal)')) return
  const d=button.dataset
  if(e.detail>1 && (d.do==='end'||d.action!==undefined)) return
  void run(async()=>{
    if(d.do) return control(d.do)
    if(d.mode) {
      mode=d.mode as Mode
      if(mode==='host') bots=0
      if(mode==='solo') bots=3
      if(mode==='resume') rooms=await api.list()
      if(mode!=='join'&&location.hash.startsWith('#join=')) history.replaceState(null,'',location.pathname)
      return renderLobby()
    }
    if(d.delete && confirm('Delete this named save? Other worlds will remain unchanged.')) {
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
      if(d.map==='earth' && !seed || d.map==='new' && seed) return
      const position=el('roster').scrollTop
      const term=(el('find-nation') as HTMLInputElement).value
      seed=d.map==='earth'?undefined:randomMap()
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
      describe(id,previewSeed(),mode==='join');spin(id,mode==='join'?taken.length:0);score.play('select')
      return
    }
    if(d.action!==undefined) return send(actions[+d.action])
    if(d.tab) {
      s.section=d.tab as Section
      if(s.section==='science') openResearch(room!.view!,choice=>void run(()=>send({type:'research',choice})))
    }
    else if(d.focus) {dialog.close();select(+d.focus,null,true)}
    else if(d.unit) {
      const u=unitsOf(room!.view!).find(x=>x.id===Number(d.unit))!
      select(u.tile,u.id,true)
    } else if(d.city) {
      const c=citiesOf(room!.view!).find(x=>x.id===Number(d.city))!
      select(c.tile,null,true);manageCity(c.id)
    } else return
    renderGame()
  })
})
document.addEventListener('keydown',e=>{
  if(e.isComposing || e.target instanceof HTMLInputElement) return
  if(e.repeat||document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||!room?.view) return
  const key=e.key.toLowerCase()
  if(key==='escape'&&s.route) {s.route=false;renderGame();return}
  if(key==='f'&&s.unit&&room.view.units.some(u=>u.id===s.unit&&roster[u.kind].skill==='found'))
    return void run(()=>send({type:'found',unit:s.unit!}))
  const choice=({e:'end',n:'next',g:'route',escape:'menu','?':'help','+':'in','-':'out'} as Record<string,string>)[key]
  if(choice) void run(()=>control(choice))
})
window.setInterval(async()=>{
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
document.addEventListener('pointerdown',e=>{
  if(room?.view&&!enabled&&!muted&&!(e.target as Element).closest('#sound')) sound(true)
})
window.addEventListener('pagehide',event=>{if(!event.persisted) score.dispose()})
// Same-document navigation only changes the fragment. Re-enter through the
// normal boot sequence so the list, identity and invitation are refreshed.
window.addEventListener('hashchange',()=>{
  if(/^#join=[a-f0-9]{8}(&|$)/i.test(location.hash)) location.reload()
})
renderLobby()
el('lobby').inert=true
void run(async()=>{
  try {await api.identify('session')} finally {el('lobby').inert=false}
  profile()
  rooms=await api.list()
  const code=location.hash.slice(1)
  if(/^join=[a-f0-9]{8}(&|$)/i.test(code)) {
    invite=parseInvite(location.hash)
    if(rooms.some(entry=>entry.code===invite)) {
      enter(await api.read(invite))
      message('You already have a seat. A second player needs a separate browser or device.')
      return
    }
    mode='join'
    return renderLobby()
  }
  if(rooms.some(entry=>entry.code===code)) return enter(await api.read(code))
  if(rooms.length) mode='resume'
  renderLobby()
})
