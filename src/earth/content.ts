// SPDX-License-Identifier: AGPL-3.0-only
import { count, numberText, tr } from './i18n.ts'
import { roster } from './roster.ts'
// Historical names are an alternate-history premise. Origins refer to modern Earth.
export type Style = 'stone'|'timber'|'tile'|'adobe'|'step'
type Civ = {
  name:string, modern?:string, region:string, color:string, style:Style, lon:number, lat:number,
  cities:string[], gift:'food'|'production'|'science'|'gold'|'faith'
}
function civ(name:string,region:string,lon:number,lat:number,color:string,style:Style,gift:Civ['gift'],cities:string,modern?:string):Civ {
  return {name,modern,region,lon,lat,color,style,gift,cities:cities.split('|')}
}
export const civs:Record<string,Civ> = {
  egypt:civ('Egypt','Nile Valley',31,30,'#f3c35c','adobe','food','Memphis|Thebes|Giza|Abydos|Heliopolis|Sais|Aswan'),
  rome:civ('Rome','Italian Peninsula',12.5,42,'#eb847d','stone','production','Rome|Ostia|Ravenna|Neapolis|Capua|Ariminum'),
  china:civ('China','Yellow River',113,35,'#f08348','tile','science','Luoyang|Chang’an|Kaifeng|Chengdu|Nanjing|Beijing'),
  maya:civ('Maya','Yucatán',-89,18,'#70d6b3','step','science','Tikal|Palenque|Uxmal|Calakmul|Copán|Mayapán'),
  india:civ('India','Ganges Plain',80,26,'#e6a8ef','tile','faith','Varanasi|Pataliputra|Mathura|Ujjain|Kannauj|Delhi'),
  greece:civ('Greece','Attica',23,38,'#8dcfff','stone','science','Athens|Corinth|Sparta|Argos|Thebes|Delphi'),
  persia:civ('Persia','Iranian Plateau',53,30,'#b7b0fd','stone','gold','Pasargadae|Persepolis|Susa|Ecbatana|Istakhr|Ray'),
  mali:civ('Mali','Upper Niger',-8,13,'#e3ce83','adobe','gold','Niani|Gao|Timbuktu|Djenné|Koumbi|Ségou'),
  japan:civ('Japan','Honshu',135.76,35.01,'#ffb0ca','tile','production','Kyoto|Nara|Osaka|Kamakura|Edo|Nagoya'),
  inca:civ('Inca','Central Andes',-72,-13.5,'#c8d55f','step','food','Cusco|Pisac|Ollantaytambo|Quito|Vilcashuamán|Cajamarca'),
  norse:civ('Norse','Southern Scandinavia',11,59.5,'#86dfe7','timber','production','Kaupang|Birka|Hedeby|Ribe|Bergen|Trondheim'),
  haudenosaunee:civ('Haudenosaunee','Great Lakes',-76,43,'#c6a9ee','timber','food','Onondaga|Kanienke|Oneida|Cayuga|Ganondagan'),
  swahili:civ('Swahili','East African coast',39,-6,'#a8dec0','stone','gold','Kilwa|Mombasa|Lamu|Pate|Malindi|Zanzibar'),
  khmer:civ('Khmer','Tonlé Sap',104,13,'#e8ac63','step','faith','Angkor|Hariharalaya|Isanapura|Koh Ker|Longvek'),
  ethiopia:civ('Ethiopia','Abyssinian Highlands',39,14,'#9cc580','stone','faith','Aksum|Adulis|Lalibela|Gondar|Harar'),
  mongolia:civ('Mongolia','Orkhon Valley',103,47,'#86afe5','timber','production','Karakorum|Ordu-Baliq|Khentii|Ölgii|Khovd'),
  spain:civ('Castile','Northern Meseta',-3.7,42.34,'#f36584','stone','faith',
    'Burgos|Toledo|Segovia|Valladolid|Ávila|Salamanca|Soria','Spain'),
  england:civ('Wessex','Itchen Valley',-1.31,51.06,'#f4efce','timber','science',
    'Winchester|Wantage|Wareham|Exeter|Wilton|Dorchester|Chippenham','England'),
  america:civ('Thirteen Colonies','Delaware Valley',-75.16,39.95,'#779bff','timber','gold',
    'Philadelphia|Boston|New York|Newport|Annapolis|Charles Town|Savannah','United States'),
  france:civ('West Francia','Seine Basin',2.35,48.85,'#a39bff','stone','food',
    'Paris|Laon|Reims|Tours|Orléans|Rouen|Poitiers','France'),
  // The Turku waterfront falls in a coastal cell. Start one hex upriver
  // so three escorts and both deposits fit beside the settler.
  finland:civ('Suomi','Aura River Valley',22.58,60.65,'#78caff','timber','science',
    'Turku|Porvoo|Ulvila|Rauma|Naantali|Viipuri|Hämeenlinna','Finland'),
  sweden:civ('Svear','Uppland',17.63,59.9,'#ffe14d','timber','production',
    'Uppsala|Sigtuna|Västerås|Strängnäs|Stockholm|Enköping|Örebro','Sweden'),
  portugal:civ('Portucale','Douro Estuary',-8.61,41.15,'#5cda90','stone','gold',
    'Porto|Guimarães|Braga|Viseu|Coimbra|Lamego|Barcelos','Portugal'),
  vietnam:civ('Đại Việt','Red River Delta',105.85,21.03,'#ff754a','tile','food',
    'Thăng Long|Hoa Lư|Vân Đồn|Thiên Trường|Tây Đô|Hội An|Phú Xuân','Vietnam'),
  indonesia:civ('Majapahit','East Java',112.38,-7.55,'#ffad94','step','faith',
    'Trowulan|Tuban|Gresik|Surabaya|Daha|Singhasari|Lasem','Indonesia')
}

export const eras = ['First settlements','Ancient world','Age of inquiry','Industrial age','Information age','Interplanetary age']
type Tech = {name:string,era:number,cost:number,requires:string[],effect:string}
function tech(name:string,era:number,cost:number,effect:string,...requires:string[]):Tech {
  return {name,era,cost,requires,effect}
}
export const techs:Record<string,Tech> = {
  farming:tech('Agriculture',0,14,'Workers can cultivate farms. Unlocks granaries.'),
  pottery:tech('Pottery',0,16,'Each city earns one more gold.'),
  lore:tech('Oral traditions',0,13,'Build shrines and establish a religion.'),
  stone:tech('Masonry',0,18,'Open mines and fortify cities.'),
  wheel:tech('The wheel',0,22,'Lay roads. Connected routes boost movement and income.','pottery'),
  writing:tech('Writing',1,32,'Build libraries.','pottery','lore'),
  sailing:tech('Sailing',1,24,'Build ships in coastal cities and cross coastal water.','pottery'),
  metal:tech('Metallurgy',1,34,'Warriors gain 3 attack and defense.','stone'),
  law:tech('Written law',1,45,'Adopt monarchy and build markets.','writing','farming'),
  geometry:tech('Geometry',1,42,'Mines yield an additional production.','writing','stone'),
  republic:tech('Civic assemblies',2,74,'Adopt a republic.','law'),
  navigation:tech('Ocean navigation',2,76,'All units can embark across oceans.','geometry','sailing'),
  academy:tech('Scholasticism',2,80,'Build universities.','geometry','law'),
  printing:tech('Printing',2,98,'Every library produces 2 more science.','academy'),
  engineering:tech('Engineering',2,105,'Movement increases by one.','metal','wheel','geometry'),
  steam:tech('Steam power',3,170,'Build factories.','engineering','printing'),
  medicine:tech('Public health',3,160,'All cities gain 2 food.','academy','farming'),
  electricity:tech('Electricity',3,215,'Factories produce 3 additional production.','steam'),
  parliament:tech('Constitutional politics',3,145,'Choose democracy or a planned economy.','republic','printing'),
  transport:tech('Global transport',3,185,'Double market income and gain one movement.','steam','navigation'),
  physics:tech('Modern physics',4,315,'Construct research institutes.','electricity','academy'),
  computers:tech('Computing',4,365,'All cities gain 4 science.','physics','printing'),
  biology:tech('Genetics',4,325,'Raise city population limits from 12 to 20.','medicine','electricity'),
  flight:tech('Orbital flight',4,390,'Construct the orbital shipyard.','physics','transport'),
  robotics:tech('Robotics',5,580,'Factories add 5 production.','computers','engineering'),
  fusion:tech('Cold fusion',5,770,'Construct a compact fusion core.','physics','robotics'),
  ecology:tech('Closed ecosystems',5,640,'Construct a self-sustaining habitat.','biology','computers'),
  mars:tech('Planetary engineering',5,920,'Launch a permanent settlement on Mars.','fusion','ecology','flight')
}
type Item = {name:string,cost:number,requires:string,detail:string,category:'unit'|'city'|'project'}
function item(name:string,cost:number,requires:string,detail:string,category:Item['category']='city'):Item {
  return {name,cost,requires,detail,category}
}
export const production:Record<string,Item> = {
  ...roster,
  granary:item('Granary',16,'farming','+2 food'),
  shrine:item('Shrine',18,'lore','+3 faith'),
  library:item('Library',22,'writing','+4 science'),
  walls:item('Walls',22,'stone','+5 city defense'),
  market:item('Market',29,'law','+4 gold'),
  university:item('University',48,'academy','+7 science'),
  factory:item('Factory',70,'steam','+5 production'),
  institute:item('Research institute',110,'physics','+10 science'),
  orbit:item('Orbital shipyard',185,'flight','Assemble your fleet above Earth.','project'),
  reactor:item('Fusion core',225,'fusion','Supply the colony with energy.','project'),
  habitat:item('Living habitat',220,'ecology','Close the air, water and food cycles.','project'),
  colony:item('Mars colony',350,'mars','Requires all three projects. Completion wins.','project')
}
export const projects=['orbit','reactor','habitat','colony']
type Law = {name:string,requires:string,effect:string}
export const governments:Record<string,Law> = {
  clan:{name:'Clan council',requires:'',effect:'+1 food per city'},
  monarchy:{name:'Monarchy',requires:'law',effect:'+2 production per city, +2 attack and defense for combat units'},
  republic:{name:'Republic',requires:'republic',effect:'+2 science and +2 gold per city'},
  democracy:{name:'Democracy',requires:'parliament',effect:'+35% science in each city'},
  planned:{name:'Planned economy',requires:'parliament',effect:'+40% production in each city'}
}
export const religions:Record<string,string> = {
  'River Covenant':'+2 food per city',
  'Keepers of the Flame':'+2 production per city',
  'The Open Sky':'+2 science per city',
  'Path of the Sun':'+3 gold per city'
}
export type Program='transport'|'consortium'
export const prerequisites=(id:string,program?:Program)=>
  id==='flight'&&program==='consortium'?['physics','parliament']:techs[id].requires
export function nextTech(goal:string,known:string[],program?:Program):string {
  if (!goal || known.includes(goal)) return ''
  for (const id of prerequisites(goal,program)) {
    const next=nextTech(id,known,program)
    if (next) return next
  }
  return goal
}
// The selected research path may end before all optional discoveries are known.
export function idleResearch(known:string[]) {
  const left=Object.keys(techs).length-known.length
  if(!left) return tr('All discoveries complete','Se han realizado todos los descubrimientos')
  return tr('Goal complete · ','Objetivo cumplido · ')+count(left,'discovery left','discoveries left','descubrimiento pendiente','descubrimientos pendientes')
}
// Legacy chronology retained for stable historical campaign exports.
// The interface uses the graduated scale in calendar.ts.
export const YEARS_PER_TURN=100
export function year(turn:number) {
  const elapsed=(turn-1)*YEARS_PER_TURN
  // Counting forward from 1 BC goes directly to 1 AD.
  const date=elapsed<10000 ? elapsed-10000 : elapsed-10000+1
  return numberText(Math.abs(date))+(date<0?tr(' BC',' a. C.'):tr(' AD',' d. C.'))
}
