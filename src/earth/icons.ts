// SPDX-License-Identifier: AGPL-3.0-only
// Original 24-unit interface glyphs. Artwork CC BY-SA 4.0.
const paths = {
  layers:'M2 8l10-5 10 5-10 5Z M2 12l10 5 10-5M2 16l10 5 10-5',
  globe:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M3 12h18 M12 3q-8 9 0 18 8-9 0-18Z M5 7q7 3 14 0 M5 17q7-3 14 0',
  shuffle:'M3 6h3c5 0 6 12 11 12h4m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q1-3 4-3h3m-3-3 3 3-3 3',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  grain:'M4 21 20 5 M8 17Q2 16 4 10Q9 12 8 17 M12 13Q7 11 9 6Q13 7 12 13 M16 9Q12 6 14 2Q18 4 16 9 M8 17Q10 22 15 19Q14 15 8 17 M12 13Q15 17 20 14Q17 11 12 13 M16 9Q19 11 22 9Q20 6 16 9 M17 7Q16 2 22 2Q22 6 17 7',
  wood:'M7 20h10l-5-7 4 1-4-7h2L10 2 6 7h2l-5 7 5-1-5 7h4Zm3 0v2m6-17 5 8h-2l3 5h-3',
  coin:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5 4 5-4 5-4-5Z',
  lore:'M3 5q5-1 9 2 4-3 9-2v14q-5-1-9 2-4-3-9-2ZM12 7v14M6 9l3 1m6 0 3-1M6 13l3 1m6 0 3-1',
  guard:'M12 2 21 6v6q-1 6-9 10-8-4-9-10V6Zm0 4v12',
  log:'M5 5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0 0 4h12M5 5v15M9 8h6m-6 4h4',
  home:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM2 12h4m12 0h4M12 2v4m0 12v4M10 12h4m-2-2v4',
  menu:'M3 6h18M3 12h18M3 18h18',
  city:'M2 21h20M4 21V10h5v11m6 0V10h5v11M2 10l10-7 10 7H2m10-3v.2M12 17v4',
  crown:'M3 6l5 5 4-8 4 8 5-5-2 12H5ZM5 21h14',
  route:'M4 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0M8 6h9a3 3 0 1 1 0 6H7a3 3 0 0 0 0 6h9m0 0a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
  treaty:'M3 20 20 3M5 18Q1 13 4 9q5 3 1 9M12 11Q9 5 12 2q4 4 0 9M11 12q5-3 10 1-5 4-10-1M5 18q6-3 10 2-6 3-10-2',
  next:'M4 12h16m-7-7 7 7-7 7',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM2 12h2m16 0h2M12 2v2m0 16v2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  compass:'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9ZM12 8v8m-4-4h8',
  check:'m4 12 5 5L20 6',
  port:'M4 10h16l-2 6H6ZM12 3v7m0-7L5 8h7M3 19q2-2 5 0t5 0 5 0 4 0',
  tower:'M5 21h14l-2-11h2V4h-3v3h-3V4h-2v3H8V4H5v6h2Zm2-11h10M11 21v-5h2v5',
  undo:'M3 5v7h7M3 12q3-8 10-7a8 8 0 1 1-5 14',
}
export function icon(name:keyof typeof paths) {
  return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'
}
