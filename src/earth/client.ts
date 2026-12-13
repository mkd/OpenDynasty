// SPDX-License-Identifier: AGPL-3.0-only
import { Failure, Server } from './api.ts'
import { Soundscape } from './audio.ts'
import { civs, techs, year } from './content.ts'
import { citiesOf, council, dateCard, resources, sections, summary, unitsOf, type Section, type Selection } from './council.ts'
import { globe } from './globe.ts'
import { icon } from './icons.ts'
import { byId as el, describe, displayName, lobby, waiting, type Mode } from './lobby.ts'
import { EarthMap } from './map.ts'
import { availableMoves } from './rules.ts'
import type {Command, Room, RoomSummary, Unit, View} from './types.ts'

const api=new Server()
const score=new Soundscape()
const spin=globe(el('planet') as HTMLCanvasElement)
const dialog=el('modal') as HTMLDialogElement
let id='egypt',mode:Mode='solo',bots=3,invite=''
let room:Room|null=null,rooms:RoomSummary[]=[]
let map:EarthMap|null=null
let busy=false,polling=false,muted=false,noticeTimer=0
let s:Selection={unit:null,tile:0,section:'land',route:false}
let actions:Command[]=[],legal:number[]=[]
const audioButton=el('sound')
audioButton.textContent='♫'
el('menu').innerHTML=icon('menu')
let enabled=false
function sound(on:boolean) {
  enabled=on
  muted=!on
  score.setEnabled(on)
  audioButton.setAttribute('aria-pressed',String(on))
  audioButton.title=on?'Mute music and sounds':'Enable music and sounds'
}
function message(text:string) {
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
  el('profile').textContent=api.managed?'Profile':guest?'Guest':api.user??'Sign in'
  el('profile').hidden=!!room?.view
  el('menu').hidden=!room?.view
}
function account(register=false) {
  if(api.managed) return modal('Your profile','<p>Worlds on this server are saved to your signed-in account after every order. Your display name here is <b>'+displayName(api.user!)+'</b>.</p><p>Room codes work only for players with access to this server.</p>')
  if(api.user && !api.guest) {
    return modal('Your account','<p>Signed in as <b>'+api.user+'</b>. Worlds are saved on this server after every order.</p><button data-do="logout">Sign out</button>')
  }
  modal(register?'Create account':'Sign in',`
    ${api.guest?'<p>Guest sessions last 14 days. Register here to keep your current worlds. Signing in to an existing account abandons guest access.</p>':''}
    <form id="auth" class="stack" method="post" data-register="${register}">
      <label>Username<input name="user" autocomplete="username" minlength="3" maxlength="24" required pattern="[A-Za-z0-9_\\-]{3,24}"></label>
      <label>Password<input name="password" type="password" autocomplete="${register?'new-password':'current-password'}" minlength="12" maxlength="128" required></label>
      ${register?'<small>Use 3–24 letters, numbers, underscores or dashes, and at least 12 characters for your password.</small>':''}
      <button class="gold" type="submit">${register?'Register':'Sign in'}</button>
    </form>
    <button data-do="${register?'login':'register'}">${register?'Use an existing account':'Create account'}</button>`)
}
function help() {
  modal('From Earth to Mars',`
    <h3>10,000 BC</h3><p>Choose your civilization. Select your settler, then found a city. The city governor starts building as technologies unlock. Train another settler to expand at least three tiles away.</p>
    <h3>Move across Earth</h3><p>Select a unit and a lit neighboring tile. Drag the world to pan. Zoom with the wheel or pinch. Select Go to for longer journeys or to move onto your own city or unit. Sailing opens coastal waters, Ocean navigation unlocks the open sea.</p>
    <p>Automate workers and explorers to take their actions at turn end. Improvements supply nearby cities within two tiles. Building another improvement replaces the current one. Rest to regain health.</p>
    <h3>Research and rule</h3><p>Pick a distant research goal and your scholars will learn the prerequisites. Agriculture is the opening default. Scholars then pursue Mars unless you select another goal. Society lets you establish a religion and change government. City panels let you spend gold and faith.</p>
    <h3>Other civilizations</h3><p>Explore to meet your neighbors. Under World, propose an alliance or declare war. A warrior entering an enemy tile contests it. Take an undefended city to keep its buildings. A civilization without cities or settlers falls.</p>
    <h3>End the age</h3><p>Build an orbital shipyard, fusion core and living habitat, then complete a Mars colony. The last independent civilization can also win. The date advances with each turn and there is no turn limit.</p>
    <h3>Shared turns</h3><p>Orders take effect on the server. All human players must finish before the next harvest. Bots act then. Closing this window keeps your seat. ${api.managed?'This server saves your worlds to your signed-in account.':'Register during your 14-day guest session to make your worlds recoverable.'}</p>
    <p>Keyboard shortcuts include N for the next unit, F to found a city and E to end the turn.</p>`)
}
function menu() {
  modal('OpenDynasty',`
    ${room?'<p>World <b>'+room.code+'</b> · Saved on the server</p><button data-do="back" class="gold">Return to worlds</button>':''}
    <button data-do="account">${api.managed?'Profile':api.guest?'Keep my worlds · Register':api.user?'Account · '+api.user:'Sign in'}</button>
    <button data-do="help">How to play</button>
    <button data-do="sound">${enabled?'Mute':'Enable'} music and sounds</button>
    ${room?'<button data-do="leave">Leave this world permanently</button>':''}
    <div class="between"><a href="./source.zip">Source code</a>${api.managed?'':'<a href="./atlas.html" target="_blank" rel="noopener">Art studies</a>'}</div>
    <small>OpenDynasty contributors · AGPL-3.0-only code · CC BY-SA 4.0 art and music</small>`)
}
function renderLobby() {
  profile()
  el('lobby').hidden=false
  el('game').hidden=true
  el('resources').innerHTML=''
  if(room) waiting(room,api.user!)
  else lobby(id,mode,rooms,bots,invite)
}
async function home() {
  dialog.close()
  map?.destroy()
  room=null
  map=null
  history.replaceState(null,'',location.pathname)
  score.setEra(0)
  rooms=[]
  mode='solo'
  renderLobby()
  rooms=await api.list()
  mode=rooms.length?'resume':'solo'
  renderLobby()
  spin(id)
}
function select(tile:number,unit:number|null=null,focus=false) {
  s={tile,unit,section:'land',route:false}
  if(focus) map?.focus(tile)
}
function available(u:Unit) {return u.moves>0 && !u.auto && !u.asleep && u.target===null}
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
  legal=u && interactive && (available(u)||s.route)?availableMoves(u,p,v.units,v.cities,v.relations,v.improvements):[]
  const offset=el('details').scrollTop
  actions=[]
  el('resources').innerHTML=resources(v)
  el('date').innerHTML=dateCard(v)
  el('tabs').innerHTML=Object.entries(sections).map(([k,label])=>`<button data-tab="${k}" aria-pressed="${s.section===k}">${label}</button>`).join('')
  el('details').innerHTML=council(v,s,actions)
  el('details').scrollTop=reset?0:offset
  const open=unitsOf(v).filter(available).length
  const others=v.players.filter(x=>!x.bot&&!x.ready&&!x.eliminated).length
  el('footer').innerHTML=v.winner!==null?
    '<button data-do="result" class="gold">View outcome</button>':p.eliminated?
    '<button data-do="back">Civilization lost · Worlds</button>':p.ready?
    '<div class="between"><b>Orders submitted</b><small>Waiting for '+others+'</small></div>':
    `<button data-do="next" ${open?'':'disabled'}>Next unit · ${open}</button><button data-do="end" class="gold">End turn ${icon('next')}</button>`
  const story=p.news.at(-1)
  el('report').innerHTML=story?`<button data-do="log">${icon('log')}<span>${story.text}</span></button>`:''
  el('board').classList.toggle('route',s.route)
  map?.update(v,s.tile,s.unit,legal)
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
  const changed=before?.turn!==v.turn
  if(!map) {
    dialog.close()
    el('lobby').hidden=true
    el('game').hidden=false
    map=new EarthMap(el('earth') as HTMLCanvasElement,el('mini') as HTMLCanvasElement,
      tile=>void run(()=>onTile(tile)))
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
  if(v.winner!==null&&before?.winner!==v.winner) {
    outcome()
    if(v.winner===v.me) score.play('victory')
  } else if(!before) score.play('join')
  else if(v.self.techs.length>before.self.techs.length) {
    score.play('research')
    message('Discovered '+techs[v.self.techs.at(-1)!].name)
  } else if(changed) score.play('turn')
  else if(cmd) score.play(cmd.type==='move'&&before.units.some(x=>x.tile===cmd.tile&&x.owner!==v.me)?'battle':
    cmd.type==='move'||cmd.type==='goto'?'move':cmd.type==='found'?'found':
    ['improve','build','festival','rush'].includes(cmd.type)?'build':'select')
  renderGame((changed&&s.section==='land')||cmd?.type==='found'||cmd?.type==='build'||cmd?.type==='research')
}
function enter(next:Room) {
  history.replaceState(null,'','#'+next.code)
  receive(next)
}
async function send(cmd:Command) {
  if(!room?.view||room.view.self.ready||room.view.winner!==null) return
  if(cmd.type==='religion'&&!confirm('Found '+cmd.choice+'? Your faith will last for the rest of the campaign.')) return
  if(cmd.type==='diplomacy'&&cmd.choice==='war'&&!confirm('Declare war on '+civs[room.view.players[cmd.player].civ].name+'?')) return
  receive(await api.change(room,cmd),cmd)
}
async function onTile(tile:number) {
  const v=room!.view!
  const here=unitsOf(v).filter(x=>x.tile===tile)
  const city=citiesOf(v).find(c=>c.tile===tile)
  if(s.route&&s.unit!==null && tile!==s.tile) return send({type:'goto',unit:s.unit,tile})
  if(s.unit!==null&&legal.includes(tile)&&!here.length&&!city)
    return send({type:'move',unit:s.unit,tile})
  const index=here.findIndex(x=>x.id===s.unit)
  const chosen=here[index+1]??(city?null:here[0])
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
    message(error instanceof Failure ? error.message : 'Connection interrupted. Refresh to check the latest saved state.')
  } finally {busy=false}
}
async function create() {
  if(!muted) sound(true)
  if(mode==='join') return enter(await api.join(id,invite))
  const made=await api.create(id,bots)
  if(mode==='solo') {
    try {return enter(await api.change(made))}
    catch(error) {enter(made);throw error}
  }
  enter(made)
}
async function control(key:string) {
  const v=room?.view
  switch(key) {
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
    case 'sound':sound(!enabled);if(dialog.open) menu();return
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
    case 'route':s.route=!s.route;return renderGame(false)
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
      `<div class="line"><small>${year(e.turn)} · Turn ${e.turn}</small><p>${e.text}</p>
      ${e.tile===undefined?'':'<button data-focus="'+e.tile+'">Locate</button>'}</div>`).join(''))
  }
}
document.addEventListener('submit',e=>{
  e.preventDefault()
  const form=e.target as HTMLFormElement
  const register=form.dataset.register==='true'
  if(!register&&api.guest&&!confirm('Signing in abandons any guest worlds. Continue?')) return
  void run(async()=>{
    await api.identify(register?'register':'login',Object.fromEntries(new FormData(form)))
    dialog.close()
    if(register&&room) receive(await api.read(room.code))
    else await home()
  })
})
document.addEventListener('input',e=>{
  const input=e.target as HTMLInputElement
  if(input.id==='code') invite=input.value.replace(/[^0-9a-f]/gi,'').toUpperCase()
  if(input.id==='bots') bots=+input.value
})
document.addEventListener('click',e=>{
  const button=(e.target as Element).closest('button')
  if(!button||button.disabled||button.type==='submit'&&button.form) return
  const d=button.dataset
  if(e.detail>1 && (d.do==='end'||d.action!==undefined)) return
  void run(async()=>{
    if(d.do) return control(d.do)
    if(d.mode) {
      mode=d.mode as Mode
      if(mode==='host') bots=0
      if(mode==='solo') bots=3
      if(mode==='resume') rooms=await api.list()
      return renderLobby()
    }
    if(d.resume) return enter(await api.read(d.resume))
    if(d.civ) {
      id=d.civ
      document.querySelectorAll<HTMLElement>('[data-civ]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.civ===id)))
      describe(id);spin(id);score.play('select')
      return
    }
    if(d.action!==undefined) return send(actions[+d.action])
    if(d.tab) s.section=d.tab as Section
    else if(d.focus) {dialog.close();select(+d.focus,null,true)}
    else if(d.unit) {
      const u=unitsOf(room!.view!).find(x=>x.id===Number(d.unit))!
      select(u.tile,u.id,true)
    } else if(d.city) {
      const c=citiesOf(room!.view!).find(x=>x.id===Number(d.city))!
      select(c.tile,null,true)
    } else return
    renderGame()
  })
})
document.addEventListener('keydown',e=>{
  if(e.repeat||dialog.open||e.altKey||e.ctrlKey||e.metaKey||!room?.view) return
  const key=e.key.toLowerCase()
  if(key==='escape'&&s.route) {s.route=false;renderGame();return}
  if(key==='f'&&s.unit&&room.view.units.some(u=>u.id===s.unit&&u.kind==='settler'))
    return void run(()=>send({type:'found',unit:s.unit!}))
  const choice=({e:'end',n:'next',escape:'menu','?':'help','+':'in','-':'out'} as Record<string,string>)[key]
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
window.addEventListener('pagehide',event=>{if(!event.persisted) score.dispose()})
renderLobby()
spin(id)
el('lobby').inert=true
void run(async()=>{
  try {await api.identify('session')} finally {el('lobby').inert=false}
  profile()
  rooms=await api.list()
  const code=location.hash.slice(1)
  if(rooms.some(entry=>entry.code===code)) return enter(await api.read(code))
  if(rooms.length) mode='resume'
  renderLobby()
})
