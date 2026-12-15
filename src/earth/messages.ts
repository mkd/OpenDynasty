// SPDX-License-Identifier: AGPL-3.0-only
// Persist the English text alongside stable message IDs. The server never
// reads a user's locale and display changes do not rewrite older reports.
export const messages = {
  finalRace:['{civ} has completed all three orbital projects. The Mars colony can now decide the race.','{civ} ha completado los tres proyectos orbitales. La colonia de Marte puede decidir la partida.'],
  victory:['{civ} wins. {reason}','Victoria de {civ}. {reason}'],
  age:['{era} begins with the discovery of {tech}.','{era} · La investigación de {tech} inaugura una nueva etapa.'],
  era:['Entered the {era} era.','Comienza la era {era}.'],
  patron:['{city} became the permanent seat of learning. +3 science and +1 faith.','{city} es la sede del saber. +3 de ciencia y +1 de fe.'],
  tradition:['Established the tradition of {name}.','Se estableció la tradición de {name}.'],
  program:['Orbital flight will follow {path}.','El vuelo orbital se investigará tras {path}.'],
  upgraded:['{unit} upgraded to {item} for {price} gold.','{unit} se convirtió en {item} por {price} de oro.'],
  released:['The resource pin in {city} was released after capture.','Se liberó el recurso fijado en {city} tras la conquista.'],
  workerBlocked:['No reachable improvement. Move this worker closer to a city or choose another order.','Sin mejoras al alcance. Acerca el trabajador a una ciudad o elige otra orden.'],
  queueSkip:['{city} skipped {item} · {reason}','{city} omitió {item} · {reason}'],
  queueBatch:['{city} skipped {items}.','{city} omitió {items}.'],
  assembly:['{city} held a scholarly assembly. +{grant} science.','{city} celebró una asamblea académica. +{grant} de ciencia.'],
  traditionRename:['Renamed tradition to {name}.','La tradición ahora se llama {name}.'],
  warehouse:['Depot built. This exchange now pays 2 extra gold each harvest.','Almacén construido. Este intercambio aporta 2 de oro más por cosecha.'],
  exchange:['{civ} · {cargo} · {reason}','{civ} · {cargo} · {reason}'],
  battleDetail:['Clash with {civ}. Attacker {unit}{outcome} · Defender {item}{damage}.','Enfrentamiento con {civ}. Atacante {unit}{outcome} · Defensor {item}{damage}.'],
  defendDetail:['Attacked by {civ}. Attacker {unit}{outcome} · Defender {item}{damage}.','Ataque de {civ}. Atacante {unit}{outcome} · Defensor {item}{damage}.'],
  settle:['Settle your first city to begin research. Your homeland is {region}.','Funda tu primera ciudad para investigar. Tu tierra natal es {region}.'],
  explore:['Settle your first city to begin research. Explore the New World.','Funda tu primera ciudad para investigar. Explora el Nuevo Mundo.'],
  seek:['Scouts can seek neighbors at the River Fair.','Los exploradores pueden buscar vecinos en la Feria del Río.'],
  contact:['First contact with {civ}. Diplomacy is open.','Primer contacto con {civ}. Ya puedes negociar.'],
  found:['{city} founded. The governor will manage construction.','Se fundó {city}. El gobernador se ocupará de la construcción.'],
  rename:['{city} is now called {name}.','{city} ahora se llama {name}.'],
  funded:['{city} funded {item}.','{city} financió {item}.'],
  refund:['{city} refunded {amount} gold.','{city} devolvió {amount} de oro.'],
  festival:['{city} celebrates. Population will grow at the next harvest.','{city} está de fiesta. La población crecerá en la próxima cosecha.'],
  rivalProject:['{civ} completed {item}.','{civ} completó {item}.'],
  complete:['{place} completed {item}.','{place} completó {item}.'],
  discover:['Discovered {tech}. {effect}','Se descubrió {tech}. {effect}'],
  government:['Adopted {policy}.','Se adoptó el sistema de {policy}.'],
  religion:['Founded {faith}.','Se fundó la religión {faith}.'],
  improve:['Completed a {work}.','Se terminó la mejora de {work}.'],
  arrival:['{unit} reached its destination.','{unit} llegó a su destino.'],
  blocked:['Route blocked. No clear path remains. Choose a new destination.','Ruta bloqueada. No queda un camino libre. Elige otro destino.'],
  lost:['Lost {unit}.','Unidad perdida: {unit}.'],
  sight:['{unit} spotted a hostile unit nearby.','{unit} avistó una unidad hostil cerca.'],
  battle:['Clash with {civ}.','Enfrentamiento con {civ}.'],
  defend:['Attacked by {civ}.','Ataque de {civ}.'],
  capture:['{civ} took {city}.','{civ} conquistó {city}.'],
  defeat:['{civ} has fallen.','{civ} ha caído.'],
  relation:['{civ} · {relation}.','{civ} · {relation}.'],
  mission:['{unit} · {task}.','{unit} · {task}.'],
  proposal:['River Fair proposal · {toll} gold toll for {term} harvests.','Propuesta de la Feria del Río · Peaje de {toll} de oro durante {term} cosechas.'],
  decline:['Passage declined. Negotiations reopen on turn {turn}.','Paso rechazado. Las negociaciones se reanudan en el turno {turn}.'],
  agreement:['Passage agreed. Both cities gain gold for {term} harvests.','Paso acordado. Ambas ciudades ganan oro durante {term} cosechas.'],
  closed:['River Fair closed. Both payments pause until a detour or a new agreement.','Feria del Río cerrada. Los pagos se suspenden hasta acordar un desvío o un nuevo trato.'],
  bypass:['The bypass pays the carrier 1 gold per harvest. No toll is collected.','El desvío paga al transportista 1 de oro por cosecha. No se cobra peaje.'],
  expired:['River Fair agreement ended. New terms need both signatures.','Terminó el acuerdo de la Feria del Río. El nuevo acuerdo requiere ambas firmas.'],
  deadline:['Turn {turn} deadline and grace period ended. {reason}','Terminó el plazo y el período de cortesía del turno {turn}. {reason}'],
  frontierNotice:['{reason}','{reason}'],
  alert:['Withdraw your guard from River Fair before turn {turn} to avoid war.','Retira tu guardia de la Feria del Río antes del turno {turn} para evitar la guerra.']
} as const

export type Message = { text:string, key:string, params:Record<string,string|number> }

// Only named placeholders in the template are replaced, once. Player
// names are literal values and never treated as templates or HTML.
export function interpolate(template:string,params:Message['params']) {
  return template.replace(/\{(\w+)\}/g,(_,name)=>String(params[name]))
}
export function report(key:keyof typeof messages,params:Message['params']={}):Message {
  return {key,params,text:interpolate(messages[key][0],params)}
}
