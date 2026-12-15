# City resources

A city can work its own hex and the six hexes touching it. Each citizen works one available resource. In a new campaign you can [set a priority or pin a deposit](city-management.md). The three-hex minimum between city centers prevents two cities from claiming the same resource.

On Earth, every starting location has fruit or deer available immediately and one resource to unlock through research. Founding Kyoto on Japan’s starting hex gives your first citizen deer. With Sailing and a second citizen, the city also gains food from the coastal fish.

On [New World](newworld.md), every starting position offers fruit and stone on neighboring hexes. The first is usable immediately and the second after Masonry. The generator places cattle, iron, horses and fish on suitable terrain within four hexes where possible. Some resources may sit across water or need a second city. Only worked resources count toward the city’s output.

| Resource | Research needed | Benefit per worked hex |
| --- | --- | --- |
| Fruit | None | +1 food |
| Deer | None | +1 food |
| Cattle | Agriculture | +1 food, +1 production |
| Fish | Sailing | +1 food |
| Stone | Masonry | +1 production, +1 defense |
| Gold | Masonry | +2 gold |
| Horses | The wheel | +1 gold, +1 defense |
| Iron | Metallurgy | +1 production, +1 defense |
| Copper | Metallurgy | +1 production, +1 gold |

## Choosing a city site

Select a settler to see what the first citizen would work. In a city, open **Local resources** to check the benefits, location and missing requirements for each hex. Fish are most common along coasts. Schools farther out to sea can be beyond the reach of any city.

By default citizens prioritize food, then production, defense and gold. Industry favors production first. For example, a size-one city with fruit and cattle starts with fruit. Researching Agriculture shifts that citizen to cattle, keeping the food and adding production. At size two, both resources contribute. A change of ownership, population or technology immediately updates the assignment.

Food, production and gold count each harvest. Workers can add farms, mines and roads separately. Resource production counts toward government bonuses and conversion into research. Each point of defense strengthens the defending unit on the city hex and adds to the +5 from walls. An empty city still needs a garrison.

## Worker improvements

Select a worker to preview each available order. A hex holds one farm, mine or road at a time. The order names any improvement it replaces and shows the net change per turn for the assigned city within two hexes. The nearest city claims the improvement, with ties going to the earlier founding turn and then the lower city ID. Earlier saves keep shared income for all cities in reach.

Each city counts up to one improvement of **each type** per citizen. A size-one city can benefit from a farm, a mine and a road at once. A second mine adds no production there until the city grows. Geometry increases each counted mine’s base production from one to two. The preview includes government bonuses and any conversion to research. Connected roads reduce movement cost even when a city has reached its limit for road income.

## Map and saved games

[Resource placement](../src/earth/resources.ts) uses fixed Earth tile IDs, terrain and a small set of balanced starting districts. The locations are designed for gameplay and approximate each biome. Version 0.6 replaces deer with fruit in parts of Africa and Oceania, preserving the same food and research requirements. Cattle and horses represent domestic stock. Version 0.7 adds nine starting districts on Earth. For a given map and version, resources stay in place across solo games, multiplayer rooms and saved worlds, regardless of which civilizations are playing. Computer settlers only score resources on explored hexes.

Both the browser and the server derive resources from the same map. Existing saves gain the new yields automatically. Loading a save preserves accumulated food, production and gold. The next harvest uses the updated yields.

## Reading the map

Hover over a hex or select it to read the side panel. Sardines, yellowfin tuna, butterflyfish, salmon and lake perch all count as Fish. A citizen working any one of these schools adds one food after Sailing. Whales, dolphins and the twelve wild land mammals in **Map style → Nature** are scenery. Deer, cattle and horses remain harvestable resources. The wildlife density setting only affects scenery.
