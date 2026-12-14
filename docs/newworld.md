# New World

Choose **New World** in Solo or Host, then use **Generate another map** to try another seed. A host selects the map for everyone in a room. Earth keeps its historical starting regions. On a generated map, seats determine homelands and each civilization retains its architecture, city names and economic bonus.

## Playing the opening

Every settler starts on riverside grassland. Settling there gives the first citizen fruit and makes stone available after Masonry. Look for cattle, horses, iron and fish within four hexes of the starting site. Placement depends on the terrain, and some deposits may lie across an inlet. A second city may be necessary to work them. Look for an inland pass, a bay or another river crossing. Ports can launch ships after Sailing, and every inland start has access to a major ocean within four hexes.

Seats are grouped in pairs. Each complete pair can reach one another on land in 12 to 22 steps before researching navigation. The initial units have room to spread out before meeting a rival. With an odd number of players the final seat can have a longer wait for its first contact.

## How geography is made

The [generator](../src/earth/newworld.ts) builds 259,200 hexes on the same 720 × 360 grid as Earth. East and west join at the map seam.

1. Combine seven scales of height variation. Bend the sampling coordinates to form irregular shorelines. Choose sea level from a histogram targeting 33–37% land. Height ties and the removal of tiny ponds and rocks can shift the final fraction slightly.
2. Count land and water regions through the six edges of each hex. Favor a connected ocean. If the largest body contains less than 92% of the water before ice and shoreline cleanup, try another layout from the same random sequence. Limit generation to three attempts and allow the last layout to keep larger inland seas.
3. Build drainage paths inland from the shore. High ground costs more to cross. Accumulate runoff back toward the sea and trace each river from a catchment of at least 62 hexes, with at least five steps to the mouth. The game and [river renderer](../src/earth/channels.ts) use the same channels.
4. Combine latitude, moisture, elevation and ridges to form the biomes. Set each river hex to fertile grassland. Score potential homelands using the amount of productive and fertile land nearby, the size of the mainland and the distance to the ocean.
5. Reserve 25 sites at least 12 hexes apart. Each needs a mainland of at least 600 hexes, four usable neighbors, room to farm and an outlet to the main sea. The first eight seats get priority for overland contact. Prefer alternating pairs of coastal and inland sites while retaining variation between worlds. Assign [resources](../src/earth/resources.ts) to all reserved sites, even when some seats are unused. The number of players never changes the map.

## Replay and verification

The seed is a positive 31-bit integer. An absent seed selects Earth, including older saves. The [map context](../src/earth/geography.ts) gives server rules and client rendering the same geography. A save also needs the full campaign state, including explored hexes, research, cities, units and orders.

The [tests](../tests/newworld.test.mts) pin a replay digest for seed 123, verify contiguous sea and river paths, check starting areas by walking the map, and inspect deposits. Run them with Node 24 using `node --test tests/newworld.test.mts`. If future work changes seed interpretation, preserve the current recipe for existing campaigns or migrate those saves before switching.

In a local check of 1,000 seeds on Node 24.15, generated land covered 33.1–37.4% of all hexes. The largest connected sea held 91.4–99.8% of navigable water after ice placement. Each of the 25,000 potential starts had at least 40 buildable hexes within five overland steps, including the center. These observations describe the sample. Resource equality at the opening does not guarantee equally strong later positions.

## Design references

The reference review used Freeciv development commit [b797cdf1a3ae](https://github.com/freeciv/freeciv/commit/b797cdf1a3aec8745d589be0863e443c0dda8f96) from 13 December 2026. All three source files matched the Git blob IDs in that tree. This was a source review only. OpenDynasty uses its own implementation, map data, weights and rules.

| Source | Relevant idea | OpenDynasty decision |
| --- | --- | --- |
| [height_map.c](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/server/generator/height_map.c) | Smooth height fields and adjust polar areas | Blend several wrapped fields and displace the sampling coordinates |
| [mapgen.c](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/server/generator/mapgen.c) | Set a land target and handle rivers and resources in separate passes | Use ranked sea level, a drainage network and guaranteed opening resources |
| [startpos.c](https://github.com/freeciv/freeciv/blob/b797cdf1a3aec8745d589be0863e443c0dda8f96/server/generator/startpos.c) | Evaluate useful terrain, traversable space and separation between rivals | Match opening districts and check real overland paths between paired seats |
