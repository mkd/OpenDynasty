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
