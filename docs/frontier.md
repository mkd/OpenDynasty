# Living Frontiers

Choose **Solo → Living Frontiers**. The first map is seed 17 so you can replay the opening from either site. **Generate another map** keeps the scenario and rolls new terrain. Pick a civilization and any difficulty. One AI rival joins the game.

## Your first decision

**Harbor** lets you found a city immediately. Fish can feed the city after Sailing. **Walk inland** spends one or two turns moving toward stone that becomes useful after Masonry. That location is closer to the River Fair. When the settler has movement again, choose **Found city**. Moving the settler never founds a city automatically.

After founding, delegate work to a worker or give individual orders. Select an explorer and choose **Seek neighbors** to travel toward the fair. **Take control** cancels the order. The explorer stops when your civilization makes contact. The AI has the same order and the same sight rules. Open **World** to consider trade and diplomacy. The normal campaign continues beyond the opening.

Dismiss any of the three opening tips with its × button. The preference is local to your device. **Menu → Show frontier tips** restores the relevant hints during the first 25 turns.

## How the opening works

The scenario uses the original [New World](newworld.md) atlas. The [site selector](../src/earth/frontier.ts) looks for a river with space for a detour, a legal harbor beside fish, a closer inland district beside stone and a reachable rival homeland on the far side. New campaigns compare qualifying coastal pairs for similar room to expand, early food and production, and walking distance to the fair. If no pair fits, the original placement is used. Only the three public landmarks appear in the scenario description sent to the player. Units, settlements and orders still use the ordinary visibility rules.

Scouts use the same path planner as **Go to**. If the route is blocked, or if nobody is at the fair, they look for unvisited public sites and then explore fresh terrain. No unit receives extra moves, sight or contact information.

## Persistence and tests

New [Living World](ages.md) campaigns pin `rulesVersion` to `classic-v3` or `frontier-v3` and `mapVersion` to `earth-hex-4` or `new-world-v1`. Earlier saves retain their original v1 or v2 rules and opening sites. Existing unpinned worlds load as classic. Seed and seat count distinguish the original and expanded New World placement families. Unknown or mismatched recipes are rejected before taking orders. No new database column is required.

Both hosts accept `frontier: true` only on a host's start request for a seeded world containing one human and one bot. The host chooses the seed when creating the lobby. A start request cannot replace it.

Run `node --test tests/frontier*.test.mts tests/edge.test.mts tests/newworld.test.mts` with Node 24.15 or later. The contact test compares a stationary human against the standard scouting rival with the same opening where both sides seek. It samples 100 paired seeds, 1–100 inclusive. It checks first contact by turn 20. This measures a guided opening under scripted play, without predicting player preferences.
