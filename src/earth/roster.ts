// SPDX-License-Identifier: AGPL-3.0-only
// One definition feeds city production, discoveries, orders, AI and the gallery.
// Values are OpenDynasty balance points. They do not model real equipment.
export type Form='worker'|'settler'|'warrior'|'explorer'|'infantry'|'rider'|'elephant'|'wagon'|'siege'|'tank'|'motor'|'sail'|'steamship'|'sub'|'carrier'|'plane'|'rotor'|'jet'|'orb'|'civil'|'beast'|'saucer'|'storm'
export type Domain='land'|'sea'|'air'
export const skills={
  found:'Found a city. Training uses one citizen.',
  improve:'Build roads, farms or mines. Can automate.',
  scout:'Explore automatically or chart a route.',
  trade:'Deliver to a different friendly city for gold.',
  migrate:'Join another city to add a citizen. Training uses one citizen.',
  study:'Complete a survey abroad to earn science.',
  envoy:'Meet another civilization to earn faith and gold.',
  restore:'Repair friendly units on this hex.',
  guard:'Gain 4 extra strength when fortified.',
  siege:'Gain 6 strength against a city garrison.',
  strike:'Single use. Resolves one battle and cannot take territory.',
  patrol:'Embarked allies nearby gain 4 defense.',
  rally:'Nearby friendly defenders gain 3 strength.',
  terrain:'Gain 4 strength defending forests, hills and mountains.',
  mobile:'Fast field formation.',
  battle:'Contest territory and defend friendly cities.',
  survey:'Long-range observation. Cannot initiate combat.'
}
export type Skill=keyof typeof skills
function entry(name:string,form:Form,requires:string,cost:number,power:number,moves:number,skill:Skill='battle',sight=2) {
  const domain:Domain=['sail','steamship','carrier','sub','storm'].includes(form)?'sea':
    ['plane','rotor','jet','orb','saucer'].includes(form)?'air':'land'
  const combat=power>0
  // Keep the historical weight for bot selection and refit eligibility.
  // Civilian designs can defend even though they cannot initiate battle.
  const attack=power, defense=power||(form==='explorer'?3:1)
  return {name,form,requires,cost,power,attack,defense,moves,skill,domain,sight,combat,category:'unit' as const,
    detail:skills[skill]+' '+(combat?power+' strength · ':'')+moves+' base moves · '+sight+' sight'}
}
export const roster={
  settler:entry('Settler','settler','',24,0,1,'found'),
  worker:entry('Worker','worker','',14,0,2,'improve'),
  explorer:entry('Explorer','explorer','',10,0,3,'scout',4),
  warrior:entry('Warrior','warrior','',16,8,2),
  // Early line and field formations.
  militia:entry('Militia','infantry','lore',10,6,1,'guard'),
  hunter:entry('Hunter','infantry','lore',17,7,3,'terrain',3),
  phalanx:entry('Phalanx','infantry','stone',20,11,1,'guard'),
  archer:entry('Archers','infantry','farming',19,10,2,'terrain',3),
  legion:entry('Legion','infantry','metal',27,16,2),
  pikeman:entry('Pikemen','infantry','law',26,15,2,'guard'),
  fanatic:entry('Fanatics','infantry','lore',15,9,2),
  mercenary:entry('Mercenaries','infantry','writing',22,13,2),
  tracker:entry('Bounty hunter','infantry','law',31,13,3,'terrain',4),
  musketeer:entry('Musketeers','infantry','engineering',37,22,2),
  partisan:entry('Partisans','infantry','parliament',38,24,3,'terrain',3),
  rifleman:entry('Riflemen','infantry','steam',43,29,2,'guard'),
  alpine:entry('Alpine troops','infantry','medicine',48,28,3,'terrain',4),
  marine:entry('Marines','infantry','transport',55,33,3,'siege',3),
  paratrooper:entry('Paratroopers','infantry','flight',65,35,5,'mobile',4),
  mech:entry('Mechanized infantry','motor','computers',79,44,4,'guard',3),
  // Mounted and mobile.
  horseman:entry('Horsemen','rider','farming',22,11,3,'mobile',3),
  chariot:entry('Chariot','rider','wheel',23,13,3,'mobile'),
  elephant:entry('War elephants','elephant','metal',33,17,1,'siege'),
  knight:entry('Knights','rider','academy',35,21,3,'mobile'),
  crusader:entry('Crusaders','rider','republic',38,19,3,'rally'),
  dragoon:entry('Dragoons','rider','printing',43,23,4,'mobile'),
  cavalry:entry('Cavalry','rider','steam',48,27,4,'mobile',3),
  tank:entry('Tank','tank','electricity',68,39,4,'mobile',3),
  catapult:entry('Catapult','siege','geometry',31,16,1,'siege'),
  cannon:entry('Cannon','siege','engineering',41,24,1,'siege'),
  artillery:entry('Artillery','siege','steam',52,32,1,'siege'),
  howitzer:entry('Howitzer','siege','computers',78,44,2,'siege',3),
  // Fleets deploy from coastal cities.
  boat:entry('Fishing boat','sail','sailing',12,0,3,'scout',4),
  trireme:entry('Trireme','sail','sailing',23,15,3,'patrol',3),
  longboat:entry('Longboat','sail','sailing',27,17,4,'mobile',3),
  sail:entry('Merchant sail','sail','navigation',29,0,5,'trade',4),
  caravel:entry('Caravel','sail','navigation',32,18,5,'mobile',5),
  galleon:entry('Galleon','sail','navigation',39,22,4,'patrol',3),
  frigate:entry('Frigate','sail','engineering',43,26,4,'mobile',4),
  ironclad:entry('Ironclad','steamship','steam',49,31,3,'guard',3),
  destroyer:entry('Destroyer','steamship','transport',60,35,6,'patrol',4),
  cruiser:entry('Cruiser','steamship','electricity',64,38,5,'mobile',4),
  aegis:entry('Aegis cruiser','steamship','computers',86,47,5,'rally',5),
  battleship:entry('Battleship','steamship','physics',91,51,4,'guard',4),
  submarine:entry('Submarine','sub','physics',73,42,5,'mobile',5),
  carrier:entry('Aircraft carrier','carrier','flight',102,43,5,'rally',6),
  transport:entry('Transport','steamship','transport',49,24,5,'patrol',3),
  ssbn:entry('Strategic submarine','sub','robotics',114,56,6,'patrol',5),
  storm:entry('Storm chaser','storm','ecology',88,0,7,'scout',7),
  // Air and single-use strategic pieces. No occupation from the air.
  biplane:entry('Biplane','plane','transport',50,24,6,'mobile',5),
  fighter:entry('Fighter','plane','physics',70,38,7,'mobile',4),
  bomber:entry('Bomber','plane','physics',78,41,5,'siege',4),
  helicopter:entry('Helicopter','rotor','computers',72,37,6,'rally',4),
  awacs:entry('Airborne radar · AWACS','plane','computers',80,0,7,'survey',8),
  stealthfighter:entry('Stealth fighter','jet','robotics',96,51,9,'mobile',5),
  stealthbomber:entry('Stealth bomber','jet','robotics',108,57,7,'siege',4),
  missile:entry('Cruise missile','orb','computers',52,69,6,'strike',3),
  atomic:entry('Atomic bomb','orb','physics',115,120,4,'strike',2),
  icbm:entry('ICBM','orb','fusion',143,145,9,'strike',3),
  // Civic missions.
  nomad:entry('Nomads','settler','wheel',33,0,2,'found',3),
  migrant:entry('Migrants','civil','pottery',14,0,2,'migrate'),
  engineer:entry('Engineers','worker','engineering',27,0,4,'improve',3),
  mechanic:entry('Mechanic','worker','steam',37,0,3,'restore'),
  caravan:entry('Caravan','wagon','writing',21,0,2,'trade'),
  freight:entry('Freight','motor','transport',43,0,4,'trade',3),
  emissary:entry('Emissary','civil','lore',13,0,3,'envoy',3),
  diplomat:entry('Diplomat','civil','law',23,0,4,'envoy',4),
  spy:entry('Spy','civil','printing',39,0,4,'study',5),
  leader:entry('Leader','civil','law',41,10,2,'rally',3),
  chieftain:entry('Frontier chieftain','civil','lore',27,8,3,'rally',3),
  // Off-world research also changes which expeditions can cross Earth.
  pioneer:entry('Habitat pioneer','settler','ecology',64,0,4,'found',4),
  exosuit:entry('Exosuit crew','worker','robotics',54,0,6,'improve',4),
  android:entry('Synthetic guard','infantry','robotics',82,46,4,'guard',4),
  sensor:entry('Survey sphere','saucer','robotics',83,0,9,'scout',7),
  packbeast:entry('Tundra caravan','beast','biology',55,0,4,'trade',4),
  titan:entry('Plated titan','beast','ecology',92,52,3,'siege',3),
  runner:entry('Crest runner','beast','biology',62,33,6,'terrain',4),
  shell:entry('Shell guardian','beast','biology',74,42,2,'guard',4),
  bathyscaphe:entry('Deep explorer','sub','ecology',90,0,7,'scout',7),
  researchship:entry('Ocean laboratory','sail','ecology',85,0,5,'restore',5),
  hovercraft:entry('Tidal ferry','steamship','robotics',78,37,7,'patrol',4),
  disc:entry('Aurora scout','saucer','fusion',108,53,9,'mobile',6),
  halo:entry('Eclipse wing','saucer','fusion',129,61,7,'siege',5),
  walker:entry('Frontier walker','tank','robotics',113,54,4,'terrain',4),
  seed:entry('Seed vault','civil','ecology',68,0,5,'migrate',3),
  drake:entry('Kiln drake','beast','ecology',88,48,5,'mobile',4),
  basalt:entry('Basalt drake','beast','fusion',121,61,3,'guard',3),
  hound:entry('Pathfinder hound','beast','ecology',46,0,6,'scout',6),
  skyguard:entry('Orbital guard','infantry','fusion',107,48,5,'rally',5),
  glider:entry('Orbital glider','jet','fusion',115,62,8,'mobile',6)
}
export type Kind=keyof typeof roster
export const kinds=Object.keys(roster) as Kind[]
export function isUnit(id:string):id is Kind {return Object.hasOwn(roster,id)}
export function usesCitizen(id:string) {
  return isUnit(id) && ['migrate','found'].includes(roster[id].skill)
}
export function canAutomate(id:Kind) {return ['improve','scout'].includes(roster[id].skill)}
export function unitIcon(id:Kind) {
  const u=roster[id]
  if(u.domain==='sea') return 'port'
  if(u.domain==='air') return 'compass'
  if(u.combat) return 'guard'
  switch(u.skill) {
    case 'trade':return 'coin'
    case 'improve':return 'wood'
    case 'restore':return 'undo'
    case 'found':case 'migrate':return 'city'
    case 'envoy':return 'treaty'
    default:return 'compass'
  }
}
