// SPDX-License-Identifier: AGPL-3.0-only
import { distance, hexNeighbor, tilePosition } from './grid.ts'
import { terrain, riverTiles } from './geography.ts'
import { resourceAt, resources } from './resources.ts'
import { civs } from './content.ts'
import { roster } from './roster.ts'
import { moveCost, passable } from './rules.ts'
import { previewRoute } from './route.ts'
import { count, numberText, term, tr } from './i18n.ts'
import type { View } from './types.ts'
import type { EarthMap } from './map.ts'

export const directions=[
  ['q',5,'Northwest','Noroeste'],['w',0,'Northeast','Noreste'],
  ['a',4,'West','Oeste'],['d',1,'East','Este'],
  ['z',3,'Southwest','Suroeste'],['x',2,'Southeast','Sureste']
] as const

type Selection={tile:number,unit:number|null,route:boolean}
type Board={v:View,s:Selection,legal:number[]}
function ground(tile:number) {
  const name=terrain[tile]
  return term(name[0].toUpperCase()+name.slice(1))+(riverTiles.has(tile)?tr(' · River',' · Río'):'')
}

// Use the same projected seat, legality list and travel planner as pointer
// input. Geography is public. Resources and occupants respect map sight.
export function describeHex({v,s,legal}:Board,tile:number) {
  const seen=v.visible.includes(tile)
  const city=seen&&v.cities.find(c=>c.tile===tile)
  const units=seen?v.units.filter(u=>u.tile===tile):[]
  const resource=v.explored.includes(tile)&&resourceAt(tile)
  const lines=[tilePosition(tile),ground(tile)]
  if(!seen) lines.push(tr('Outside sight','Fuera de la vista'))
  if(resource) lines.push(term(resources[resource].name))
  if(city) lines.push(city.name+' · '+term(civs[v.players[city.owner].civ].name))
  for(const u of units) lines.push(term(roster[u.kind].name)+' · '+term(civs[v.players[u.owner].civ].name)+' · '+u.hp+tr(' health',' de salud'))
  const unit=v.units.find(x=>x.id===s.unit&&x.owner===v.me)
  let action=tr('Inspect hex','Examinar hexágono'),reason=''
  if(unit&&s.route) {
    action=tr('Confirm route','Confirmar ruta')
    const route=unit.tile!==tile&&previewRoute(v,unit,tile)
    if(!route) reason=unit.tile===tile?tr('Choose a destination.','Elige un destino.'):
      tr('No passable route. Check terrain and occupied hexes.','Sin ruta. Revisa el terreno y los hexágonos ocupados.')
    else lines.push((route.estimated?tr('Estimate · ','Estimación · '):'')+
      count(route.turns,'turn','turns','turno','turnos')+' · '+count(route.path.length-1,'hex','hexes','hexágono','hexágonos'))
  } else if(city&&city.owner===v.me) action=tr('Open city','Abrir ciudad')
  else if(units.some(u=>u.owner===v.me)) action=tr('Select unit','Seleccionar unidad')
  else if(unit&&tile!==unit.tile) {
    const cost=moveCost(unit.tile,tile,v.improvements)
    action=units.length||city?tr('Attack','Atacar'):tr('Move here','Mover aquí')
    if(distance(unit.tile,tile)>1) reason=tr('Press G to plan a longer route.','Pulsa G para planear una ruta más larga.')
    else if(!passable(tile,v.self,unit.kind)) reason=tr('This unit cannot cross this terrain.','La unidad no puede cruzar este terreno.')
    else if(cost>unit.moves) reason=tr('Not enough movement.','Movimiento insuficiente.')
    else if(!legal.includes(tile)) reason=units.length||city?
      tr('Check diplomacy and combat ability.','Revisa la diplomacia y la capacidad de combate.'):
      tr('Resume manual control first.','Primero recupera el control manual.')
    if(distance(unit.tile,tile)===1) lines.push(tr('Movement cost ','Coste de movimiento ')+numberText(cost)+
      tr(' · Remaining ',' · Disponible ')+numberText(unit.moves))
  }
  if(unit&&(s.route||legal.includes(tile))&&(v.self.ready||v.self.eliminated||v.winner!==null))
    reason=tr('Orders are closed.','No se admiten órdenes.')
  lines.push(reason||tr('Enter · ','Intro · ')+action)
  return {description:lines.join(' · '),action,disabled:!!reason}
}

type CursorBoard=Board&{map:EarthMap}
export function hexCursor(canvas:HTMLElement,panel:HTMLElement,read:()=>CursorBoard|null,
  reveal:()=>void,activate:(tile:number)=>void,toggleRoute:()=>void) {
  let tile=-1
  const summary=panel.querySelector<HTMLElement>('[role=status]')!
  const confirm=panel.querySelector<HTMLButtonElement>('[data-confirm]')!
  const route=panel.querySelector<HTMLButtonElement>('[data-plan]')!
  const close=panel.querySelector<HTMLButtonElement>('[data-cancel]')!
  const list=panel.querySelector<HTMLElement>('.neighbors')!
  const buttons=directions.map(([key,,en,es])=>{
    const b=document.createElement('button')
    b.setAttribute('aria-keyshortcuts',key)
    b.title=tr(en,es)
    list.append(b)
    return b
  })
  function render() {
    const board=read()
    if(!board||tile<0) return
    const {v,s,map}=board
    const state=describeHex(board,tile)
    map.keyboardCursor(tile)
    if(summary.textContent!==state.description) summary.textContent=state.description
    confirm.disabled=state.disabled
    confirm.textContent=state.action
    route.textContent=s.route?tr('Cancel route','Cancelar ruta'):tr('Plan route (G)','Planear ruta (G)')
    const u=v.units.find(x=>x.id===s.unit&&x.owner===v.me)
    route.hidden=!u||!!(u.stance||u.asleep||u.auto||u.target!==null||v.self.ready||v.self.eliminated||v.winner!==null)
    close.textContent=tr('Close map keys','Cerrar controles')
    directions.forEach(([key,dir,en,es],i)=>{
      const next=hexNeighbor(tile,dir)
      const label=tr(en,es)
      const b=buttons[i]
      b.disabled=next<0
      b.textContent=key.toUpperCase()+' · '+label
      b.title=label+' · '+(next<0?tr('Edge of map','Borde del mapa'):ground(next))
      b.setAttribute('aria-label',b.title)
      b.onclick=()=>move(next)
    })
  }
  function move(to:number,center=true) {
    const board=read()
    if(!board||to<0) return
    reveal()
    panel.hidden=false
    tile=to
    if(center) board.map.focus(to)
    render()
  }
  function start() {
    const board=read()
    if(!board) return
    move(board.s.tile)
    canvas.focus({preventScroll:true})
  }
  function stop() {
    if(tile<0) return
    tile=-1
    panel.hidden=true
    read()?.map.keyboardCursor(null)
  }
  function commit() {
    if(confirm.disabled||tile<0) return
    const to=tile
    stop()
    activate(to)
  }
  confirm.onclick=commit
  route.onclick=toggleRoute
  close.onclick=stop
  // Closing a native dialog can restore keyboard-visible focus to the
  // canvas after a touch gesture. Only Tab should open the cursor on focus.
  // M, Enter and the direction keys still activate it directly.
  let tabbing=false
  document.addEventListener('keydown',e=>{tabbing=e.key==='Tab'},true)
  document.addEventListener('keyup',()=>{tabbing=false},true)
  document.addEventListener('pointerdown',()=>{tabbing=false},true)
  window.addEventListener('blur',()=>{tabbing=false})
  canvas.addEventListener('focus',()=>{
    if(tile<0&&tabbing) start()
  })
  const outside=(e:Event)=>{
    if(!panel.contains(e.target as Node)&&(e.target!==canvas||e.type==='pointerdown')) stop()
  }
  document.addEventListener('focusin',outside)
  document.addEventListener('pointerdown',outside,true)
  function key(e:KeyboardEvent) {
    const name=e.key.toLowerCase(),board=read()
    if(!board) return false
    if(name==='m') {start();return true}
    if(e.target!==canvas&&!panel.contains(e.target as Node)) return false
    if(name==='escape'&&tile>=0) {
      if(board.s.route) toggleRoute()
      else stop()
      return true
    }
    if(e.target!==canvas) return false // Native button and Tab behavior
    if(name==='tab'&&!e.shiftKey&&tile>=0) {
      panel.querySelector<HTMLButtonElement>('button:not(:disabled):not([hidden])')?.focus()
      return true
    }
    if(name==='enter') {
      if(!e.repeat) tile<0?start():commit()
      return true
    }
    if(name==='home') {start();return true}
    const arrows:Record<string,[number,number,number]>={
      arrowleft:[-1,0,4],arrowright:[1,0,1],arrowup:[0,-1,0],arrowdown:[0,1,2]
    }
    const arrow=arrows[name]
    if(arrow&&e.shiftKey) {
      board.map.panBy(arrow[0]*3,arrow[1]*3)
      move(board.map.centerTile(),false)
      return true
    }
    const dir=arrow?.[2]??directions.find(([shortcut])=>shortcut===name)?.[1]
    if(dir===undefined) return false
    move(hexNeighbor(tile<0?board.s.tile:tile,dir))
    return true
  }
  return {key,start,stop,render}
}
