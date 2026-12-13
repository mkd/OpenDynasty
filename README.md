# OpenDynasty

An open-source, single-player strategy game for the browser. Choose between the port of Reedhaven and the pass at Highgate, then compete with House Veyr for control of the river valley. Open **Chronicle** to see how your decisions changed the map, turn by turn.

![Merchant Quay on the Alder River](public/concepts/quay.png)

## Play

With the standalone **OpenDynasty.html** file, open it in a modern browser. No installation or account is required. If browser storage is unavailable or you move the file, use **Game menu → Export save** before leaving. The optional [account server](docs/hosting.md) adds manual backups across devices.

| Mode | Goal |
| --- | --- |
| Crown of the Valley | Deliver 48 grain, build the Star Tower, or capture the other capital. If all three paths remain open after 30 turns, renown decides. |
| The Winter Charter | Choose **Quick game**. Compete to deliver 12 grain before frost closes the roads after turn 10. |

**Try the port first.** Found Reedhaven. Change its standing priority to Study for free, then open the trade route and send grain. End the turn. On turn two, send more grain and scout the crossing north of the harbor. Look under Discoveries for Navigation once you have six knowledge.

**Try the pass next.** Scout Stoneford and settle it immediately. With the crossing, every shipment carries one more grain. Consider a library for a scholarly victory or a market to support your guard. Your rival may propose a pact. You decide whether to accept, decline or let it expire.

- You have two orders per turn. Standing priorities continue indefinitely and can change for free. Undo revises your own current turn. Ending the turn is final.
- Each city can build one of each available building. Villages grow as they add districts. A change of owner preserves buildings and their builders.
- Select a question mark to scout. Territory expands along the dotted connections. Select **All sites** to reach places outside the current view.
- Shipments resolve once per turn per house. If both sides reach the goal, the larger delivery total wins. Tied totals use renown. Each grain earns one point, each city four, each building one and each discovery three.
- Capital capture takes effect immediately, then the tower takes precedence over trade at turn end. Select **?** for details.
- Drag to pan, use the wheel or plus and minus to zoom. Press E to end the turn. Escape opens the menu or leaves historical view.

## Build and run

Use Node.js 24.15 or newer, npm and Git. There are no runtime package dependencies.

```sh
npm ci
npm test
npm run build
npm start
```

Open [the local server](http://127.0.0.1:8080/). Use the exact host shown. The server requires a Git checkout or the matching source ZIP as described in [hosting](docs/hosting.md). For guest play during development use `npm run dev` instead. For offline files run `npm run standalone`. It generates the playable **OpenDynasty.html** and the separate art gallery **OpenDynasty-Preview.html**.

The optional browser suite uses Chromium and WebKit on loopback port 5182.

```sh
npx playwright install chromium webkit
npm run test:browser
```

## Current scope

Version 0.2 is a complete match on one illustrated map with two houses. Ten connected sites include a neutral council, two capitals and seven frontier sites. The seed varies weather, scouting finds and rival behavior. The geography is fixed. Travel is abstracted through routes, and guards act across a realm. There are no individually movable units, multiplayer, procedural continents or completed civilization art sets.

| Area | Source |
| --- | --- |
| Scenario, legal orders, yields and settlement graph | [rules](src/game/rules.ts), [orders](src/game/orders.ts), [economy](src/game/economy.ts) |
| State transitions, command replay and rival | [engine](src/game/engine.ts), [chronicle](src/game/chronicle.ts), [rival](src/game/rival.ts) |
| Browser controls, rendering and account UI | [play](src/game/play.ts), [map](src/game/map.ts), [panel](src/game/panel.ts), [account](src/game/account.ts) |
| Optional single-server accounts and saves | [server](server/), [operations](docs/hosting.md) |

The old gallery, hex inspection and 3D experiments are under **Game menu → Art studies** in the hosted build. They remain design comparisons. Play uses connections between locations on the Merchant Quay illustration.

See [decisions](docs/decisions.md), [credits](docs/art.md), [licensing](LICENSE.md) and [release preparation](LICENSES/README.md).
