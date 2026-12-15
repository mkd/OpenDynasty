# Art studies and attribution

Credit OpenDynasty contributors, [mkd/OpenDynasty](https://github.com/mkd/OpenDynasty), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) where applicable. These original preliminary PNGs were created for this project with OpenAI image generation on 13 December 2026. They contain no imported game artwork. The project makes no claim to exclusive rights in purely machine-generated elements.

The table describes the unmodified source PNGs in `public/concepts`. The rendering layer displays these originals. They have no hidden layered masters. Future production work must include editable source layers or models together with runtime exports.

| File | Source and visual treatment | Status |
| --- | --- | --- |
| painted-atlas.png | Original Mediterranean river, pigment washes and pen contours | Alternative |
| carved-kingdoms.png | Original valley as a sculpted wooden diorama | Alternative |
| living-antiquity.png | Original stone harbor, natural terrain, warm low sun | Selected direction |
| valley.png | New high-angle environment guided by Living Antiquity, before settlement | Terrain study |
| quay.png | Valley with a harbor market, landing and roadside farms | Selected layout for Reedhaven |
| keep.png | Valley with a walled keep, sheltered landing and roadside farms | Alternative |
| gardens.png | Valley with courtyards, terraces, fishing jetties and roadside farms | Alternative |
| quay-architecture.png | Three regional architecture studies based on quay.png, from left to right inspired by Adriatic coastal, North Sea and lower Yangtze building traditions | Concept comparison |

The art gallery’s controls and crest are original inline SVG in `atlas.html`. The low-poly comparison is authored procedurally in `src/study.ts`. The interface uses locally installed system typefaces. The visual assets use no bundled fonts, external textures or third-party game artwork.

## Campaign artwork

The selection screen uses Living Antiquity as a backdrop. The globe projects the same tiles as the game. The playable landscape draws from the [geography model](geography.md), [procedural relief](../src/earth/relief.ts), [river channels](../src/earth/channels.ts), [wind and vegetation](../src/earth/woodland.ts) and [water lighting](../src/earth/paint.ts). A [depth-buffered software renderer](../src/earth/modelmesh.ts) draws [articulated figures](../src/earth/people.ts), [mounts, wagons and ships](../src/earth/transport.ts) and [settlements](../src/earth/settlement.ts). The terrain uses a fixed camera with shaded relief. You can rotate an individual formation in **3D view**. The crest and interface glyphs are editable SVG in [index.html](../index.html) and [icons.ts](../src/earth/icons.ts). The [audio notes](audio.md) document music and environmental effects.

The provisional city silhouettes follow the founder across conquests. Colors and labels track the current owner. The Living Frontiers harbor adds two procedural piers to the Merchant Quay study. Their position follows the projected water mask.

Original visual and musical material is credited to OpenDynasty contributors under CC BY-SA 4.0 where applicable. Code is AGPL-3.0-only.

## 0.5 to 0.7 map studies

The twelve transparent [WebP sheets](../public/art) are original OpenAI image generation studies made on 13 December 2026 for OpenDynasty. They are credited under the same terms as the concepts above. The original six WebP exports use quality 93 and alpha quality 95. The game loads them locally. Each sheet is the editable raster source in this release. They have no layered originals or hidden 3D geometry. The [atlas](../src/earth/atlas.ts) records the source rectangles and ground anchors.

| Sheet | Subjects |
| --- | --- |
| units.webp | Settler, warrior, explorer, worker, knight, camel rider, coastal boat, seagoing ship and caravan |
| cities.webp | Stone, tile, adobe, timber and stepped architecture. Rows show small, developed and walled settlements |
| nature.webp | Oak, pine, autumn crown, cypresses, palms, outcrop, snowy summit, rocky peak and mesa |
| resources.webp | Fish, fruit, cattle, deer, stone, iron, copper, gold and horses |
| fauna.webp | Elephant, zebra, tiger, red kangaroo, American bison, brown bear, red fox, wild boar, ibex, llama, polar bear and yak |
| trees.webp | Silver birch, autumn maple, fir, weeping willow, umbrella acacia, baobab, cedar, mangrove and cherry blossom |
| company.webp | Sixteen infantry, scout and engineering studies |
| stable.webp | Sixteen mounted, diplomatic and support figures |
| fleet.webp | Sixteen coastal, ocean and submersible vessels |
| machines.webp | Sixteen land vehicles, siege units and aircraft |
| frontier.webp | Sixteen speculative land, aquatic and aerial units |
| expedition.webp | Six additional late-game studies |

The six new unit sheets add 86 portraits to the four starting roles. The [portrait index](../src/earth/atlas.ts) gives the exact order. The city menu, unit selector and map share the same source rectangles. The animated miniatures use original procedural [land](../src/earth/modelland.ts), [marine](../src/earth/modelnavy.ts), [aerial](../src/earth/modelair.ts) and [animal](../src/earth/modelbeasts.ts) geometry.

The map camera stays at a fixed angle. Cinematic and Tactical use [illustrations](../src/earth/figures.ts) throughout travel and at rest. Sculpted uses the procedural meshes continuously. The [pose controller](../src/earth/modelpose.ts) varies head, arm and stance movements by order. Sentries look around, defenders brace and workers lean into their tasks. Reduced motion keeps a static pose. The inspector lets players rotate the articulated model. This model also covers missing sheets, so its costume may differ during an asset load. Fish on the map are independently drawn [animated schools](../src/earth/shoals.ts). The water mask keeps them off the beach. The still fish illustration is used in the interface.

The [nature guide](../src/earth/natureguide.ts) uses the same art as the map. The [humpback and dolphin models](../src/earth/cetaceans.ts) surface and dive through the water. Schools of sardines, yellowfin tuna, butterflyfish, salmon and lake perch each have their own silhouettes and motion. Reduced motion freezes the water and its inhabitants in a visible pose. The land mammals and new trees are still illustrations. The [habitats](../src/earth/habitats.ts) and [tree distributions](../src/earth/woodland.ts) approximate regional ranges for play.

Open **Map style** to compare presentations. Formation count is an independent setting. The pilot comparison below covers the opening area. Additional regional families and eras still need separate art reviews.

## 0.9 Living Frontiers camera study

Review the Suomi opening on seed 17 against one Normal rival. Set the camera above Harbor, then Inland, then River Fair. At each position, keep the same framing while changing map style. The review used the game renderer at 1485 × 1012 CSS pixels inside a 1920 × 1080 layout, at 1× and 2× density. The stress fixture added a wounded garrison and a rival stack to the projected view so the same workers could be compared on both sides. No save or starting position changes are required.

| Family | Alternatives at the same camera | Chosen treatment |
| --- | --- | --- |
| Units | Painted at full scale, articulated meshes, compact tactical portraits | Cinematic keeps one full-scale crop and foot anchor through 194, 195 and 196 px. Travel follows recorded hexes with dust or a wake. Embarking still changes a land party into a vessel. |
| Waterfront | Plain raster, continuous contour, broken crest | The raster alone softened at 2×. An unbroken line looked like a border. Broken pale ribbons and short highlights follow fractional depth crossings. Piers reach into water only when the projected shore supports them. |
| Allegiance | Painted clothing alone, sculpted team colors, numbered crests | A shield marks your units, a roundel marks an ally, a diamond marks peace and a forked pennant marks war. Seat numbers and the cross beside a partial health gauge remain distinct in grayscale. Tactical and the system preference for greater contrast use monochrome crests. |
| Places and trade | Unmarked site, small pin, named sign | Names at 79 px and above mark public sites. Pins take over at distant zooms. A city replaces its site label. Gold marks the active road, fine dots a proposal, muted dashes a closure and mint a detour. The overlay never samples hidden occupants. |

The initial comparison caught a selection line running through River Fair. Site labels now paint after the selection outline. The character, its order, the stack count and the seat mark each have a separate anchor. Visible combat results prioritize up to three distinct locations, then disappear after 1.35 seconds. Reduced motion omits these transitions and retains the text reports.

### Performance check

Single draws of the camera study with Node 24 and a native Canvas 2D adapter, in milliseconds. “Cold” clears the landscape cache. “Repeat” invalidates the background without moving the camera. “Pan” moves east one hex. The latter two drew zero new relief patches on this fixture. A pan across a fresh patch boundary can cost more.

| Hex width | Terrain patches | Main raster MiB | 1× cold / repeat / pan | 2× cold / repeat / pan |
| --- | ---: | ---: | ---: | ---: |
| 198 | 6 | 15.56 | 535 / 39 / 37 | 576 / 88 / 85 |
| 130 | 9 | 23.35 | 508 / 41 / 42 | 565 / 92 / 90 |
| 80 | 25 | 62.10 | 1116 / 47 / 49 | 1111 / 86 / 86 |

Only the cached terrain pixels and depth arrays count toward these MiB figures. Vector paths, sprites, screen canvases and driver allocations are additional. Above 100 px per hex the renderer creates [breakers](../src/earth/strand.ts) on demand, tied to the same bounded terrain entries. At 100 px or below it skips those strokes. The existing relief grid and art sheets retain their native resolutions. Cold painting remains the main cost. These measurements precede the final change to the foam opacity and are diagnostic samples. Verify device-specific scrolling, scaling and frame timing separately in a browser.

## 0.10 city and camera study

A settlement keeps its founder’s skyline. In the illustrated views, the taller town and walled city reuse the original tower or stepped roof from the first settlement. The current seat owns the numbered flag and label border. In Sculpted, the original regional monument remains at the end of the central avenue. The same six new vector studies appear in both treatments.

Review a harbor at 245 px per hex on Living Frontiers seed 17. Hold the camera fixed. Compare population 1 in era 0, population 6 in era 2 with a library and market, then population 14 in era 5 with walls, university, institute and factory added. Transfer ownership while keeping the founder and the final era unchanged. The matched review used timber, tile and adobe founders, a synthetic projected view and both 1× and 2× density. The factory has two chimneys, the market has a striped awning and the institute replaces the library’s roof with an observatory dome. The orbital dish occupies the same plot as the previous era’s tower. Ward foundations avoid water, so a narrow shore can omit a building. Markets on suitable coasts add a landing with cargo.

At an owned city, compare the dotted gold work radius with the cyan assignment edge. They separate when two cities compete for land. Green rings show active deposits. These marks use the current seat’s projected claims and resource assignments. On small screens the city panel explains the same marks.

| Hex width in CSS pixels | What stays visible |
| --- | --- |
| 145 and above | Full scenery and tree motion. High-density viewports can use 1200 px ground patches, 448 px sculpted settlements and 512 px formation rasters. Large windows fall back to 800 px patches when needed. |
| 76 to below 145 | Regional relief at 800 px, static trees, swimming wildlife, city wards and owner standards. |
| Below 76 | A 100 px relief patch samples the same land, coast and river fields every fourth pixel. Shoals and resources remain. Idle scenery stops. Routes, numbered seats, orders, health, stack counts and active movement stay visible. A compact seat number takes the flag’s place on city labels. |

### Matched camera timings

The same Node 24 native Canvas 2D adapter as in the earlier study drew a 1485 × 1012 CSS pixel map. The seed 17 Harbor fixture added a developed town, a damaged unit and an active road via River Fair. Cold clears terrain, repeat invalidates the background, and pan moves east one hex. Neither repeat nor pan required any new relief patches in this sample.

| Width | Patches | Terrain MiB 1× / 2× | Milliseconds cold / repeat / pan 1× | Milliseconds cold / repeat / pan 2× |
| --- | ---: | ---: | ---: | ---: |
| 198 | 6 | 15.56 / 33.87 | 514 / 39 / 38 | 676 / 88 / 86 |
| 130 | 9 | 23.35 / 23.35 | 523 / 39 / 40 | 560 / 89 / 89 |
| 50.05 | 49 | 2.34 / 2.34 | 108 / 37 / 35 | 159 / 73 / 71 |

A second sweep started with an empty terrain cache at 245 px, stepped down by 2 px through 51 and finished at 50.05. Across 99 draws, the slowest were 341 ms at 79 px on 1× and 490 ms on the initial 2× draw. Peak terrain rasters reached 62.10 and 112.92 MiB. The first 2× run spent 562 ms rebuilding nine patches at 143 px. Reusing the higher-density patches reduced that crossing to 157 ms with zero relief rebuilds. The cache keeps a common ceiling of about 166 MiB across all levels.

The terrain figures count canvas pixels and depth per cached entry, including conservative double counting for shared arrays. The twelve decoded WebP sheets add about 71.98 MiB at four bytes per pixel. Two 2× screen canvases add about 45.86 MiB. These estimates omit paths, scratch space, sprites, graphics driver allocations and the rest of the interface. Cold painting can still stall. These are isolated samples, and browser performance on target hardware needs separate verification.

## Contributing a layered ward

The [six editable masters](../src/earth/wards.ts) are original work by OpenDynasty contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The file’s code is AGPL-3.0-only. Canvas and the standalone SVG writer share the same ordered layers. A path’s coordinates use an 80 × 100 drawing area, and the front step is centered at the bottom. Each exported SVG has named path layers and a 640 × 800 display size.

From a fresh checkout with Node 24, export the market and verify the rendering tests. No image editor or additional package is required for this example.

```sh
node --input-type=module -e "import {wardSVG} from './src/earth/wards.ts'; process.stdout.write(wardSVG('market'))" > market.svg
shasum -a 256 market.svg
node --test tests/wards.test.mts tests/terrain.test.mts tests/terrain-cache.test.mts
```

The unmodified market exports with SHA-256 `bba341e6cf98a977887ddabb63d95a782ebae0ad4c3d942f15e3fbf4e7b2b61f`. Other master names are `works`, `hall`, `observatory`, `tower` and `orbital`.

For a new variant, edit the ordered fill and path pairs in the master. If drawing in a vector editor, flatten transforms to path coordinates and bring the paths back into the master in paint order. Keep the shadow first and keep roof highlights clear of the edge. Re-export, run the tests and compare a growing coastal city at the three widths above. Include the editable source, export, author credit, source provenance and change description in the contribution. Record the game version, seed, founder, era, buildings, map style, display scale and camera location in any visual regression report.

## The Living World city gallery and arrival

The 24 landscapes and one Mars scene in `public/panoramas` are original OpenAI image generations for OpenDynasty on 15 December 2026. Credit OpenDynasty contributors under CC BY-SA 4.0 where applicable. These raster studies have no separate layers. Their WebP exports use cwebp quality 94, method 5 and sharp YUV at original dimensions. Inland and landing artwork is 1672 × 941. Coast and highland panoramas are 2172 × 724. The 1920 × 1080 layout combines these assets with live typesetting, stats, controls and vector artwork.

The campaign selects one of eight paintings per landscape from local geography and learned technology. The painting represents an age and setting. It does not reconstruct the exact roads or individual buildings in a saved city. Current output, buildings, projects, population, ownership and production are taken from the player's view. The optional gallery also lets players inspect art from later ages without revealing campaign information. The two hosts verify all 25 assets at build time. Browsers request individual files when displayed and can reuse immutable, versioned responses.

## Earth map in 1.1

The original, editable art by OpenDynasty contributors in [skyline.ts](../src/earth/skyline.ts), [atmosphere.ts](../src/earth/atmosphere.ts), [rural.ts](../src/earth/rural.ts) and [corridors.ts](../src/earth/corridors.ts) uses CC BY-SA 4.0. Code uses AGPL-3.0-only. Canvas draws these layers directly at play resolution. The study also reuses the project’s existing atlas crops and ward masters.

| Local discovery milestone | Buildings and activity to look for |
| --- | --- |
| First settlements | Tents around a fire and a house from the founding culture |
| Ancient world | A permanent center, lanes and stone, tile, adobe, timber or stepped houses |
| Medieval age | A regional belfry or stepped tower |
| Renaissance | A copper dome, ribs and a gilt lantern |
| Industrial age | A monitor roof, twin smokestacks, farm silos and terraced quarries |
| Modern age | Stepped office towers, a rooftop mast and quarry trucks |
| Information age | Glass facades, communications equipment and solar arrays beside crops |
| Interplanetary age | A biosphere, gantry, launch vehicle and beacon |

The latest known [discovery](../src/earth/ages.ts) determines the owner’s architecture. Rival cities use the six public eras. Captures retain the founder’s style. The visible rocket represents an age landmark. Check the project and victory screens for actual mission status.

The map draws freight services on the connected part of a factory’s district. A lit market and a landing strip mark qualifying local power and science services. Shoreline checks can suppress a runway on a cramped island. Exchange arcs need both endpoints in the player’s view. They indicate agreements and do not prescribe movement.

Day and night is optional. Its three-minute clock belongs to each viewer. A strategic view suspends ambient animation. Reduced motion keeps a static lighting phase, smoke and cascades. Traffic and drifting shadows stop. With daylight fixed, smoke, moving clouds and highland water still respond to motion settings. Projected water must support five continuous channel samples for a cascade.

### Graphics and loading

| Setting | Main canvas limit | Ground detail | Weather and cache |
| --- | --- | --- | --- |
| Low | 1× and 2.07 megapixels | Single-density forests and terrain | No moving water sheen or cloud shadows. A 12 MiB terrain history expands as needed for visible tiles. |
| Auto | 2× and 4.5 megapixels | 2×, with 3× close-ups on dense screens when the viewport fits | High-density screens reuse the wind and swell layer between frames. Small viewports target 44 MiB of terrain history. |
| Ultra | 2–3× before the 8.29 megapixel limit | 3× regional and close terrain where the viewport fits | Full-resolution wind and swell. Best suited to hardware acceleration. |

All modes retain the overview tier, shoreline projection, visibility checks and the shared terrain ceiling of about 166 MiB. The ceiling counts patch pixels and depth arrays. It excludes screen canvases, temporary layers, textures, decoded images, paths and driver allocations. The map initially requests six WebP sheets totaling 5,007,906 bytes. The six other unit pages add 3,605,508 bytes as needed. Portraits elsewhere in the interface can request those same pages separately.

### Reproducing the developed harbor study

[map-benchmark.mjs](../tests/map-benchmark.mjs) stages a 12-resident Turku at seed 17 with modern industry, roads, an airport and interplanetary architecture. It edits an in-memory projected view and never writes a game save. The optional fourth argument saves a PNG of the actual map at night to a new file. Timing starts after the six opening sheets decode. Run from the repository root using Node 24 and the optional Canvas adapter in a temporary directory.

```sh
adapter=$(mktemp -d)
npm install --prefix "$adapter" --no-save @napi-rs/canvas@0.1.100
NODE_PATH="$adapter/node_modules" node tests/map-benchmark.mjs desktop auto 2 "$adapter/harbor.png"
NODE_PATH="$adapter/node_modules" node tests/map-benchmark.mjs phone low 2
```

One run with Node 24.22.3 and device pixel ratio 2, using the default camera at 390 × 844 and 1485 × 1012 CSS pixels. Cold and warm times include a central pixel readback. A warm draw invalidates the static background without moving the camera. Each warm draw reused every relief patch. Idle is the median of 15 animated night draws, 200 simulated milliseconds apart.

| View | Setting | Screen raster | Terrain MiB | Cold ms | Warm ms | Idle ms |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Phone | Low | 390 × 844 | 5.95 | 423 | 15 | 4 |
| Phone | Auto | 780 × 1688 | 20.60 | 465 | 57 | 33 |
| Phone | Ultra | 780 × 1688 | 45.01 | 568 | 100 | 72 |
| Desktop | Low | 1485 × 1012 | 3.05 | 333 | 49 | 17 |
| Desktop | Auto | 2570 × 1751 | 22.58 | 542 | 169 | 104 |
| Desktop | Ultra | 2970 × 2024 | 22.58 | 652 | 285 | 240 |

These software-canvas timings show the cost of the settings in a repeatable scene. Actual browsers and phones still need hardware testing. Cold terrain generation remains a visible pause, and Ultra can be expensive in software rendering.
