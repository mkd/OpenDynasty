// SPDX-License-Identifier: AGPL-3.0-only
// Original architectural artwork © OpenDynasty contributors, CC BY-SA 4.0.
// The layered vector masters below are shared by Canvas and the SVG exporter.
// Every footprint is centered on x=40, with its front step at y=100.
import type { City } from './types.ts'
import type { Brush } from './paint.ts'

type Ink=[fill:string,d:string]
const flagstone:Ink=['#21170e96','M1 82 43 70 80 81 41 99Z']
const plaster:Ink=['#f5d69c','M5 70 48 65 48 93 5 84Z']
const shade:Ink=['#86543c','M48 65 74 61 74 81 48 93Z']
const market:Ink[]=[
  flagstone,plaster,shade,
  ['#5b3324','M8 54 11 54 11 85 8 85ZM44 66 47 66 47 92 44 92ZM67 53 70 53 70 83 67 83Z'],
  ['#34211b','M11 68 44 75 44 88 11 81ZM48 74 68 65 68 82 48 91Z'],
  ['#cc6b27','M7 79 46 86 69 77 69 84 46 94 7 85Z'],
  ['#f7d986','M8 78 46 85 65 77 69 78 46 88 8 81Z'],
  ['#803a25','M2 57 21 41 67 49 78 58 47 75 3 65Z'],
  ['#f2dfb6','M3 57 21 38 66 46 76 57 47 68Z'],
  ['#bb4324','M3 57 21 38 28 39 10 59ZM18 61 35 40 42 42 26 63ZM34 65 49 43 57 44 41 67Z'],
  ['#6c2f20','M47 68 66 46 76 57Z'],
  ['#eed69b','M3 57 47 68 47 71 3 60Z'],
  ['#bc7f40','M8 75 16 75 16 80 9 79ZM29 79 37 78 37 83 29 82Z'],
  ['#557442','M17 76 20 72 26 73 28 81 16 79Z'],
  ['#fff0c8','M20 38 65 46 65 48 21 40Z']
]
const works:Ink[]=[
  flagstone,
  ['#45271f','M12 69 15 13 24 11 30 68ZM50 73 53 27 61 26 65 72Z'],
  ['#b95d38','M12 68 15 13 21 15 21 67ZM50 70 53 27 58 28 58 68Z'],
  ['#f5b468','M14 12 23 10 26 13 21 15 14 14ZM51 27 59 24 63 26 58 29Z'],
  ['#e7c093','M14 23 22 24 22 29 14 28ZM52 37 58 38 58 42 52 41Z'],
  ['#a9512c','M6 57 45 63 45 94 6 84Z'],
  ['#633727','M45 62 74 50 74 82 45 94Z'],
  ['#35464a','M3 56 26 42 30 54 53 42 44 68Z'],
  ['#cca272','M4 57 26 42 26 63ZM24 61 46 46 46 68Z'],
  ['#7c8984','M3 57 28 40 54 34 31 50 26 43ZM25 61 45 45 73 36 51 54Z'],
  ['#23353c','M10 65 16 66 16 73 10 72ZM19 67 24 68 24 75 19 74ZM27 86V75Q33 67 40 78V90ZM50 70 58 66 58 84 50 88ZM62 65 69 61 69 77 62 81Z'],
  ['#ffd181','M11 65 14 66 14 70 11 69ZM52 71 56 69 56 75 52 77ZM63 66 66 64 66 69 63 71Z'],
  ['#efaa6b','M6 79 45 88 45 90 6 81ZM5 59 45 68 45 70 5 61Z']
]
const hall:Ink[]=[
  flagstone,plaster,shade,
  ['#7d4428','M9 55 49 64 49 90 9 82Z'],
  ['#efe4bf','M6 80 45 88 77 76 77 80 45 94 6 85Z'],
  ['#542f24','M2 54 27 36 72 44 78 55 48 67Z'],
  ['#b4522a','M2 52 24 35 54 25 77 50 47 62Z'],
  ['#ffe2a8','M3 53 24 36 48 62ZM5 54 47 63 47 67 5 58Z'],
  ['#a27548','M13 52 24 42 37 57Z'],
  ['#f9d79c','M9 56 14 57 14 83 9 82ZM19 58 24 59 24 85 19 84ZM29 60 34 61 34 87 29 86ZM40 62 45 63 45 89 40 88Z'],
  ['#372620','M54 68 59 66 59 76 54 78ZM65 63 70 61 70 71 65 73Z']
]
const observatory:Ink[]=[
  ...hall,
  ['#583c23','M11 48V39A26 24 0 0 1 63 39L65 47Q47 59 11 48Z'],
  ['#305660','M12 40Q30 49 62 40C62 10 14 5 12 40Z'],
  ['#699a91','M12 40Q27 44 35 43V17Q16 18 12 40Z'],
  ['#dec48e','M10 40Q31 48 64 40L64 45Q33 53 10 45ZM36 20V10H39V20Z'],
  ['#e5e3bf','M17 35Q20 21 35 19Q25 23 24 37Z'],
  ['#182d32','M39 18Q54 22 54 42L47 43Q47 23 37 18Z']
]
const tower:Ink[]=[
  flagstone,
  ['#b6b59b','M7 34 47 40 47 91 7 82Z'],
  ['#243f45','M47 40 70 30 70 79 47 91Z'],
  ['#ede3c1','M7 34 29 25 70 30 47 40Z'],
  ['#37626e','M22 30V12L49 16V35Z'],
  ['#122d36','M49 16 61 10 61 32 49 35Z'],
  ['#f7dd97','M22 12 34 7 61 10 49 16ZM11 79 45 86 45 89 11 82Z'],
  ...Array.from({length:6},(_,i):Ink=>['#376672','M10 '+(38+i*6)+'l34 6v4l-34 -6Z']),
  ...Array.from({length:6},(_,i):Ink=>[i%3?'#647e7d':'#ffd78b','M50 '+(44+i*6)+'l17 -7v3l-17 7Z']),
  ['#efe0b3','M13 35 15 35 15 82 13 81ZM31 38 33 38 33 86 31 85ZM41 39 43 39 43 88 41 87Z']
]
const orbital:Ink[]=[
  ...tower,
  ['#213443','M23 18 58 8 58 28 30 32Z'],
  ['#99d6d3','M25 19 55 11 55 24 29 30Z'],
  ['#f8f2d5','M4 5Q15 35 45 13Q21 13 4 5ZM19 16 21 1 23 16ZM18 20 24 20 29 35 13 35Z'],
  ['#686457','M21 21H25L30 35H24Z']
]
const masters={market,works,hall,observatory,tower,orbital}
export type Ward=keyof typeof masters

export function wardSVG(id:Ward) {
  const title='OpenDynasty '+id
  const paths=masters[id].map(([fill,d],i)=>'  <path id="layer-'+i+'" fill="'+fill+'" d="'+d+'"/>')
  return ['<svg xmlns="http://www.w3.org/2000/svg" width="640" height="800" viewBox="0 0 80 100">',
    '  <title>'+title+'</title>','  <metadata>OpenDynasty contributors, CC BY-SA 4.0</metadata>',...paths,'</svg>',''].join('\n')
}

const paths=new Map<Ward,[string,Path2D][]>()
export function drawWard(c:Brush,id:Ward,x:number,y:number,width:number) {
  let layers=paths.get(id)
  if(!layers) {
    layers=masters[id].map(([fill,d])=>[fill,new Path2D(d)])
    paths.set(id,layers)
  }
  c.save()
  c.translate(x-width*.5,y-width*1.25)
  c.scale(width/80,width/80)
  for(const [fill,path] of layers){c.fillStyle=fill;c.fill(path)}
  c.restore()
}

type Shore={hasWater:(tile:number,x:number,y:number)=>boolean}
export function wards(city:Pick<City,'tile'|'buildings'|'population'>,era:number,shore?:Shore) {
  const built=(id:string)=>city.buildings.includes(id)
  const lots:{id:Ward,x:number,y:number,width:number}[]=[]
  function add(id:Ward,x:number,y:number,width:number) {
    const dry=(at:number)=>!shore||[-.3,0,.3].every(dx=>!shore.hasWater(city.tile,(at+dx*width)/100,(y-width*.1)/74))
    if(!dry(x)) {
      x*=.7
      if(!dry(x)) return
    }
    lots.push({id,x,y,width})
  }
  if(era>=4 && city.population>=5) add(era>=5?'orbital':'tower',23,-13,22)
  if(built('factory')) add('works',-30,-6,25)
  if(built('institute')||built('university')||built('library'))
    add(built('institute')?'observatory':'hall',-31,16,21)
  if(built('market')) add('market',12,21,24)
  return lots
}
