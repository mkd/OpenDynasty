# OpenDynasty

An open-source, turn-based civilization strategy game for the browser. Choose a civilization, found your first city on Earth in **10,000 BC**, and race other empires to establish a permanent colony on Mars. One server runs the rules, computer players and saved worlds for solo and multiplayer games.

## Run a server

From a clean Git checkout, use Node.js 24.15 or newer, npm and Git.

```sh
npm ci
npm test
npm run build
npm start
```

Open [OpenDynasty](http://127.0.0.1:8080/) using that exact hostname. A prebuilt server distribution already includes the compiled client and corresponding source archive. In its OpenDynasty directory, just run `node server/index.mjs`. There are no runtime npm dependencies. Every client requires a connection to the server.

For a shared online game, see [hosting and saves](docs/hosting.md) and [Docker and HTTPS](docs/deployment.md). A local server listens on loopback by default. People on other computers need the address of the shared server.

## The first turns

1. Choose one of 16 civilizations. The globe centers on its starting tile. Choose one to seven computer opponents for solo play, or host a private room and share its code. Each person needs their own browser session. The host starts the world once the other players have joined.
2. Select your **Settler** and **Found city**. The first harvest starts population growth and research. A governor builds infrastructure as it becomes available. Choose **Settler** in city production to expand. Training consumes one population. Found the next city at least three tiles from any existing city.
3. Move the **Explorer** to reveal terrain and meet rivals. Set the **Worker** to automate improvements. Farms need Agriculture, mines need Masonry and roads need The wheel. Use the **Warrior** to protect a frontier. Select a highlighted tile to move or **Go to** for a longer route.
4. Choose **Research** and set a goal. The game schedules prerequisites and carries forward unspent science. Writing unlocks libraries, Oral traditions unlocks the founding of a religion, and Written law allows monarchy. **Society** manages reforms and faith. **World** shows diplomatic offers and the race to Mars.
5. Choose **End turn**. Orders take effect as the server accepts them. After all active humans finish, computer players and automated units act, cities harvest and the calendar advances. There is no turn limit. The server saves every accepted order.
6. Build an orbital shipyard, a fusion core and a living habitat. After planetary engineering, complete the Mars colony to win. A simultaneous finish favors the larger science reserve, then the earlier seat. The last independent civilization also wins. When all humans fall, the leading surviving rival wins.

Drag the map, zoom with the wheel or pinch, and use the overview to jump between continents. Keyboard shortcuts include **N** for the next unit, **F** to found a city, **E** to end a turn and **Escape** for the menu. Tap the music note for audio. Select the most recent report to review the chronicle.

A guest session lasts 14 days. Register before it expires to recover your games on another device. **Return to worlds** preserves your seat. **Leave this world permanently** hands the seat to a bot and removes the world when the last human leaves.

## Version 0.3

Earth has 180 × 90 tiles with horizontal wrapping. The alternate-history setting uses simplified modern coastlines throughout. The campaign has 28 technologies across six eras, five governments, four founding beliefs and four unit roles. City architecture uses five provisional families and follows the original founder. The map, music and movement are original works in progress.

Private rooms support two to eight participants including bots. A disconnected human can hold up the next turn. Public matchmaking, turn timers and multi-server hosting are outside this build. The previous valley experiment survives only in legacy save support and separate art studies. Its saves cannot become Earth campaigns.

| Responsibility | Source |
| --- | --- |
| Rules, research, cities, commands and bots | [content](src/earth/content.ts), [rules](src/earth/rules.ts), [orders](src/earth/orders.ts), [rival](src/earth/rival.ts) |
| State, visibility and turn resolution | [state](src/earth/state.ts), [engine](src/earth/engine.ts) |
| Server, persistence and private rooms | [HTTP](server/app.mjs), [SQLite](server/store.mjs), [rooms](server/rooms.mjs) |
| Client and interactive map | [client](src/earth/client.ts), [council](src/earth/council.ts), [Earth](src/earth/map.ts), [geography](docs/geography.md) |
| Audio and art | [score](docs/audio.md), [credits](docs/art.md) |

The browser suite uses Chromium and WebKit and launches a private server on port 5182. Run it from a checkout on macOS or Linux.

```sh
npx playwright install chromium webkit
npm run test:browser
```

Read the [decision record](docs/decisions.md), [licensing](LICENSE.md) and [release checklist](LICENSES/README.md).
