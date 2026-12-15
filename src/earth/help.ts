// SPDX-License-Identifier: AGPL-3.0-only
import { turnDate } from './calendar.ts'
import { language } from './i18n.ts'

type Topic = [string,...string[]]

function topics(managed:boolean):Topic[] {
  return language()==='es'?[
    ['Primeros pasos',
      'Empiezas con 100 de oro. Selecciona tu colono y pulsa <b>Fundar ciudad</b>. El gobernador se encarga de la producción. Usa <b>Comprar</b> para pagar con oro.',
      'Funda otra ciudad a tres hexágonos o más. Pulsa <b>Sin órdenes</b> para revisar tus unidades antes de terminar el turno.'],
    ['Movimiento y órdenes',
      'Elige una unidad y un hexágono resaltado. Usa <b>Ir a</b> para ver la ruta y los turnos. El signo ≈ indica una estimación. En pantalla táctil, pulsa de nuevo para confirmar.',
      'Las cifras indican <b>ataque / defensa / movimientos restantes</b>. En los diseños y las unidades rivales ves los movimientos por turno.',
      '<b>Esperar</b> omite un turno. <b>Vigilar</b> avisa cuando un enemigo se acerca a dos hexágonos. <b>Fortificar</b> mejora la defensa a partir del turno siguiente. <b>Recuperar</b> dura hasta que la unidad se cure. <b>Reactivar</b> devuelve el control manual.',
      'Pulsa una pila numerada o abre <b>Guarnición</b> en la ciudad. Los exploradores y los trabajadores automáticos actúan al final del turno.'],
    ['Cómo botar un trirreme',
      'Investiga Alfarería y Navegación. En una ciudad junto a la costa, abre <b>Barcos</b> y elige Trirreme. Un río no basta. Para entrar en el océano necesitas Navegación oceánica.',
      'Cuando esté listo, selecciónalo en la guarnición y elige un hexágono de agua adyacente. Usa <b>Ir a</b> para volver a un puerto propio.'],
    ['Recursos y ciudades',
      'Cada habitante trabaja un recurso cercano. Empieza con fruta o ciervos. Aprende Navegación para pescar y Albañilería para trabajar piedra y oro.',
      'Las mejoras sirven a ciudades a dos hexágonos o menos. Una nueva mejora sustituye a la anterior. Los animales del mapa son decorativos.'],
    ['Investigación y sociedad',
      'Elige un objetivo para investigar sus requisitos en orden. Si no eliges otro, la investigación empieza con Agricultura y continúa hacia Marte.',
      'En <b>Sociedad</b> puedes cambiar de gobierno y fundar una religión. En <b>Mundo</b> puedes negociar con tus vecinos.'],
    ['Eras e infraestructura',
      'Tu descubrimiento más avanzado determina tu era. Construye dos caminos conectados junto a tu ciudad. Cada tramo necesita un habitante.',
      'Tras descubrir Máquina de vapor, abre <b>Infraestructura</b> para ver los requisitos del ferrocarril, la red eléctrica y el aeropuerto.',
      'En una ciudad propia, compara unidades de la misma función. Un modelo de dos eras más avanzado puede tener descuento.'],
    ['Mapas y rivales',
      'Tierra usa territorios históricos. Nuevo Mundo genera continentes. Puedes jugar con hasta 15 rivales. En Fácil prefieren la paz. En Difícil se expanden e investigan antes.',
      'En Fronteras vivas, funda una ciudad en el puerto o ve al interior. Ordena a tu explorador <b>Buscar vecinos</b> y revisa el acuerdo en <b>Mundo</b>.'],
    ['Cómo ganar',
      'Completa el astillero orbital, el núcleo de fusión y el hábitat. Investiga Ingeniería planetaria y termina la colonia de Marte.',
      'También ganas si eres la última civilización independiente. Pierdes si te quedas sin ciudades ni colonos.'],
    ['Nombre y partidas guardadas',
      'Escribe tu nombre antes de empezar. Puedes cambiarlo desde el menú sin cambiar tu cuenta. En <b>Guardar</b> ponle un título a tu partida. Vuelve desde <b>Mis partidas</b>.',
      managed?'El servidor guarda tus mundos en tu cuenta.':'Regístrate durante los 14 días de la sesión de invitado para conservar tus partidas.'],
    ['Jugar con amigos',
      'Elige <b>Crear sala</b> y comparte el enlace. Cada persona necesita su propio navegador o dispositivo. Inicia la partida cuando veas sus nombres.',
      'Todos juegan a la vez. Sin límite, el turno avanza cuando todos terminan. Con límite, puedes jugar durante el período de cortesía. Después, las unidades sin órdenes esperan y conservas tu plaza.'],
    ['Teclado y mapa',
      'Arrastra para moverte por el mapa. Usa la rueda o dos dedos para acercar la vista. Pulsa M para activar el mapa y Q W, A D o Z X para mover el cursor. Intro confirma.',
      'F funda una ciudad. G traza una ruta. N selecciona la siguiente unidad. U muestra las unidades sin órdenes. R abre Investigación. I abre Imperio. E termina el turno.']
  ]:[
    ['First turn',
      'Start with 100 gold. Select your settler and choose <b>Found city</b>. The governor handles production. Use <b>Buy</b> to spend gold on the current order.',
      'Found your next city at least three hexes away. Check <b>Awaiting orders</b> before you end your turn.'],
    ['Movement and orders',
      'Select a unit and a highlighted hex. Use <b>Go to</b> to preview a route. The ≈ symbol marks an estimate. On touchscreens, tap again to confirm.',
      'Read the numbers as <b>attack / defense / moves left</b>. Designs and rival units show full moves per turn.',
      '<b>Wait</b> skips a turn. <b>Sentry</b> wakes when an enemy comes within two hexes. <b>Fortify</b> raises defense next turn. <b>Recover</b> rests until healed. <b>Wake</b> returns control to you.',
      'Select a numbered stack or open the city’s <b>Garrison</b>. Automated workers and explorers act at the end of each turn.'],
    ['How to launch a Trireme',
      'Learn Pottery and Sailing. Open <b>Ships</b> in a city directly beside coastal water and choose Trireme. A river alone won’t work. Deep ocean requires Ocean navigation.',
      'Once it’s ready, select the ship in the garrison and choose an adjacent water hex. Use <b>Go to</b> to return to a friendly port.'],
    ['Resources and cities',
      'Each citizen works a nearby resource. Start with fruit or deer. Learn Sailing to fish and Masonry to work stone and gold.',
      'Improvements supply cities within two hexes. A new improvement replaces the old one. Wildlife is decorative.'],
    ['Research and society',
      'Choose a goal to research its prerequisites in order. By default, research starts with Agriculture and works toward Mars.',
      'Use <b>Society</b> to change government or found a religion. Open <b>World</b> to negotiate with neighbors.'],
    ['Ages and infrastructure',
      'Your most advanced discovery sets your age. Connect two road sections in or near a city. Each section needs a resident.',
      'After Steam power, open <b>Infrastructure</b> for rail, power and airport requirements.',
      'Compare upgrades in a friendly city. A better model in the same role at least two ages ahead may earn a discount.'],
    ['Maps and rivals',
      'Earth uses historical homelands. New World generates continents. Choose up to 15 rivals. Easy rivals favor peace. Hard rivals expand and research early.',
      'In Living Frontiers, settle at the harbor or walk inland. Tell your explorer to <b>Seek neighbors</b>. Review the offer in <b>World</b>.'],
    ['How to win',
      'Build an orbital shipyard, fusion core and living habitat. Learn Planetary engineering and finish the Mars colony.',
      'You also win as the last independent civilization. Losing all cities and settlers ends your campaign.'],
    ['Names and saves',
      'Enter a player name before starting. You can change it from the menu without changing your account. Choose <b>Save</b> to name a game. Return through <b>My games</b>.',
      managed?'This server saves your worlds to your account.':'Register during your 14-day guest session to keep your games.'],
    ['Play with friends',
      'Choose <b>Host</b> and share the invite link. Each friend needs a separate browser or device. Start when their names appear.',
      'Everyone plays at once. With unlimited time, the turn advances when everyone finishes. With a timer, you can still play during extra time. Then idle units wait and you keep your seat.'],
    ['Keyboard and map',
      'Drag to pan. Pinch or scroll to zoom. Press M to focus the map, then Q W, A D or Z X to move the cursor. Enter confirms.',
      'F founds a city. G previews a route. N selects the next unit. U lists idle units. R opens research. I opens Empire. E ends the turn.']
  ]
}

export function fieldGuide(managed:boolean) {
  return '<div class="field-guide">'+topics(managed).map(([title,...lines],i)=>
    '<details'+(i===0?' open':'')+'><summary>'+title+(i===0?' · '+turnDate(1):'')+'</summary>'+
    lines.map(line=>'<p>'+line+'</p>').join('')+'</details>'
  ).join('')+'</div>'
}
