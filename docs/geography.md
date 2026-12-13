# The Earth board

Every match uses the same north-up world of 259,200 pointy-top hexagons in 720 columns and 360 rows. Odd rows shift half a tile east. Longitude wraps at the date line. Each interior tile shares edges with six neighbors, and tiles along the poles have four. A move crosses one edge. Routes, attack range, city spacing and visibility all use the same grid.

Count distance by the fewest edges crossed, ignoring terrain. Away from the poles, consecutive rings contain 6, 12, 18 and 24 tiles. Most units see two rings, cities see three and explorers see four. A city works [natural resources](resources.md) in its center and first ring. Workers can build improvements up to two hexes from the center. Leave at least three steps between city centers.

Japan's four main islands have 158 connected land tiles in total. From Kyoto on Honshu, settlers can reach 97 tiles on foot, including 88 potential settlement sites before city spacing applies. Sailing opens coastal routes across the Tsugaru Strait, the Seto Inland Sea and the Kanmon Strait. Navigation allows deep ocean crossings.

Computer players aim to found five cities. The old expansion target depended on seat order, and the two seats allowed to found six cities won every game in a 16-game test with seven rivals and a passive human. The shared target gives every rival the same opportunity. Geography, diplomacy and the quality of settlement sites still affect who reaches Mars first. Humans can keep founding cities wherever spacing allows.

## Calendar

Turn 1 starts in 10,000 BC. Each completed round advances 100 years, regardless of research or era. The calendar goes directly from 1 BC to 1 AD, so turns 100, 101 and 102 are 100 BC, 1 AD and 101 AD. Technology and construction progress depend on actual output.

## Source and precision

OpenDynasty contributors drew the simplified coastlines, geographic regions, mountain chains and river courses directly in [land.ts](../src/earth/land.ts) as editable longitude and latitude pairs. These original atlas shapes use [CC BY-SA 4.0](../LICENSE.md). The [rasterizer](../src/earth/geography.ts) uses AGPL-3.0-only. No commercial artwork, upstream game tiles, downloaded shapefiles or map service are required.

The board approximates present-day Earth throughout the campaign. It does not reconstruct sea levels, glaciers, political boundaries or ecosystems in 10,000 BC. Some narrow islands occupy one enlarged cell. Strategic straits retain water gaps between landmasses. Major rivers mark land cells where settlements can benefit from fresh water. Biome and mountain variations stay fixed for every game.

## Saved worlds

The switch to hexes preserves every version 2 tile ID. Existing cities, units, improvements and destinations stay in place. The first load keeps prior exploration and adds any newly visible tiles without triggering contact events. A route that relied on a former square corner can take more steps or require sailing. Some improvements formerly two squares from a city now lie three hexes away and no longer contribute to that city. Reload open tabs after upgrading so the map and server agree on legal moves.

Version 1 used 180 × 90 two-degree cells. The [migration](../src/earth/migration.ts) expands each explored tile into a 4 × 4 region. It moves cities to legal sites near their old centers, preserves stacks, keeps nearby improvements within working distance where possible, and remaps unit destinations and news. A coastline change can move a unit, alter a city's yields or require a new route. Older games keep turn numbers, research, production, pending orders and diplomacy. The new calendar also applies to historical dates in those games.

Both hosts migrate on read and persist the updated game with the next successful order. Loading a world does not advance its revision. The managed host stores large exploration sets as bitmaps within the room snapshot. Players still receive only their own explored tiles.

## Editing the atlas

Update the points in [land.ts](../src/earth/land.ts). Polygon edges close automatically. Split shapes crossing the date line at ±180 degrees. The rasterizer samples the center of each half-degree cell and adds explicit island and channel corrections. Tile zero is the northwest corner. An integer tile ID is the row multiplied by the grid width plus the column. Never change this indexing without migrating existing saves.

Use `coord(lon,lat)` and `coordinates(tile)` for geographic samples. Use `hexCenter(tile)` and `hexAt(x,y)` for projected map coordinates and pointer input. Coordinates in this space measure horizontal tile widths and vertical row spacing. `hexNeighbor(tile,edge)` counts edges clockwise from northeast and returns −1 beyond a pole. Use `neighbors(tile)` to iterate all legal directions before terrain restrictions.

Run `npm test` to check boundaries, wrapping, waterways, land connections, navigation, civilization origins, the calendar and saved-world migration. Recheck settlement positions before changing geography under a saved game.
