# OpenDynasty 1.1 · The Living World

A settlement now changes from a handful of houses into a city with freight, power and air links. Follow one city through eight ages, then watch the expedition it sends to Mars. The game still ends when one civilization establishes a permanent colony or remains the last independent civilization on Earth.

## Try the last turn first

On a Mac with the 1.1 preview, double-click **Visit-Mars.command**. From a Git checkout, build with Node 24.15 or newer and run `bash deploy/subpath/Visit-Mars.command`. The shortcut opens a temporary server on a free loopback port. Keep Terminal open while playing.

1. Select **Ulvila → City panorama**. At the start of turn 260 its population is 20 and the colony has 297 of 350 production. The city adds 54 at harvest. Close the panorama and the city.
2. Open **World**. Suomi and Svear have each completed three projects and reached 94%. Inspect the orbital assembly.
3. Choose **End turn**. Suomi establishes a colony in 2179 AD. Pause or skip the flight, open **Campaign statistics** or explore **Territory replay**. Select **Inspect Earth** to revisit the map.
4. Stop the shortcut with Control-C and run it again for a fresh attempt. Anything saved on this temporary server disappears when it closes. Use **Play-OpenDynasty.command** for normal campaigns.

The [starting position](../deploy/subpath/ulvila.json) comes from an automated Earth game at revision `81a0cdc`. Suomi played against one Easy rival. At each turn, the pilot used the normal bot, commerce and charter decisions for seat zero, then submitted End turn. The sample preserves the position before the winning harvest. Later worker improvements can change the outcome of a fresh simulation. The preview loads the snapshot into a new guest's world and uses the running game's server to decide the result. The sample contains no player account or session data.

## Start a campaign

| Where to go | What to try |
| --- | --- |
| Launch screen | Choose **Art gallery**, switch between inland, coast and highlands and select any of the eight ages. The game menu also offers **Through the ages**. |
| Solo → Living Frontiers | Start with Suomi and one Normal rival. Try the [harbor opening](frontier.md), then start again inland. |
| City | Select **City panorama**. Inspect yields, the garrison and the current construction order. Use the shortcuts to return to the management controls. |
| Research | Trace a route to a discovery and inspect its requirements, cost and benefits before setting the goal. The [eight ages](ages.md) follow discoveries. The calendar follows turns. |
| Map and economy | Connect roads to city districts. Look for rail freight near factories, power grids near markets and airports near institutes. The city explains which requirements remain. |
| Empire | Filter by urgent city decisions or units awaiting orders. Review the timeline by subject. Upgrade eligible older units in friendly cities at a discount. |
| Game menu → Language and accessibility | Try Spanish, reading sizes, enlarged targets, captions, day and night, or reduced motion. Automatic graphics limit the canvas to 4.5 megapixels. Ultra supports up to 8.29 megapixels. |
| Game menu → Music and sound settings | Choose **Play all** or one of 14 pieces. In **Sound library**, audition the 44 new synthesized effects and 106 short musical cues. Balance ambience and action effects separately. |
| End of a campaign | Revisit a result through **Hall of Fame**. Each record belongs to a world available to the current account or guest on this server. |

## Upgrading and testing

- [1.0 Final](release-1.0.md) includes the 0.10 campaign changes. New 1.1 games use the third ruleset. Older worlds preserve their rules, starting sites and research requirements. Calendar labels change for every generation. Refresh open tabs after a server update.
- The regular 1.1 Mac preview listens on port 5193. Its saves live in `~/Library/Application Support/OpenDynasty/Preview-1.1`. The 1.0 preview keeps port 5192 and its own save directory.
- For a server upgrade, follow the [backup and recovery guide](recovery.md). The automated rollback exercise restores the pre-upgrade database. Keep that backup. An older build cannot play a newer ruleset.
- Run `npm test`, `npm run build` and `npm run test:browser` with the project browsers installed. Run `node tests/campaign-matrix.mjs --check` to compare 104 legacy games and `node tests/living-trials.mjs` to compare [36 paired simulations](ages.md#compatibility-and-replay-checks). The latter includes 288 serialized replay checks.

## Scope of this release

[Paintings](art.md#the-living-world-city-gallery-and-arrival) reflect age and local terrain. The map shows actual construction. The layout supports 1920 × 1080. The inland and Mars illustrations are 1672 × 941, and the wide landscapes are 2172 × 724. The [music](audio.md) uses existing sampled instruments and synthesis. One rotation takes 69 minutes 29 seconds to 74 minutes 30 seconds at a fixed era.

[Territory replay](endgame.md) uses recorded milestones and terrain known to the player. Long games can have gaps. Earlier reports stored as plain text keep their original language. Mars is a victory and review sequence. Play continues on Earth only until victory. For graphics performance, compare Automatic and Ultra on your own hardware. Browser emulation and software renderer timings cannot predict the frame rate of a physical phone.
