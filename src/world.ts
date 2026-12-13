// SPDX-License-Identifier: AGPL-3.0-only
// Pointy-topped hexes, odd rows shifted east. The camera compresses the vertical axis.
export const W = 100, H = 94, STEP = H * .75
const terrain = {
  '~': 'sea',
  f: 'forest',
  '.': 'grass',
  '^': 'mountain',
  h: 'hill',
  m: 'marsh',
  s: 'sand',
  r: 'river',
} as const
const rows = [
  'f.hff^^^h^r^^^^^',
  'ffhfhhff^rrh^^^f',
  'fff.f..ffhrhhhhh',
  'ff..f.f.rrhhhhhf',
  'fff...frr..hhhff',
  'fh..frr..ff..fff',
  'hhffrr.f...f...f',
  's.sr....ff.....f',
  '~~~~s.s.mmf...ff',
  '~~~~~~ss..f..ffh',
  '~~~~~~~~s..fffff',
  '~~~~~~~~~~sfffff',
] as const
// The headland on the east bank of the estuary.
export type Kind = (typeof terrain)[keyof typeof terrain]
export type Point = { x: number; y: number }
export type Tile = Point & { col: number; row: number; kind: Kind }
export const tiles: readonly Tile[] = rows.flatMap((line, row) =>
  [...line].map((c, col) => ({
    row,
    col,
    x: (col + .5 + (row % 2) * .5) * W,
    y: row * STEP + H / 2,
    kind: terrain[c as keyof typeof terrain],
  }))
)
export function tileAt(col: number, row: number): Tile {
  const tile = tiles[row * 16 + col]
  if (!tile || tile.col !== col || tile.row !== row) throw new RangeError('Outside the valley')
  return tile
}
export const sites = [
  {
    tile: tileAt(5, 7),
    name: 'Reedhaven',
    type: 'River mouth',
    benefit: 'Two grain per turn',
    early: 'Rich silt feeds the delta. Build a landing to send the harvest upriver.',
    late: 'Traders unload grain beside a stone quay. The market follows the curve of the shoreline.',
  },
  {
    tile: tileAt(11, 3),
    name: 'Highgate',
    type: 'Mountain pass',
    benefit: 'Controls the crossing',
    early:
      'An old road passes between two ridges. The heights command the river, but farmland is scarce.',
    late:
      'A gatehouse watches over the trade road. The settlement here controls passage through the hills.',
  },
  {
    tile: tileAt(12, 7),
    name: 'Alder',
    type: 'Independent town',
    benefit: 'Winter charter',
    early:
      'Alder needs twelve grain before the first frost. Its council will join the strongest supplier.',
    late: 'A mill rises above the fields. Roads now bring grain from the coast and the pass.',
  },
]
export const features: Record<Kind, [string, string]> = {
  river: ['Alder River', 'Barges can follow this current between the valley and the delta.'],
  forest: ['Woodland', 'Sheltered groves hide the ground beyond the tree line.'],
  hill: ['Foothills', 'A high vantage point over the surrounding valley.'],
  grass: ['Meadow', 'Open ground suitable for crops, roads and new homes.'],
  marsh: ['Tidal marsh', 'A deep channel runs between the reeds. A ferry could avoid the gate.'],
  sea: ['Open sea', 'Deep water beyond the sheltered mouth of the river.'],
  sand: ['Shallows', 'A narrow margin of sand and stone, exposed at low tide.'],
  mountain: ['Mountain ridge', 'Steep, broken rock separates the valleys. Look for the pass.'],
}
export const bounds = { width: 16.5 * W, height: 11 * STEP + H }
// Match the exact polygon used for the grid, including the triangular row overlaps.
export function pick({ x, y }: Point): Tile | undefined {
  return tiles.find((tile) => {
    const dx = Math.abs(x - tile.x) / W, dy = Math.abs(y - tile.y) / H
    return dx <= .5 && dy + dx * .5 <= .5
  })
}
export const corners: readonly [number, number][] = [
  [0, -H / 2],
  [W / 2, -H / 4],
  [W / 2, H / 4],
  [0, H / 2],
  [-W / 2, H / 4],
  [-W / 2, -H / 4],
]
