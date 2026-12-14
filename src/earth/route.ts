// SPDX-License-Identifier: AGPL-3.0-only
// One search for Go to, its hover preview and computer-controlled travel.
import { directStep, distance, HEIGHT, neighbors, WIDTH, withWorld } from './geography.ts'
import { roster } from './roster.ts'
import { moveCost, movement, passable } from './rules.ts'
import type { Empire, Improvement, Unit, View } from './types.ts'

export type Route = {
  /** Includes both endpoints. The starting hex has arrival zero. */
  path:number[], arrivals:number[],
  /** Turn one uses the unit's remaining movement this turn. */
  turns:number, estimated:boolean
}

type Board = Pick<View,'mapSeed'|'players'|'cities'|'units'|'improvements'>

// Scratch labels are valid only for a single synchronous search. Generation
// stamps avoid clearing a whole world for each neighboring mouse position.
const cells=WIDTH*HEIGHT
const stamp=new Uint32Array(cells), elapsed=new Uint32Array(cells), parent=new Uint32Array(cells)
let generation=0

function lowerBound(destination:number,roads:Record<number,Improvement>) {
  const tiles=Object.keys(roads)
  if(tiles.length<2) return null
  // Any path from distance d crosses each of the d concentric hex rings.
  // A crossing can cost half a point only if both rings have road tiles.
  // Count that discount even for disconnected roads, so this heuristic
  // never overestimates and changes by at most the cost of each edge.
  const rings=new Uint8Array(WIDTH+HEIGHT), cost=new Uint16Array(rings.length)
  for(const id of tiles) rings[distance(+id,destination)]=1
  for(let i=1;i<rings.length;i++) cost[i]=cost[i-1]+(rings[i]&&rings[i-1]?1:2)
  return (tile:number)=>cost[distance(tile,destination)]
}

function trace(start:number,to:number,budget:number,sight:ReadonlySet<number>):Route {
  const path=[to]
  for(let tile=to;tile!==start;) {
    tile=parent[tile]
    path.push(tile)
  }
  path.reverse()
  const arrivals=path.map((tile,i)=>i?Math.ceil(elapsed[tile]/budget):0)
  return {path,arrivals,turns:arrivals[arrivals.length-1],estimated:path.some(tile=>!sight.has(tile))}
}

export function planRoute(board:Board,p:Empire,sight:ReadonlySet<number>,u:Unit,to:number):Route|null {
  return withWorld(board.mapSeed,()=>search(board,p,sight,u,to),board.players.length)
}

function search(board:Board,p:Empire,sight:ReadonlySet<number>,u:Unit,to:number):Route|null {
  if(!Number.isInteger(to)||to<0||to>=cells||to===u.tile) return null
  // Geography is public. Foreign occupants and improvements are visible
  // only within sight. Automatic travel must never initiate an attack.
  const blocked=new Set<number>(), docks=new Set<number>()
  const ship=roster[u.kind].domain==='sea'
  for(const x of board.units) if(x.owner!==u.owner && sight.has(x.tile)) blocked.add(x.tile)
  for(const c of board.cities) {
    if(c.owner!==u.owner && sight.has(c.tile)) blocked.add(c.tile)
    if(ship && c.owner===u.owner) docks.add(c.tile)
  }
  const allowed=(tile:number)=>!blocked.has(tile) && (docks.has(tile)||passable(tile,p,u.kind))
  if(!allowed(to)) return null
  const roads:Record<number,Improvement>={}
  for(const [id,type] of Object.entries(board.improvements)) {
    if(type==='road' && sight.has(+id)) roads[+id]='road'
  }

  // A* in half-movement points. When a full step cannot use the last
  // half-point it must wait for next turn. Reaching a hex earlier can
  // never delay a subsequent step, so one earliest arrival per hex suffices.
  const budget=2*movement(u.kind,p)
  const discounts=lowerBound(to,roads)
  const estimate=discounts??((tile:number)=>2*distance(tile,to))
  if(++generation>0xffffffff) {stamp.fill(0);generation=1}
  stamp[u.tile]=generation
  elapsed[u.tile]=Math.max(0,budget-2*u.moves)
  const initial=elapsed[u.tile]+estimate(u.tile)
  const queue:number[][]=[]
  queue[initial]=[u.tile]
  for(let score=initial;score<queue.length;score++) {
    const bucket=queue[score]
    while(bucket?.length) {
      const tile=bucket.pop()!
      const time=elapsed[tile]
      if(time+estimate(tile)!==score) continue
      if(tile===to) return trace(u.tile,to,budget,sight)
      // Pop the direct step first when two alternatives are equally fast.
      const adjacent=neighbors(tile)
      const direct=directStep(tile,to)
      adjacent[adjacent.indexOf(direct)]=adjacent[adjacent.length-1]
      adjacent[adjacent.length-1]=direct
      const lastHalf=time%budget===budget-1
      for(const next of adjacent) {
        const step=discounts?2*moveCost(tile,next,roads):2
        const arrival=time+step+Number(lastHalf && step===2)
        if((stamp[next]===generation && elapsed[next]<=arrival)||!allowed(next)) continue
        stamp[next]=generation
        elapsed[next]=arrival
        parent[next]=tile
        const candidates=queue[arrival+estimate(next)]??=[]
        candidates.push(next)
      }
    }
  }
  return null
}

export function previewRoute(v:View,u:Unit,to:number) {
  if(u.owner!==v.me) return null
  return planRoute(v,v.self,new Set(v.visible),u,to)
}
