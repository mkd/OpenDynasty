// SPDX-License-Identifier: AGPL-3.0-only
import { neighbors } from './geography.ts'
import { tr } from './i18n.ts'
import type { City, Empire, Improvement, View } from './types.ts'

type Works=Record<number,Improvement>
type Borders=Record<number,number>

// A link reaches the city itself or one of its neighbors. The next may
// extend into ring two. Two links meet every service's capacity, so no
// foreign tiles or changes outside the working district can affect income.
function connections(c:City,works:Works,claims?:Borders) {
  function road(tile:number) {
    return works[tile]==='road'&&(!claims||claims[tile]===c.id)
  }
  let first:number|undefined
  if(road(c.tile)) first=c.tile
  for(const tile of neighbors(c.tile)) if(road(tile)) {
    if(first!==undefined) return 2
    first=tile
  }
  if(first===undefined) return 0
  return first!==c.tile && neighbors(first).some(road)?2:1
}

// Roads retain their basic gold and travel effects. The connected network
// adds production, market receipts and visiting researchers before reforms.
export function infrastructure(c:City,p:Empire,works:Works,claims?:Borders) {
  const links=p.living&&p.techs.includes('steam')?Math.min(c.population,connections(c,works,claims)):0
  const production=links&&c.buildings.includes('factory')?2*links:0
  const gold=links&&p.techs.includes('electricity')&&c.buildings.includes('market')?2:0
  const science=links===2&&p.techs.includes('transport')&&p.techs.includes('physics')&&c.buildings.includes('institute')?4:0
  return {links,production,gold,science}
}

export function infrastructureHint(p:Empire,id:string) {
  if(!p.living) return ''
  switch(id) {
    case 'steam':return tr(' Rail freight adds 2 production per connected road at a factory, up to two roads per city.',
      ' El tren de mercancías suma 2 de producción por camino conectado a una fábrica, hasta dos por ciudad.')
    case 'electricity':return tr(' A market with a connected road earns 2 more gold from the power grid.',
      ' Un mercado con un camino conectado gana 2 de oro más gracias a la red eléctrica.')
    case 'transport':case 'physics':return tr(' Global transport and Modern physics open an airport at research institutes with two connected roads. Visiting scholars add 4 science.',
      ' Transporte global y Física moderna abren un aeropuerto en institutos con dos caminos conectados. Los visitantes suman 4 de ciencia.')
    default:return ''
  }
}

export function infrastructurePanel(v:View,c:City) {
  const p=v.self
  if(c.owner!==v.me||!p.living||!p.techs.includes('steam')) return ''
  const {links,production,gold,science}=infrastructure(c,p,v.improvements,v.claims)
  function service(title:string,benefit:string,requirement:string,active:number) {
    return '<small><b>'+title+'</b> · '+(active?benefit:requirement)+'</small>'
  }
  const rail=tr('Rail freight','Tren de mercancías'),grid=tr('Power grid','Red eléctrica')
  return '<details class="district" data-section="infrastructure"><summary><b>'+tr('Infrastructure','Infraestructura')+
    '</b> · '+links+tr('/2 connected roads','/2 caminos conectados')+'</summary><div class="highlight">'+
    service(rail,'+'+production+tr(' production',' de producción'),
      tr('Factory and road','Fábrica y camino'),production)+
    service(grid,tr('+2 gold','+2 de oro'),tr('Electricity, market and road','Electricidad, mercado y camino'),gold)+
    service(tr('Airport','Aeropuerto'),tr('+4 science','+4 de ciencia'),
      tr('Global transport, research institute and two roads','Transporte global, instituto de investigación y dos caminos'),science)+
    '<small>'+tr('Start a road in or beside this city and extend it within its border. One resident works each link. Bonuses shown before government effects.',
      'Empieza un camino en la ciudad o junto a ella y prolóngalo sin salir de su territorio. Cada tramo necesita un habitante. Bonificaciones antes de aplicar los efectos del gobierno.')+
    '</small></div></details>'
}
