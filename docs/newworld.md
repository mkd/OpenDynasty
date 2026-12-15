# New World

Choose **New World** in Solo or Host, then use **Generate another map** to try another seed. A host selects the map for everyone in a room. Earth keeps its historical starting regions. On a generated map, seats determine homelands and each civilization retains its architecture, city names and economic bonus.

For the optional solo game, see [Living Frontiers](frontier.md). It uses the same land and deposits with a different starting district.

## Playing the classic opening

Every settler starts on riverside grassland. Settling there gives the first citizen fruit and makes stone available after Masonry. Look for cattle, horses, iron and fish within four hexes of the starting site. Placement depends on the terrain, and some deposits may lie across an inlet. A second city may be necessary to work them. Look for an inland pass, a bay or another river crossing. Ports can launch ships after Sailing, and every inland start has access to a major ocean within four hexes.

The generator groups seats in pairs so neighbors can reach each other by land in 12 to 22 steps before researching navigation. A 16-player game has room for eight such pairs. The initial units have room to spread out before meeting a rival. With an odd number of players the final seat can have a longer wait for its first contact.

## How geography is made

The [generator](../src/earth/newworld.ts) builds 259,200 hexes on the same 720 × 360 grid as Earth. East and west join at the map seam.

1. Combine seven scales of height variation. Bend the sampling coordinates to form irregular shorelines. Choose sea level from a histogram targeting 33–37% land. Height ties and the removal of tiny ponds and rocks can shift the final fraction slightly.
2. Count land and water regions through the six edges of each hex. Favor a connected ocean. If the largest body contains less than 92% of the water before ice and shoreline cleanup, try another layout from the same random sequence. Limit generation to three attempts and allow the last layout to keep larger inland seas.
3. Build drainage paths inland from the shore. High ground costs more to cross. Accumulate runoff back toward the sea and trace each river from a catchment of at least 62 hexes, with at least five steps to the mouth. The game and [river renderer](../src/earth/channels.ts) use the same channels.
4. Combine latitude, moisture, elevation and ridges to form the biomes. Set each river hex to fertile grassland. Score potential homelands using the amount of productive and fertile land nearby, the size of the mainland and the distance to the ocean.
5. Reserve 25 sites at least 12 hexes apart. Each needs a mainland of at least 600 hexes, four usable neighbors, room to farm and an outlet to the main sea. Pair the first eight seats using the original placement rules. Prefer alternating pairs of coastal and inland sites while retaining variation between worlds. Assign [resources](../src/earth/resources.ts) to all reserved sites, even when some seats are unused. The same seed always gives the same continents, rivers and first eight seats.
6. For 9–16 civilizations, keep the first four pairs and seek four more pairs using the remaining candidates on the same terrain. This changes some of the other reserved districts and their local deposits. In the rare case that the map cannot support the additional pairs, keep the original 25 viable sites. Later seats on those maps may need to travel farther before first contact.

## Replay and verification

The seed is a positive 31-bit integer. The original number of civilizations, including bots, determines whether the second placement pass applies. The game retains each seat after elimination or a change of control. Worlds from version 0.7 always use the original placement and resources. An absent seed selects Earth, including older saves. The [map context](../src/earth/geography.ts) gives server rules and client rendering the same geography. A save also needs the full campaign state, including explored hexes, research, cities, units and orders.

The [tests](../tests/newworld.test.mts) pin both replay digests for seed 123, verify contiguous sea and river paths, check starting areas by walking the map, and inspect deposits. Run them with Node 24 using `node --test tests/newworld.test.mts`. If future work changes seed interpretation, preserve the current recipe for existing campaigns or migrate those saves before switching.

In a local check of 1,000 seeds on Node 24.15, generated land covered 33.1–37.4% of all hexes. The largest connected sea held 91.4–99.8% of navigable water after ice placement. Each of the 25,000 potential starts had at least 40 buildable hexes within five overland steps, including the center. These observations describe the sample. Resource equality at the opening does not guarantee equally strong later positions.

A second check used 1,000 full 16-seat maps. All 8,000 pairs had overland routes of 12–22 steps. All 16,000 active sites had fruit and stone in their starting district, with cattle, horses, iron and fish within a four-hex radius. This sample used seeds of the form `1 + (i * 2026123) % 2147483647` for `i` from 1 through 1,000.

## Design references

The reference review used Freeciv development commit [b797cdf1a3ae](https://github.com/freeciv/freeciv/commit/b797cdf1a3aec8745d589be0863e443c0dda8f96) from 13 December 2026. All three source files matched the Git blob IDs in that tree. This was a source review only. OpenDynasty uses its own implementation, map data, weights and rules.

| Source | Relevant idea | OpenDynasty decision |
| --- | --- | --- |
| [height_map.c](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/server/generator/height_map.c) | Smooth height fields and adjust polar areas | Blend several wrapped fields and displace the sampling coordinates |
| [mapgen.c](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/server/generator/mapgen.c) | Set a land target and handle rivers and resources in separate passes | Use ranked sea level, a drainage network and guaranteed opening resources |
| [startpos.c](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/server/generator/startpos.c) | Evaluate useful terrain, traversable space and separation between rivals | Match opening districts and check real overland paths between paired seats |
