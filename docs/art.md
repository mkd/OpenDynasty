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

The art gallery’s controls and crest are original inline SVG in `atlas.html`. The low-poly comparison is authored procedurally in `src/study.ts`. The interface uses locally installed system typefaces. No fonts, recorded audio, external textures or third-party game content are bundled.

## Campaign artwork

The selection screen uses Living Antiquity as a backdrop. The globe projects the same tiles as the game. The playable landscape draws from the [geography model](geography.md), [procedural relief](../src/earth/relief.ts), [river channels](../src/earth/channels.ts), [wind and vegetation](../src/earth/woodland.ts) and [water lighting](../src/earth/paint.ts). A [depth-buffered software renderer](../src/earth/modelmesh.ts) draws [articulated figures](../src/earth/people.ts), [mounts, wagons and ships](../src/earth/transport.ts) and [settlements](../src/earth/settlement.ts). The terrain uses a fixed camera with shaded relief. You can rotate an individual formation in **3D view**. The crest and interface glyphs are editable SVG in [index.html](../index.html) and [icons.ts](../src/earth/icons.ts). The [score and effects](audio.md) are synthesized from original compositions.

The provisional city silhouettes follow the founder across conquests. Colors and labels track the current owner. The Merchant Quay image remains a reference for future port artwork. Each family still requires comparison of three options before production.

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

The map camera stays at a fixed angle. Tactical uses [illustrations](../src/earth/figures.ts) at rest. Cinematic switches from portraits to 3D figures when a hex reaches 195 CSS pixels wide. Sculpted uses the procedural meshes continuously. The [pose controller](../src/earth/modelpose.ts) varies head, arm and stance movements by order. Sentries look around, defenders brace and workers lean into their tasks. Reduced motion keeps a static pose. Moving and rotating figures always use the mesh renderer, so some costumes, vehicles and poses differ between the close portrait and its animated counterpart. Fish on the map are independently drawn [animated schools](../src/earth/shoals.ts). The water mask keeps them off the beach. The still fish illustration is used in the interface.

The [nature guide](../src/earth/natureguide.ts) uses the same art as the map. The [humpback and dolphin models](../src/earth/cetaceans.ts) surface and dive through the water. Schools of sardines, yellowfin tuna, butterflyfish, salmon and lake perch each have their own silhouettes and motion. Reduced motion freezes the water and its inhabitants in a visible pose. The land mammals and new trees are still illustrations. The [habitats](../src/earth/habitats.ts) and [tree distributions](../src/earth/woodland.ts) approximate regional ranges for play.

Open **Map style** to compare presentations. Formation count is an independent setting. All of these assets remain studies pending separate comparisons for each family.
