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
| E | End the turn |

For a keyboard opening, found with **F**, close the city, then press **U** and select an explorer. Press **M**, then **G**. Choose a destination with the direction keys. Review the distance and estimated travel time. **Enter** sends the order through the same command path as a pointer selection. In research, use the discovery selector and **Set research goal**. Shortcuts stay inactive inside dialogs and name fields.

## Display and captions

- Text scale ranges from 100% to 200% in reading panels and controls. The map has independent zoom controls. On narrow screens the council tabs scroll horizontally.
- Large targets increase button and selector height to at least 44 CSS pixels. High contrast emphasizes outlines, selected controls and faction crests.
- Reduce motion disables panel transitions, the lobby globe transition and map travel effects. The system preference also applies.
- **Event captions** work while muted. **Keep captions on screen** leaves the next caption visible until dismissed, replaced by another event or the world closes. Chronicle retains the underlying reports. A reload restores the saved reports without replaying presentation effects.

## Language support

New reports carry stable keys, named parameters and English fallback text. Display translations are applied to authored terms only. User names and city names stay literal, and HTML views must escape them at the rendering boundary. Older text-only events and unknown keys show their original text. Server-side orders and saved game rules are language-independent.

The Spanish interface covers the primary opening, navigation, unit orders, cities, research, accessible controls and common reports. Some supplementary help, advanced tooltips, multiplayer or account messages and nested explanations still use English. The working glossary is in [es.ts](../src/earth/es.ts), report templates in [messages.ts](../src/earth/messages.ts) and language helpers in [i18n.ts](../src/earth/i18n.ts).

## Checks

Run `node --test tests/hex-cursor.test.mts tests/language.test.mts tests/audio-milestones.test.mts` and `npm run test:browser -- tests/accessibility.spec.ts`. Browser scenarios use an enlarged 960 × 540 CSS viewport with a 2× raster, approximating the space available on a 1080p screen at 200% browser zoom, and a 390 × 844 phone viewport. The checks include a 31-character city name. Real screen reader pronunciation, OS zoom and touch comfort also need human verification.
