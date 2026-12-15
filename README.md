# OpenDynasty

An open-source, turn-based civilization strategy game for the browser. Choose a civilization, found your first city on Earth or a generated world in **10,000 BC**, and race other empires to establish a permanent colony on Mars. One server runs the rules, computer players and saved worlds for solo and multiplayer games.

## 1.1.3 · The Living World

[Closer map views](docs/release-1.1.3.md) make units easier to see as you zoom in. The map opens at the same scale, with 40% more zoom available.

[Map scale and sound](docs/release-1.1.2.md) makes people smaller than settlements, condenses unit ratings and quiets the map. Hover over a hex to hear its surroundings. Move off the map to listen at the camera center.

[See what changed in 1.1.1](docs/release-1.1.1.md). Choose a player name, name a saved game, compare units and launch a Trireme.

Start a **new world** to see cities grow through eight ages, connect roads and rail, and race a rival to Mars. Existing campaigns keep their own rules. The [1.1 guide](docs/release-1.1.md) includes a last-turn preview and upgrade notes. [1.0 Final](docs/release-1.0.md) includes the 0.10 campaign changes.

- **Through the ages** opens a gallery of 24 landscapes. In a game, open **City panorama** to see a city's current output, production and garrison. Check [infrastructure](docs/ages.md) and review a completed campaign in the [Hall of Fame](docs/endgame.md).
- **Solo → Living Frontiers** pairs you with one rival. Choose **Suomi**, seed 17 and Normal difficulty. Found Turku at the harbor, delegate the worker and send the explorer to **Seek neighbors**. End three turns, open **World** and accept passage. On turn five, check for 106 gold. Try [settling inland](docs/frontier.md) next to negotiate the other side of the [River Fair contract](docs/river-fair.md).
- **Empire** or **I** opens a city list, unit finder, map search and private timeline. Select several cities to preview a [production plan](docs/city-management.md). In **Society**, name a founding tradition and compare two paths to orbital flight. In **World**, negotiate trade with several neighbors on Earth or New World.
- Under **Game menu**, try Spanish, [keyboard controls, text size, large targets and captions](docs/accessibility.md). All 14 [scores](docs/audio.md) adapt to campaign events with sampled instruments and a synthesized fallback. The [art review](docs/art.md) covers city details, zoom levels and rendering costs.
- The [opening trials](docs/opening-trials.md) and [economy trials](docs/economy-trials.md) show how the game performs under scripted play. The [contributor guide](CONTRIBUTING.md) explains how to reproduce a campaign and export example artwork and audio.

On a Mac with a prebuilt preview, double-click **Play-OpenDynasty.command**. It starts a private local server on [port 5193](http://127.0.0.1:5193/). Stop it with Control-C. Saves stay in `~/Library/Application Support/OpenDynasty/Preview-1.1`. Earlier previews keep their saves and browser sessions. Double-click **Visit-Mars.command** to try a temporary Suomi campaign on its final turn.

## Run a server

From a clean Git checkout, use Node.js 24.15 or newer, npm and Git.

```sh
npm ci
npm test
npm run build
npm start
```

Open [OpenDynasty](http://127.0.0.1:8080/) using that exact hostname. A prebuilt server distribution already includes the compiled client and corresponding source archive. In its OpenDynasty directory, just run `node server/index.mjs`. There are no runtime npm dependencies. Every client requires a connection to the server.

For a shared online game, see [hosting and saves](docs/hosting.md) and [Docker and HTTPS](docs/deployment.md). Rehearse [recovery and rollback](docs/recovery.md) before upgrading an existing server. Reload open browser tabs after an upgrade. A local server listens on loopback by default. People on other computers need the address of the shared server.

## The first turns

1. Choose one of 25 civilizations. Search by name, modern country or capital. Pick **Earth** for familiar geography or **New World** for new continents. The shuffle button changes the map and its seed. The globe centers on your starting tile. On either map, choose 1–15 computer opponents and their [difficulty](docs/rivals.md) for solo play, or choose **Host**, create a private room and use **Copy invite link**. Friends can open the link, choose a free civilization and press **Join world**. They can also paste the link or eight-character code under **Join**. Each person needs their own browser session. The host starts the world once the other players have joined.
2. Select your **Settler** and **Found city**. The city window opens with its growth date, production forecast and available orders. Reopen it from the settlement or its name. On the map, **Kyoto · 1 ↑ 5t** means population one with growth expected in five turns. A governor builds infrastructure as it becomes available. Choose **Settler** in city production to expand. Training consumes one population. Found the next city at least three hexes from any existing city.
3. Move the **Explorer** to reveal terrain and meet rivals. Set the **Worker** to automate improvements. Farms need Agriculture, mines need Masonry and roads need The wheel. Use the **Warrior** to protect a frontier. Select a highlighted hex to move. For a longer trip, press **G** or **Go to** and point at a destination. The arrow shows the path, numbered stops and travel time. **≈** marks an estimate beyond sight. Click to commit or press **Escape** to cancel. On touchscreens tap once to preview and again to confirm.
4. Choose **Research**, select any discovery in the tree to preview its prerequisites, time to completion and unlocks, then press **Set research goal**. The game schedules prerequisites and carries forward unspent science. Writing unlocks libraries, Oral traditions unlocks the founding of a religion, and Written law allows monarchy. **Society** manages reforms and faith. **World** shows diplomatic offers and the race to Mars.
5. Review **Awaiting orders** beside **End turn**. Choose a unit to give orders, or use **Wait** to skip this turn. You can end a turn with units still available. Orders take effect as the server accepts them. When all active humans finish or a timed round resolves, computer players and automated units act, cities harvest and the calendar advances by [a decreasing number of years](docs/geography.md#calendar). Hiding calendar years leaves the pace unchanged. The server saves every accepted order.
6. Build an orbital shipyard, a fusion core and a living habitat. After planetary engineering, complete the Mars colony to win. A simultaneous finish favors the larger science reserve, then the earlier seat. The last independent civilization also wins. When all humans fall, the leading surviving rival wins.

Drag the map, zoom with the wheel or pinch, and use the overview to jump between continents. Keyboard shortcuts include **U** for units awaiting orders, **N** for the next available unit, **F** to found a city, **E** to end a turn and **Escape** for the menu. Tap the music note to toggle audio. The game menu has separate music, ambience and effects controls and an optional grid. Select a unit and open **3D view** to rotate it, preview its movement and choose a formation. Select the most recent report to review the chronicle.

A guest session lasts 14 days. Register before it expires to recover your games on another device. **Return to worlds** preserves your seat. **Leave this world permanently** hands the seat to a bot and removes the world when the last human leaves.

Choose **Player name** before you begin or **Game menu → Change player name** later. **Game menu → Save** gives the game a private title in **My games**. In active solo games on self-hosted servers it also keeps a copy of the turn. **Load** opens a copy in an independent world. Shared games and the managed preview resume from the latest autosave.

## Campaign controls

- The road to Mars reaches 100% when you complete the required research and four projects. Optional civic discoveries stay available. The **World** tab and city production panel explain which projects you still need.
- Select a Worker to see what a farm, mine or road would replace and how each nearby city’s [income](docs/resources.md) would change.
- The map keeps visible terrain in memory when zoomed out. The Docker build checks for all twelve artwork sheets, and source downloads include both [license texts](LICENSES/README.md).

**Opponents.** Choose **Easy** for peaceful exploration, **Normal** for the original pace or **Hard** for rivals that invest early in expansion and science. The host chooses one level for the campaign. Older games use Normal. All levels play by the same economic rules.

**Orders.** New recruits sound a short horn call and appear first in the list. Click their notification to take command. Several completions in one harvest share a notification. Units return to the list when they finish traveling, recover or wake from sentry duty and have movement left. A numbered badge marks a stack. Click the hex to choose a unit, or select the city name and open **Garrison** to see all stationed units and their current orders.

**Audio.** Open **Game menu → Music and sound settings** to rotate or repeat three [original pieces](docs/audio.md). Listen for marching ranks, hoofbeats, engines or a ship’s wake as you travel. The environment follows the camera unless you pin a visible hex. Use the Nature, March and Recruit previews to check the mix. After reloading a game, click or press a key to resume sound.

## World and campaign

New campaigns give every player **100 gold**, including computer opponents. Existing treasuries carry over. The host chooses the map for a multiplayer room. On [New World](docs/newworld.md), every starting district has a river, fruit and stone. The game restores terrain and resources from the seed and seat count when players reconnect.

Civilizations include Castile (Spain), Wessex (England), Thirteen Colonies (United States), West Francia (France), Suomi (Finland), Svear (Sweden), Portucale (Portugal), Đại Việt (Vietnam) and Majapahit (Indonesia). These names come from different periods. On Earth, the starting locations approximate their historical regions.

Hover over a unit to check its current order and remaining moves. You can select a member of a stack or issue an order directly. Hover over your city to see growth and production, then choose **Open city** to make changes. On a touchscreen use the [inspector](docs/inspector.md).

Earth has **259,200 hexes** on a 720 × 360 grid. Movement, sight, road links, settlement spacing, borders and combat share the same six neighbors. Longitude wraps. Honshu has 97 connected land hexes. Existing Earth games migrate automatically. Reload open tabs after upgrading. Version 0.4 positions stay in place, though a few improvements at the corners of the old square radius may now lie beyond a city’s two-hex reach.

Open **Map style** to compare three presentations on the same position. **Cinematic** keeps the detailed unit illustrations as you zoom and move. **Sculpted** keeps units and cities in 3D. Sentries scan the horizon and fortified troops brace behind their shields. **Tactical** uses smaller figures and a stronger grid. Hiding the grid leaves the six directions unchanged in Cinematic and Sculpted.

Each citizen automatically works one of [nine resources](docs/resources.md) on the city hex or its neighbors. Check **First harvest** before settling and **Local resources** in any city you manage. Hover over a resource or select its hex to see its benefits in the side panel. Resource names stay off the map in every style. As Japan, try founding Kyoto and researching Sailing. Deer feed your first citizen and a second citizen can work the coastal fish.

Open **Map style → Nature** to see seven kinds of aquatic life, twelve land animals and nine regional trees. Choose **Quiet**, **Natural** (default) or **Abundant** to adjust how often you see wildlife on this device. Near Japan, look for dolphins northwest of the starting settler and a whale offshore to the southeast. These sightings leave food, production and saved positions unchanged.

Type a name before founding a city, or accept the suggested name and use **Rename** later. New neighborhoods appear as the population grows. Open a city to see the current order, stored production, rate per turn, turns left and expected completion turn or year. The estimate includes growth and citizen requirements. New orders, discoveries and policy changes can alter it.

**Buy** buys the remaining work for three gold per point. The city shows how much you have, any shortfall and the earliest delivery date. A funded order completes at the next harvest, or when there are enough citizens to train the unit. Changing orders before delivery refunds the gold and carries earned production over. Space projects use earned production only. Research shows the empire’s progress toward the next discovery.

The alternate-history campaign has 28 technologies across six eras, five governments, four founding beliefs and [90 unit types](docs/units.md). A rating like **3/3/0** means 3 attack, 3 defense and no moves left. Designs and opponents show their full movement allowance. The **Units** tab in a city lets you search by unit or discovery and filter by role or availability. Coastal cities can launch ships after Sailing when adjacent water is navigable. Land units embark automatically. City architecture follows the original founder across five provisional styles.

Small badges on the map and in the unit list show current orders. **Sentry** wakes when an enemy comes within two hexes. Eligible units with full movement can **Fortify** for extra defense from the next turn. **Wait** skips one turn. **Recover** rests a wounded unit until it heals. **Wake** returns a unit to manual control. Battles, defenses and captures have separate cues.

Private rooms support up to 16 participants including bots. Host reserves at least one place for a friend and allows up to 14 bots. Turns are unlimited by default. When at least two people play, the host can choose five-minute, one-hour or 24-hour turns. See [Time per turn](docs/hosting.md#time-per-turn) for pauses and grace periods. The previous valley experiment survives only in legacy save support and separate art studies. Its saves cannot become Earth campaigns.

| Responsibility | Source |
| --- | --- |
| Rules, research, cities, commands and bots | [content](src/earth/content.ts), [rules](src/earth/rules.ts), [orders](src/earth/orders.ts), [rival](src/earth/rival.ts) |
| State, visibility and turn resolution | [state](src/earth/state.ts), [engine](src/earth/engine.ts) |
| Server, persistence and private rooms | [HTTP](server/app.mjs), [SQLite](server/store.mjs), [rooms](server/rooms.mjs), [named saves](server/checkpoints.mjs) |
| Client and interactive map | [client](src/earth/client.ts), [council](src/earth/council.ts), [cities](src/earth/city.ts), [research](src/earth/research.ts), [Earth](src/earth/map.ts), [geography](docs/geography.md) |
| Audio and art | [score](docs/audio.md), [credits](docs/art.md) |

The browser suite uses Chromium and WebKit and launches a private server on port 5182. Run it from a checkout on macOS or Linux.

```sh
npx playwright install chromium webkit
npm run test:browser
```

Read the [decision record](docs/decisions.md), [licensing](LICENSE.md) and [release checklist](LICENSES/README.md).
