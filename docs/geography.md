# The Earth board

Every match uses the same north-up world grid. Each of its 180 × 90 cells spans two degrees of longitude and latitude. Longitude wraps at the date line. The poles stop movement. Eight neighboring cells are reachable before terrain restrictions apply. Distances count diagonal steps, so cells have the same gameplay size even where distances on a globe differ.

## Source and precision

OpenDynasty contributors drew the simplified coastlines, geographic regions, mountain chains and river courses directly in [land.ts](../src/earth/land.ts) as editable longitude and latitude pairs. These original atlas shapes use [CC BY-SA 4.0](../LICENSE.md). The [rasterizer](../src/earth/geography.ts) uses AGPL-3.0-only. No commercial artwork, upstream game tiles, downloaded shapefiles or map service are required.

The board is an approximation of present-day Earth for alternate history. It preserves recognizable continental outlines over the campaign. It does not reconstruct sea levels, glaciers, political boundaries or ecosystems in 10,000 BC. Some narrow islands occupy one enlarged cell. The English Channel, Irish Sea and Strait of Gibraltar retain water gaps to avoid diagonal land bridges. Major rivers mark land cells where settlements can benefit from fresh water. The biome and mountain variations are fixed for every game.

## Editing the atlas

Update the points in [land.ts](../src/earth/land.ts). Polygon edges close automatically. Split shapes crossing the date line at ±180 degrees. The rasterizer samples the center of each two-degree cell and adds explicit island and channel corrections. The origin of tile zero is the northwest corner. An integer tile ID is the row multiplied by 180 plus the column. Never change this indexing without migrating existing saves.

Run `node --experimental-strip-types --test tests/geography.test.mts` to check boundaries, wrapping, waterways, land connections and civilization origins. Recheck settlement positions before changing geography under a saved game.
