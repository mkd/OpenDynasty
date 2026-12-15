# Playing with the keyboard, larger text or Spanish

Open **OpenDynasty menu** in the lobby or **Game menu** in a campaign. Under **Language and accessibility** choose **English** or **Español**. In Spanish, return via **Menú del juego → Idioma y accesibilidad**. A change applies immediately. It leaves the room, turn, city names, pending founding name and orders intact. These settings are saved per browser. Private sessions may forget them.

## Map keys

Use Tab and Enter to choose your civilization and begin. Press **M** to focus the map at your selection. The inspector lists all six neighboring directions. It announces the cursor coordinates, terrain, known resources, visible occupants, cost and available action. A reason replaces the action when movement is unavailable. The cursor does not move your unit until you confirm.

| Key | Action |
| --- | --- |
| Q and W | Northwest and northeast |
| A and D | West and east |
| Z and X | Southwest and southeast |
| Shift + arrow | Pan by three hexes |
| Home | Return to your selection |
| G | Toggle travel preview for the selected unit |
| Enter | Confirm the displayed action, including a planned route |
| Escape | Cancel route preview, then leave map keys |
| Tab from the map | Move focus into the inspector controls |
| U and N | Review units awaiting orders or select the next one |
| F | Found a city with the selected settler |
| R | Open the research tree |
| I | Open the Empire directory and private timeline |
| E | End the turn |

For a keyboard opening, found with **F**, close the city, then press **U** and select an explorer. Press **M**, then **G**. Choose a destination with the direction keys. Review the distance and estimated travel time. **Enter** sends the order through the same command path as a pointer selection. In research, use the discovery selector and **Set research goal**. Shortcuts stay inactive inside dialogs and name fields.

## Display and captions

- Text scale ranges from 100% to 200% in reading panels and controls. The map has independent zoom controls. On narrow screens the council tabs scroll horizontally.
- Large targets increase button and selector height to at least 44 CSS pixels. High contrast emphasizes outlines, selected controls and faction crests.
- Reduce motion disables panel transitions, the lobby globe transition and map travel effects. The system preference also applies.
- **Event captions** work while muted. **Keep captions on screen** leaves the next caption visible until dismissed, replaced by another event or the world closes. Chronicle retains the underlying reports. A reload restores the saved reports without replaying presentation effects.

## Calendar and campaign pace

The command bar shows your turn and current era. **Game menu → Show calendar years** adds a secondary date by default. Switch it off for turn numbers alone in the header, city forecasts, research, timeline and save list. Existing save names remain unchanged. The preference is local to your browser.

The alternate-history calendar starts at 10,000 BC. In 1.1 the scale narrows as the centuries pass. Turn 30 is 300 BC, turn 31 is 1 AD and turn 51 is 1700 AD. From turn 101 (2020 AD), each turn advances one year. Forecasts include any change in scale between the current turn and the end of an order. Switching the display leaves harvests, discovery costs and victory conditions intact.

The scripted comparison in `tests/calendar.test.mts` founds one Finnish city against one Normal rival, then repeatedly ends the turn. With the revised starting positions and belief choices at `cbc5244`, both calendar modes took 163 end-turn orders on Earth and 162 in Living Frontiers on seed 17. Each pair finished with identical game state. These are counts of orders under one opening strategy. Human play time depends on choices, setup and opponents.

## Language support

In 1.1 you can start a guest session, use an account, host a timed world, read the field guide and play in Spanish. The language setting also covers production requirements, resource yields, upgrade comparisons, map tooltips, the nature guide and event captions. A player can read the same multiplayer report in Spanish while a friend sees it in English.

The client translates authored terms. Account names, custom save and city names, player-named traditions and plans remain literal. If you call your capital **Library**, a completion report can read **Library completó Biblioteca**. The language choice never changes the order sent to the server.

New reports carry stable keys, named parameters and English fallback text. Older text-only reports, unknown keys and unrecognized server messages retain their original wording. Older worlds also keep their existing tradition names. The client cannot reliably distinguish a default name from a player's choice in those saves.

The [glossary](../src/earth/es.ts), [notices](../src/earth/notices-es.ts), [report templates](../src/earth/messages.ts) and [language helpers](../src/earth/i18n.ts) support the two languages. Escape free text when inserting it into HTML.

## Checks

Run `node --test tests/calendar.test.mts tests/hex-cursor.test.mts tests/language.test.mts tests/locales.test.mts tests/lobby.test.mts tests/audio-milestones.test.mts` and `npm run test:browser -- tests/accessibility.spec.ts tests/spanish.spec.ts`. Browser scenarios use an enlarged 960 × 540 CSS viewport with a 2× raster, approximating the space available on a 1080p screen at 200% browser zoom, and a 390 × 844 phone viewport. The checks include a 31-character city name. Real screen reader pronunciation, OS zoom and touch comfort also need human verification.
