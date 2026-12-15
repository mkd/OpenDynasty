# OpenDynasty decisions

## 2026-12-13 · OD-001

- Canonical repository: [mkd/OpenDynasty](https://github.com/mkd/OpenDynasty). Keep the original local kickoff private. Commit each meaningful change and push verified work to the canonical remote. Never force-push over work that has appeared upstream.
- The player owns city locations, treaties and lasting political commitments. Standing priorities and explainable automation handle routine administration.
- Start with a human, one rival and the Winter Charter. Two starting sites contrast food abundance with control of a crossing. Test the ten-turn scenario as a design experiment before committing to match length, combat, research structure or eras.
- The selected art direction is **Living Antiquity**, the realistic harbor in golden light. This supersedes the earlier Painted Atlas selection. Use textured stone, natural planting, small legible silhouettes and warm directional light.
- For each visual family, show **three distinct alternatives** and wait for a choice before producing finished assets. This includes cities, houses, terrain, water, animals, trees, other plants and battalions. Compare using the same camera. A selection of overall style does not finalize any asset family.
- TypeScript and Vite are the initial toolchain. The first fixed-angle study uses a WebGL 2 textured plane and a Canvas 2D fallback. The renderer is isolated in `src/surface.ts`. PixiJS was unavailable during the offline build. Reassess it when separate sprites and layered scenery arrive. The 3D study has its own WebGL geometry and no runtime library dependency.
- Keep the simulation independent of graphics and storage. Later work should provide seeded rules, deterministic commands, per-player visibility, testable AI, and versioned snapshots that retain random state and pending decisions. Local guest campaigns come first. Online games will need authoritative validation and idempotent commits.
- Self-hosting must include all game systems and creative sources. Original code is AGPL-3.0-only. Original creative material is CC BY-SA 4.0 to the extent rights apply. No paid advantages or mandatory managed services.

## 2026-12-13 · Merchant Quay

- Merchant Quay is the approved waterfront layout for Reedhaven in Living Antiquity. Keep the two piers, waterside market and road into the valley recognizable at regional zoom. Hill Keep and Garden Port remain comparison studies. Viewing either does not override the approved layout on reload.
- Treat a port's use and layout separately from its architecture. The original limestone version is one expression of Merchant Quay. Regional architecture is a design proposal under review. The three studies are visual references, not a confirmed civilization roster.
- Proposed growth rule: use the builders' architectural tradition, local materials and period for new construction. Existing districts keep their history after a change of government. Ensure that ownership remains clear through heraldry and map labels. Neither the structure of a roof nor the art selection changes the city's yields.

## 2026-12-13 · OD-002 playable valley

- Start directly at the founding decision. Keep the approved Merchant Quay plate as a fixed backdrop. The active game uses a ten-location graph so a player can read connections without interpreting painted hexes as physical terrain. The older 16 × 12 atlas is at /atlas.html.
- The short trade game and 30-turn campaign are experiments. The longer campaign is the default. One rival uses the same costs, order budget and sight restrictions. Renown breaks tied deliveries. Capital capture ends play immediately. In the campaign, scholarly victory takes priority over a charter at turn end.
- Map marks, new settlement roofs, guard rules, and the two fictional houses are provisional. Keep the three-option review before producing final art in each family. Track the original builder per district so future cultural art survives a change of government.
- Campaign format 1 records the seed, mode and validated command sequence. No live random draws, clocks or pending server jobs are required. Replaying reconstructs the whole state, including outstanding treaty offers. Preserve a v1 replay path or migrate saves before changing the rules. Render the Chronicle using the knowledge of each historical turn.
- Local saves warn about stale tabs. Optional accounts use SQLite and an explicit backup and restore step with revision checks. Solo clients can replay any legal sequence. Server validation alone does not provide authoritative multiplayer or anti-cheat.
- Next playtest question is whether players want a second campaign after learning Navigation and the crossing. Record the opening, settlement count, result turn, victory path and where the player first struggled to find an action. Compare the guard rush with the other paths before expanding the map.

## 2026-12-13 · OD-003 Earth

This decision supersedes the valley scenarios, their turn limits, the standalone HTML distribution and the optional-server model. The first decision is which civilization to lead on a common Earth. Solo and private multiplayer use the same persistent server, rules, calendar, victory conditions and computer players. A steward can automate routine work. Settlement, research priorities, diplomacy and political choices belong to the player.

The first Earth release used a 180 × 90 grid. The 10,000 BC date is an alternate-history premise. Civilizations have regional starting points, editable city lists, architectural families and one economic advantage. The future victory requires cold fusion, closed ecosystems and orbital flight, followed by construction of a permanent settlement on Mars. A second victory rewards the last independent civilization.

One Node process and one SQLite database own the world. The browser sends orders with a revision and receives a view restricted to the player's seat. Orders resolve in server acceptance order. The harvest waits for every active human. Closing the browser preserves the seat. Only deliberate departure releases it to a bot. Turn deadlines are a future group preference.

Keep the selected Living Antiquity direction and Merchant Quay reference. Terrain, cities, plants, water and units in the game are editable provisional graphics. Retain the three-option review before producing final art in each family. Track settlers' original architecture independently of current political ownership.

Next balance checks should compare human expansion and technology paths against the bots, especially island starts, and measure how often players change their goals before finishing. Calendar dates follow elapsed turns and never restrict discoveries.

## 2026-12-13 · OD-006

- Adopt a 720 × 360 Earth and a fixed 100-year calendar. [The migration notes](geography.md) explain how tile positions and dates change. Preserve the turn and all pending human orders when loading an existing game.
- Display unit and city meshes in the same map projection as the terrain. Review Vanguard, Company and Column on real tiles before commissioning finer models. These choices affect presentation only. The three-option review also applies to future city, terrain and vegetation art.
- Keep the simulation authoritative on the server. Solo players can branch from named snapshots. A shared world always has a single current turn. Opening an invitation selects the room and leaves joining to the player.

## 2026-12-13 · OD-007

- Use pointy-top hexagons throughout the simulation. Keep the existing Earth samples and tile IDs. Expand exploration on migration and require a refreshed client before accepting commands under the new geometry.
- Tie [resources](resources.md) to terrain and technology. Each city has six neighboring hexes plus its center. One citizen works one unlocked resource. Keep the existing two-hex range for improvements. Food, production, defense and gold are the assignment priorities, in that order.
- Use Cinematic as the initial view and keep Sculpted and Tactical selectable on the same save. The fixed camera supports high-detail still artwork while animated units use articulated geometry. These remain review options. Keep the three-option review for finished assets.

## 2026-12-13 · OD-008

- Keep names for resources and wildlife in the side panel across all three map styles. Preserve the city and unit labels needed for orders.
- Place regional wildlife deterministically on visible, unoccupied hexes. Give resources priority. Check the rendered shoreline before drawing marine mammals. Keep wildlife density local to the browser so players can adjust the view independently in the same game.
- Reuse the map artwork and animations in **Map style → Nature**. Keep the existing Fish yield and save format for all four varieties of fish.

## 2026-12-13 · OD-009

- Keep a single [roster](../src/earth/roster.ts) for production, discovery unlocks, commands, automated play and previews. Document the [comparison with ten rulesets](units.md) separately from the original unit behavior. Keep automatic embarkation. Use naval escorts to support nearby passengers.
- Use the same [forecast](../src/earth/forecast.ts) in city and map displays. Simulate future harvests with current policies and discoveries. Mark citizen requirements and show delivery separately from paying for the work. On changing orders, return paid gold and retain earned work.
- Persist orders and combat counters with the world. Expose private orders only to their owner. Require a refreshed browser for the new roster. Use optional fields so older saves load directly.
- Keep regional species and scenery deterministic. Keep the same resource yields. Derive ambient sound from the selected hex, population and era. Respect separate volume settings and reduced motion.

## 2026-12-14 · OD-010

- Keep Earth as the default. Store the [New World](newworld.md) seed in the room and campaign so joins and reloads reproduce the same terrain without storing a second map in each save. Scope geography to a synchronous engine call and restore it on exit. Never hold the selection across asynchronous work.
- Use the existing five economic bonuses for the nine additional civilizations. Each bonus now has five choices. Set the treasury at game creation only. Earlier saves keep their balances.
- Use the same [route search](../src/earth/route.ts) for the pointer preview and each turn of automatic travel. Ignore unseen roads and occupants in the estimate. Mark travel beyond sight as approximate. Automatic travel stops or detours to avoid initiating combat.
- Replace permanent unit names with owner-visible order badges and contextual [hover cards](../src/earth/hover.ts). Keep selection and quick orders usable without hover. Preserve the still illustrations at strategic zoom and animate close-up models according to their current orders.

## 2026-12-14 · OD-011

- Limit a campaign to 16 civilizations. Reserve one guest seat when setting up a private room. Preserve the previous [New World](newworld.md) terrain and opening districts in existing games. Larger rooms can pair the next eight seats for overland contact.
- Store one [difficulty](rivals.md) with the room and game, including independent saves. Use Normal for previous games. Let the levels differ in investment, settlement and diplomacy choices while retaining the same resource yields and sight rules.
- Derive [units awaiting orders](../src/earth/unitlist.ts) from the current player’s view. Store the recruitment turn on newly trained units until their first order or the following turn. This also handles simultaneous completions and reloads. Keep ending a turn with idle units possible.
- Share the roster rows between the order list, stacks and garrison. Open a stack when selecting a crowded hex. Keep the city label as a direct path to the city.
- Generate [three scores and a changing outdoor mix](audio.md) locally. Keep music, ambience and effects on separate volume controls. Combine movement and recruitment cues per update to avoid a burst of simultaneous sounds.

## 2026-12-15 · OD-012 · 0.8.1

- Keep the existing save format and victory rules. Derive displayed Mars progress from the shared prerequisites of the four projects. Retain the previous scoring formula to decide which rival inherits Earth when all humans fall.
- Use the production rules to explain project requirements and the harvest calculation to preview [worker orders](resources.md). Distinguish the end of a chosen research path from completing all discoveries.
- Keep visible terrain patches resident during redraws. Allow up to 64 patches on larger displays, then return to the usual 48 when the view shrinks.
- Validate the art in the committed Docker archive before building and include the publisher’s full license texts in the [source downloads](deployment.md#source-and-release-checks).

## 2026-12-15 · OD-013 · Living Frontiers preview

- Keep the 0.8.1 deployment and the preview separate. The upload meter measures bytes written by the receiving process. The remote digest and the final post-install checks are separate milestones.
- Use one opt-in solo opening to study settlement choices, first contact, border pressure and trade. Keep the two existing map families on their original recipes. Bump the wire version to force stale clients to reload.
- Compare classic runs with `node tests/campaign-matrix.mjs --check`. The expanded CSV preserves the 104 baseline rows and adds observations about the active rules and behavior. Report the three play policies separately.
- Keep the music playable without recordings. Load the stereo collections as needed and display only successfully decoded collections. Add sampled instruments to one theme before expanding the set.
- Check browser layouts and transitions with `npm run test:browser -- tests/frontier.spec.ts`. Attach screenshots, timing and available heap data to each run. Human onboarding tests, listening comparisons and cross-device performance remain release checks.

## 2026-12-15 · OD-014 · Campaign systems (0.10)

- Preserve the original campaign rules for saved worlds. New games use the second ruleset for [city priorities and queues](city-management.md), district assignments, trade, civic choices and alternative research requirements. Only the two parties see a trade agreement. Store geography with each private milestone as the player knew it at the time.
- Keep the one-rival fair as an introduction to negotiation. Match coastal expansion space, yields and distance before assigning frontier starts. Choose the rival’s founding belief independently of seat. See the [opening trials](opening-trials.md).
- Keep the founding city style under new ownership. Add vector districts and vary the detail by zoom level. Share [five sampled banks](audio.md) across the music and effects, with a synthesized fallback.

## 2026-12-15 · OD-015 · Release candidate (1.0)

- Combine 0.10 and the multiplayer, accessibility and release work in [one candidate](release-1.0.md). Keep unlimited turns by default. Resolve expired clocks on requests, deduplicate orders with receipts and send a fresh snapshot after a missing baseline.
- Treat the release archive as a separate test target. Verify runtime inputs, source and media, start a temporary server and rehearse a checkpoint restore. Keep the [0.9 upgrade and rollback drill](recovery.md) isolated from real players.
- Preserve the earlier Mac preview by separating browser cookies, storage and ports. Running the local preview never starts a production deployment.

## 2026-12-15 · OD-016 · 1.0 Final

Date a completed colony on its winning harvest. Wait for the session and saved worlds to load before enabling world setup. Retain the RC 1 save directory and release separate preview and production packages.

## 2026-12-15 · OD-017 · The Living World (1.1)

- Use [eight discovery ages](ages.md) for art and the campaign timeline. Keep six numerical eras for the original balance calculations. Preserve the rules of existing games and narrow the calendar interval as the campaign progresses.
- Load each panorama as needed. Derive city statistics from a private view. Use recorded terrain for [replay](endgame.md). Keep the Hall of Fame scoped to accessible worlds.
- Give the regular preview an independent cookie, directory and port. The optional [last-turn exhibit](release-1.1.md#try-the-last-turn-first) runs a separate, disposable guest world locally. Its launcher is absent from the production server runtime.
- Keep media sources and performance notes in [art](art.md) and [audio](audio.md). Check both the Automatic graphics budget and Ultra sampling at 1920 × 1080.

## 2026-12-15 · OD-018 · Player controls (1.1.1)

- Keep public player names and private game titles on separate seat fields, independent of authentication, invitations and simulation orders. Existing rooms and saves accept missing names.
- Put **Save** in the game menu. Keep the live game under **My games** and separate solo turn copies under **Load**. Do not fork shared games.
- Describe the optional multiplayer deadline as **Time per turn** and let hosts pause it. Preserve the existing grace periods.
- Use the battle rules for **Attack / Defense / Moves**, show remaining moves separately and expose only base values for rivals. Keep ship requirements, prices and production timing unchanged. Explain blocked ships in the city and offer legal sailing directions in port.
- See the [player guide](release-1.1.1.md) for examples and upgrade notes.

## 2026-12-15 · OD-019 · Map scale and sound (1.1.2)

- Display remaining movement for owned field units. Keep full movement for design comparisons and rival base ratings. Preserve accessible labels and tooltips.
- Scale the rendered art and badges separately. Keep the whole hex selectable. See [map scale](../src/earth/map-scale.ts) and its [tests](../tests/map-scale.test.mts).
- Listen at the pointer or camera unless the player pins a location. Use one background and space out incidental sounds. See [listening to the map](audio.md#listening-to-the-map).
- Leave turn resolution, unit balance and saved worlds unchanged.

## 2026-12-15 · OD-020 · Closer map views (1.1.3)

- Increase the maximum hex width from 245 to 343 CSS pixels. Keep the opening view, strategic overview and cursor anchor.
- Increase field figures progressively between 45 and 245 pixels. Give wider units the same extra space as people. Above 245, scale units in proportion to the hex.
- Keep garrisons beside the city and reserve room for the outside vessel of a three-ship formation. Keep badges, selection and movement independent of the scale of the illustration.
- See [map scale](../src/earth/map-scale.ts), [size tests](../tests/map-scale.test.mts) and [camera tests](../tests/camera.test.mts).
