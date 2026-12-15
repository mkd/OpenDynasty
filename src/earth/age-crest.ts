// SPDX-License-Identifier: AGPL-3.0-only
// Original engraved seals for the seven transitions, CC BY-SA 4.0.
const seals=[
  '',
  // Three fluted columns beneath a solar pediment
  'M12 43h40M15 39h34M16 23h32L32 14Z M21 27v9m4 0v-9m7 0v9m7 0v-9m4 0v9M31 19h2',
  // Crenellated keep with a banner
  'M15 43h34M19 42V29l-3-2v-7h5v4h5v-4h5v4h5v-4h5v4h5v-4h3v7l-4 2v13M28 42v-6a4 4 0 0 1 8 0v6M31 20V9l11 4-11 3M23 32v3m18-3v3',
  // A vessel crossing the horizon
  'M13 38h38l-6 7H20ZM31 37V14l9 3-9 3M27 21v13H15ZM35 22v12h13Q44 26 35 22M21 49q4-3 8 0t8 0 8 0',
  // A mill with a rising flue
  'M13 44h38M16 43V31l10-6v6l10-6v6l5-3 1-13h5l1 28M21 36h3m5 0h3m5 0h3M43 10q-3-4-10-1t-11 0',
  // Stepped architecture
  'M13 44h38M16 43V29h9v14m0-14v-7h4v-6h6v6h4v21m0-11h8v11M32 16v-6m0 16v2m0 5v2m-11 0v2m22 0v2',
  // Processor
  'M19 19h26v26H19ZM26 26h12v12H26ZM14 24h5m-5 8h5m-5 8h5m26-16h5m-5 8h5m-5 8h5M24 14v5m8-5v5m8-5v5M24 45v5m8-5v5m8-5v5',
  // Orbit and satellite
  'M47 32a15 15 0 1 1-30 0 15 15 0 1 1 30 0M18 29q-14 17-3 16t29-15q15-14 0-10M42 13h8m-4-4v8M23 26h3m8 13h4'
]
export function ageCrest(age:number) {
  const ticks=seals.map((_,i)=>'<path d="M32 2v3" transform="rotate('+45*i+' 32 32)"/>').join('')
  return '<svg class="age-crest" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+
    '<g class="age-orbit"><circle cx="32" cy="32" r="30" stroke-width=".8"/>'+ticks+'</g><path d="'+(seals[age]??'')+'"/></svg>'
}
