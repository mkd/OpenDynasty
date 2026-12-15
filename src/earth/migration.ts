// SPDX-License-Identifier: AGPL-3.0-only
// Only server-owned room snapshots pass through this module. The outer room
// format and revision stay unchanged until a normal order commits the new map.
import { inWorld, worldContext, WIDTH, HEIGHT, distance, land, nearestTile, terrain } from './geography.ts'
import { passable, radius, siteError } from './rules.ts'
import { recipeError, supportedRecipe } from './frontier.ts'
import { visible } from './state.ts'
import type { Game } from './types.ts'

type LegacyGame = Omit<Game,'version'> & {version:1}
const oldWidth=180, oldHeight=90, scale=WIDTH/oldWidth

function corner(tile:number) {
  if (!Number.isInteger(tile) || tile<0 || tile>=oldWidth*oldHeight) throw new RangeError('Invalid saved tile.')
  return Math.floor(tile/oldWidth)*scale*WIDTH+(tile%oldWidth)*scale
}
const center=(tile:number)=>corner(tile)+(scale/2)*(WIDTH+1)
const wrap=(x:number,width:number)=>(x%width+width)%width

/** Preserve old offsets in a city's working area, including across the date line. */
function aroundCity(tile:number,old:LegacyGame,game:Game) {
  let nearest=Infinity, preferred=center(tile)
  old.cities.forEach((city,i)=>{
    const dx=wrap(tile%oldWidth-city.tile%oldWidth+oldWidth/2,oldWidth)-oldWidth/2
    const dy=Math.floor(tile/oldWidth)-Math.floor(city.tile/oldWidth)
    const gap=dx*dx+dy*dy, range=Math.max(Math.abs(dx),Math.abs(dy))
    if(range>2 || gap>=nearest) return
    const at=game.cities[i].tile
    const homeRow=Math.floor(at/WIDTH), row=homeRow+dy
    if(row<0 || row>=HEIGHT) return
    nearest=gap
    // Clip the corners of the old square to the same ring on the new grid.
    const offset=((homeRow&1)-(row&1))/2, halfSpan=range-Math.abs(dy)/2
    const column=Math.max(offset-halfSpan,Math.min(offset+halfSpan,dx))
    preferred=row*WIDTH+wrap(at%WIDTH+column,WIDTH)
  })
  return preferred
}

export function migrateGame(saved:LegacyGame|Game):Game {
  if(!supportedRecipe(saved)) throw new Error(recipeError)
  if(saved.version===2 && saved.hex) return saved
  const context=worldContext(saved.mapSeed,saved.players.length)
  return inWorld(context,()=>convert(saved))
}

function convert(saved:LegacyGame|Game):Game {
  if(saved.version===2) {
    // All v2 tile IDs stay put. Mark newly visible parts of the outer hex
    // rings as explored, without triggering contact events on load.
    const players=saved.players.map((p,owner)=>{
      const explored=new Set(p.explored)
      for(const tile of visible(saved,owner)) explored.add(tile)
      return {...p,explored:[...explored]}
    })
    return {...saved,hex:true,players}
  }
  if(saved.version!==1) throw new Error('Unsupported world version.')
  const game:Game={...structuredClone(saved),version:2,hex:true,improvements:{},cities:[]}
  const moved=new Map<number,number>()
  const used=new Set<number>()
  // A city, road and several units on one old tile must stay together. Distinct
  // old positions keep distinct destinations if a shoreline has moved.
  function place(tile:number,preferred:number,accept:(i:number)=>boolean) {
    const existing=moved.get(tile)
    if(existing!==undefined) return existing
    const to=nearestTile(preferred,t=>!used.has(t)&&accept(t))
    moved.set(tile,to)
    used.add(to)
    return to
  }
  for(const city of saved.cities) {
    const tile=place(city.tile,center(city.tile),t=>!siteError(t,game.cities))
    game.cities.push({...city,tile,buildings:[...city.buildings]})
  }
  for(const [key,kind] of Object.entries(saved.improvements)) {
    const old=Number(key), preferred=aroundCity(old,saved,game)
    const homes=game.cities.filter(c=>distance(c.tile,preferred)<=2)
    const local=homes.flatMap(c=>radius(c.tile,2)).filter(i=>land(i)&&!used.has(i))
    const suitable=local.filter(i=>kind!=='farm' || !['desert','tundra','mountains'].includes(terrain[i]))
    const options=new Set(suitable.length?suitable:local)
    const tile=place(old,preferred,t=>options.size?options.has(t):land(t))
    game.improvements[tile]=kind
  }
  for(const unit of game.units) {
    const p=game.players[unit.owner]
    unit.tile=place(unit.tile,aroundCity(unit.tile,saved,game),t=>passable(t,p))
  }
  for(const unit of game.units) if(unit.target!==null) {
    const p=game.players[unit.owner]
    const old=unit.target
    const destination=moved.get(old)??aroundCity(old,saved,game)
    unit.target=nearestTile(destination,t=>passable(t,p)&&t!==unit.tile)
    if(!moved.has(old)) moved.set(old,unit.target)
  }
  game.players.forEach((p,owner)=>{
    for(const entry of p.news) if(entry.tile!==undefined) entry.tile=moved.get(entry.tile)??center(entry.tile)
    // Keep every previously explored square degree. Revealing the new local
    // footprint must not replay first-contact events or advance a human turn.
    const explored=new Set<number>()
    for(const tile of p.explored) {
      const first=corner(tile), relocated=moved.get(tile)
      if(relocated!==undefined) explored.add(relocated)
      for(let y=0;y<scale;y++) for(let x=0;x<scale;x++) explored.add(first+y*WIDTH+x)
    }
    for(const tile of visible(game,owner)) explored.add(tile)
    p.explored=[...explored]
  })
  return game
}
