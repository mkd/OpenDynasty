# Living World in OpenDynasty 1.1

Start a new game on Earth, New World or Living Frontiers to use connected services, discounted upgrades and the new timeline entries. Existing campaigns keep their own rules. Reload the page after updating the server.

## Entering an age

Your highest discovery determines the age beside the turn counter. Planning a route to Mars can take you through all eight ages. Choosing Ocean navigation early can take you straight from the Ancient world to the Renaissance. Studying an earlier field later leaves your age unchanged. A rival's private research stays hidden.

| Age | Any one of these discoveries belongs to this age |
| --- | --- |
| First settlements | Starting age, Agriculture, Pottery, Oral traditions, Masonry, The wheel |
| Ancient world | Writing, Sailing, Metallurgy, Written law, Geometry |
| Medieval age | Scholasticism, Civic assemblies, Engineering |
| Renaissance | Printing, Ocean navigation |
| Industrial age | Steam power, Public health, Constitutional politics, Electricity, Global transport |
| Modern age | Modern physics |
| Information age | Computing, Genetics, Orbital flight |
| Interplanetary age | Robotics, Cold fusion, Closed ecosystems, Planetary engineering |

The first discovery in a higher age leaves a private timeline entry. Seven original [seals](../src/earth/age-crest.ts) illustrate these transitions. When multiple reports arrive together, victory, losses or combat can take precedence in the caption. The timeline keeps the discovery even then. The [calendar](geography.md#calendar) advances independently for everyone, from 350 years per turn at the opening to one year per turn after 2020 AD. Dates on older campaigns follow the new scale too. Hiding dates leaves production times and research costs unchanged.

## Connecting a district

1. Research **The wheel**. Have a worker lay a road on the city hex or a neighboring hex.
2. Connect another road to that first road or to the city itself. Both tiles must be assigned to this city. A road in the second ring needs a link through the first ring.
3. Grow to at least two residents to use both links. A city can put up to two roads into service. Further roads can still contribute ordinary road gold and speed up travel.
4. After **Steam power**, open **Infrastructure** under a selected city or in the economy summary. Each service lists its remaining requirements. The service starts automatically once the requirements are met.

| Service | Requirements in this city | Additional income each harvest |
| --- | --- | --- |
| Rail freight | Steam power, factory, one or two links | 2 production per link |
| Power grid | Electricity, market, at least one link | 2 gold |
| Airport | Modern physics, Global transport, research institute, two links | 4 science |

A city with all three services earns 4 extra production, 2 extra gold and 4 extra science before government effects. A road replacement, a population loss or a change of borders can interrupt a service. Check the worker's forecast before replacing a road. Automated crews consider future rail access from population three and leave existing improvements alone.

## Keeping or upgrading units

Open **Units** in the production catalog to see every design. **All** hides some older designs when a newer one is available in that city. Active orders and queued units stay visible. A recommendation needs the same role and travel domain, at least two ages between the designs, and an improvement without a loss of strength, movement or sight. The comparison includes experience bonuses granted by the civilization's development.

For a discounted upgrade, bring the unit to a friendly city with movement remaining. A qualifying replacement costs two gold per point of additional production. A Worker costs 14 production and Engineers cost 27, so this upgrade costs 26 gold and saves 13. Other eligible upgrades keep the ordinary rate of three gold per point. Review changes and canceled orders before confirming. The upgraded unit keeps its health and spends the rest of the turn in the city.

## Compatibility and replay checks

The server keeps six numerical eras for its existing balance calculations. The interface derives eight ages from the discoveries in each save. The host chooses `classic-v3` or `frontier-v3` for newly launched games. Previous rule generations keep their original economy, worker priorities, prices and report formats. Unsupported or mixed versions are rejected when loading a game.

Run `node tests/living-trials.mjs` with Node 24.15 or newer. It emits one JSON line per campaign. The script runs six two-seat scenarios at each difficulty for both 1.0 and 1.1. The first seat follows an automated policy, with its human seat status retained for victory checks. Suomi starts on Earth and on seed 17 in both generated modes. Egypt and Rome play Living Frontiers on seeds 2129 and 8123. Maya plays New World on seed 6203.

| Level | 1.0 final turn range | 1.1 final turn range | 1.1 pilot cities | Rail freight | Power grid | Airport |
| --- | --- | --- | --- | --- | --- | --- |
| Easy | 223–260 | 214–247 | 18 | 14 | 14 | 14 |
| Normal | 150–165 | 146–161 | 30 | 15 | 15 | 12 |
| Hard | 125–132 | 123–130 | 42 | 31 | 31 | 26 |

All 18 pilots in the new games experienced all eight ages. Every campaign ended with a Mars colony. The winner changed in four of the 18 pairs. These fixed starts and policies measure the simulation under repeatable conditions. They do not predict player win rates.

The script repeats the end-turn order from a serialized save at each age change and on the final turn, checking the complete serialized result. It also checks a digest of cities, units, improvements, relations and selected empire values across the 3,142 original-rules harvests against 1.0 Final (`8b9fd92`). The [104-campaign comparison](rivals.md) separately covers the first generation of rules.
