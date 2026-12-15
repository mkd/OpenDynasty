# Unit roster guide

[OpenDynasty’s roster](../src/earth/roster.ts) has **90 entries**. Each of the **52 Classic names** below points to a different OpenDynasty entry. Across ten Freeciv rulesets, 411 entries reduce to 100 distinct English labels. Several labels share an OpenDynasty entry.

Use the second column of each mapping to find a unit in the game. Developers can use the stable ID in the third column. These comparisons cover names and broad themes only. OpenDynasty defines its own artwork, progression, balance and behavior.

## Reading unit ratings

**Attack / Defense / Moves** shows what a unit can do each turn. The last number is its full movement allowance. The separate movement counter shows how much you have left. Moving between two road hexes costs half a point.

| Unit | Rating | How to read it |
| --- | --- | --- |
| Explorer | **0/3/3** | Can defend with 3 and move 3 points per turn. Cannot attack. |
| Warrior | **8/8/2** | Starts with 8 attack, 8 defense and 2 movement points. |
| Fortified Warrior | **8/11/2** | Fortifying adds 3 defense once the order takes effect. |

Production and upgrade cards include your empire’s technology, era and government bonuses. Select a unit on the map to see how its position, fortifications, nearby support and city change its defense. Siege units show their extra attack against a garrison separately.

A **Base** label marks the original design. Research cards and visible foreign units use these values. The battle preview gives a range when the other side’s bonuses are unknown.

## Source snapshots

Each link opens the exact unit file used for the development comparison. The final two columns count labels shared with Classic and labels absent from Classic.

| Pinned ruleset | Entries | In Classic | Outside Classic |
| --- | --- | --- | --- |
| [Classic](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/classic/units.ruleset) | 52 | 52 | 0 |
| [Goldkeep](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/goldkeep/units.ruleset) | 52 | 52 | 0 |
| [Civ2Civ3](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/civ2civ3/units.ruleset) | 57 | 52 | 5 |
| [Multiplayer](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/multiplayer/units.ruleset) | 55 | 52 | 3 |
| [Sandbox](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/sandbox/units.ruleset) | 60 | 52 | 8 |
| [Civ1](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/civ1/units.ruleset) | 29 | 27 | 2 |
| [Civ2](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/civ2/units.ruleset) | 52 | 49 | 3 |
| [Granularity](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/granularity/units.ruleset) | 19 | 11 | 8 |
| [Alien](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/alien/units.ruleset) | 33 | 5 | 28 |
| [Stub](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/data/stub/units.ruleset) | 2 | 0 | 2 |

The Git blob ID computed from each of the ten files matched its path in the [development tree at `b797cdf1a3ae`](https://github.com/freeciv/freeciv/tree/b797cdf1a3aec8745d589be0863e443c0dda8f96/data). For each `[unit_*]` section we read the display name and removed any translation context.

The separate [R3_2_7 Classic file at `1539a3e4d42e`](https://github.com/freeciv/freeciv/blob/1539a3e4d42e0b59bb83f79124fce105b499c679/data/classic/units.ruleset) has a different blob ID. Its 52 labels match development Classic in the same order. Only Classic was compared across the two revisions.

## Classic

**Classic, Goldkeep, Civ2Civ3, Multiplayer and Sandbox** contain every name in this table. The last column lists any additional rulesets with the same label. A dash means only those five rulesets use it.

Some names change case or switch between singular and plural. Others have an OpenDynasty name, such as Frontier chieftain for Barbarian Leader.

| Classic label | OpenDynasty | Roster ID | Also in |
| --- | --- | --- | --- |
| AEGIS Cruiser | Aegis cruiser | `aegis` | Civ2 |
| Alpine Troops | Alpine troops | `alpine` | Civ2 |
| Archers | Archers | `archer` | Civ2, Granularity |
| Armor | Tank | `tank` | Civ1, Civ2 |
| Artillery | Artillery | `artillery` | Civ1, Civ2 |
| AWACS | Airborne radar · AWACS | `awacs` | — |
| Barbarian Leader | Frontier chieftain | `chieftain` | Civ1, Civ2 |
| Battleship | Battleship | `battleship` | Civ1, Civ2 |
| Bomber | Bomber | `bomber` | Civ1, Civ2, Granularity |
| Cannon | Cannon | `cannon` | Civ1, Civ2 |
| Caravan | Caravan | `caravan` | Civ1, Civ2, Alien |
| Caravel | Caravel | `caravel` | Civ2 |
| Carrier | Aircraft carrier | `carrier` | Civ1, Civ2 |
| Catapult | Catapult | `catapult` | Civ1, Civ2, Granularity |
| Cavalry | Cavalry | `cavalry` | Civ1, Civ2 |
| Chariot | Chariot | `chariot` | Civ1, Civ2 |
| Cruise Missile | Cruise missile | `missile` | Civ2 |
| Cruiser | Cruiser | `cruiser` | Civ1, Civ2 |
| Destroyer | Destroyer | `destroyer` | Civ2, Alien |
| Diplomat | Diplomat | `diplomat` | Civ1, Civ2 |
| Dragoons | Dragoons | `dragoon` | Civ2 |
| Engineers | Engineers | `engineer` | Civ2 |
| Explorer | Explorer | `explorer` | Civ2, Granularity, Alien |
| Fighter | Fighter | `fighter` | Civ1, Civ2 |
| Freight | Freight | `freight` | Civ2, Alien |
| Frigate | Frigate | `frigate` | Civ1, Civ2 |
| Galleon | Galleon | `galleon` | Civ2 |
| Helicopter | Helicopter | `helicopter` | Civ2 |
| Horsemen | Horsemen | `horseman` | Civ2, Granularity |
| Howitzer | Howitzer | `howitzer` | Civ2 |
| Ironclad | Ironclad | `ironclad` | Civ1, Civ2 |
| Knights | Knights | `knight` | Civ1, Civ2 |
| Leader | Leader | `leader` | — |
| Legion | Legion | `legion` | Civ1, Civ2, Granularity |
| Marines | Marines | `marine` | Civ2 |
| Mech. Inf. | Mechanized infantry | `mech` | Civ1, Civ2 |
| Musketeers | Musketeers | `musketeer` | Civ1, Civ2 |
| Nuclear | Atomic bomb | `atomic` | Civ1, Civ2 |
| Paratroopers | Paratroopers | `paratrooper` | Civ2 |
| Partisan | Partisans | `partisan` | Civ2 |
| Phalanx | Phalanx | `phalanx` | Civ1, Civ2, Granularity |
| Pikemen | Pikemen | `pikeman` | Civ2 |
| Riflemen | Riflemen | `rifleman` | Civ1, Civ2 |
| Settlers | Settler | `settler` | Civ1, Civ2, Granularity, Alien |
| Spy | Spy | `spy` | Civ2 |
| Stealth Bomber | Stealth bomber | `stealthbomber` | Civ2 |
| Stealth Fighter | Stealth fighter | `stealthfighter` | Civ2 |
| Submarine | Submarine | `submarine` | Civ1, Civ2 |
| Transport | Transport | `transport` | Civ1, Civ2 |
| Trireme | Trireme | `trireme` | Civ1, Civ2, Granularity |
| Warriors | Warrior | `warrior` | Civ2, Granularity |
| Workers | Worker | `worker` | Granularity |

## Other historical rulesets

These 18 additional labels cover the remaining entries in Civ1, Civ2, Civ2Civ3, Granularity, Multiplayer and Sandbox. Goldkeep adds no names beyond Classic.

| Additional label | OpenDynasty | Roster ID | Rulesets |
| --- | --- | --- | --- |
| Biplane | Biplane | `biplane` | Granularity |
| Boats | Fishing boat | `boat` | Granularity |
| Bounty Hunter | Bounty hunter | `tracker` | Granularity |
| Crusaders | Crusaders | `crusader` | Civ2, Civ2Civ3, Multiplayer, Sandbox |
| Elephants | War elephants | `elephant` | Civ2, Civ2Civ3, Multiplayer, Sandbox |
| Emissary | Emissary | `emissary` | Granularity |
| Fanatics | Fanatics | `fanatic` | Civ2, Civ2Civ3, Multiplayer, Sandbox |
| Hunters | Hunter | `hunter` | Granularity |
| ICBM | ICBM | `icbm` | Sandbox |
| Longboat | Longboat | `longboat` | Granularity |
| Mechanic | Mechanic | `mechanic` | Sandbox |
| Mercenaries | Mercenaries | `mercenary` | Granularity |
| Migrants | Migrants | `migrant` | Civ2Civ3, Sandbox |
| Militia | Militia | `militia` | Civ1 |
| Nomad | Nomads | `nomad` | Granularity |
| Sail | Merchant sail | `sail` | Civ1 |
| SSBN | Strategic submarine | `ssbn` | Sandbox |
| Storm | Storm chaser | `storm` | Civ2Civ3, Sandbox |

## Alien

Five Alien labels already appear under Classic. The remaining 28 include several loose comparisons. OpenDynasty uses a pair of drakes and a hound as original creature analogues. Where two labels point to the same ID, they share one roster entry.

| Alien label | OpenDynasty | Roster ID | Relationship |
| --- | --- | --- | --- |
| Amphibious Transport | Tidal ferry | `hovercraft` | Original name |
| Antiburrow Missile | Cruise missile | `missile` | Shared name family |
| Battle Unit | Warrior | `warrior` | Generic label |
| Biomass | Seed vault | `seed` | Organic theme |
| Bomb Saucer | Eclipse wing | `halo` | Original name |
| Crusher | Frontier walker | `walker` | Loose analogue |
| Cyber Alien | Synthetic guard | `android` | Shared with Cyborgs |
| Cyborgs | Synthetic guard | `android` | Synthetic theme |
| Earth Sub | Deep explorer | `bathyscaphe` | Loose analogue |
| Engineer | Engineers | `engineer` | Shared with Engineers |
| Heavy Spitter | Basalt drake | `basalt` | Original creature |
| Hunter | Hunter | `hunter` | Shared with Hunters |
| Light Saucer | Aurora scout | `disc` | Original name |
| Native Engineer | Exosuit crew | `exosuit` | Original name |
| Native Settlers | Habitat pioneer | `pioneer` | Original name |
| Paradropper | Paratroopers | `paratrooper` | Shared with Paratroopers |
| Raft | Fishing boat | `boat` | Shared with Boats |
| Rex | Crest runner | `runner` | Creature theme |
| Scout Animal | Pathfinder hound | `hound` | Original creature |
| Ship | Merchant sail | `sail` | Shared with Sail |
| Spitter | Kiln drake | `drake` | Original creature |
| Star Marines | Orbital guard | `skyguard` | Original name |
| Stealth Spy | Spy | `spy` | Shared with Spy |
| Tank | Tank | `tank` | Shared with Armor |
| Teleporting Missile | Cruise missile | `missile` | Shared name family |
| Turtle Defender | Shell guardian | `shell` | Original name |
| War Monster | Plated titan | `titan` | Creature theme |
| Water Engineer | Ocean laboratory | `researchship` | Water theme |

## Stub

Both labels are placeholders. The table gives one example in each domain.

| Stub label | OpenDynasty | Roster ID | Relationship |
| --- | --- | --- | --- |
| Generic | Warrior | `warrior` | Land placeholder |
| Generic Ship | Merchant sail | `sail` | Sea placeholder |

## OpenDynasty additions

Survey sphere (`sensor`), Tundra caravan (`packbeast`) and Orbital glider (`glider`) are original entries without a corresponding label in this comparison.

The [coverage test](../tests/coverage.test.mts) checks the source label sets, the roster IDs and the displayed names offline.
