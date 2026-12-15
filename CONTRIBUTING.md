# Contributing to OpenDynasty

You can start by reproducing a turn, editing an illustration, recording a sound comparison or improving a translated instruction. Work in a Git checkout. Use Node.js 24.15 or later and npm. Run commands from the repository root.

## Set up local play

```sh
git clone https://github.com/mkd/OpenDynasty.git
cd OpenDynasty
npm ci
npm test
npm run build
npm start
```

Open [the local game](http://127.0.0.1:8080/) and stop the server with Ctrl+C. To keep test saves separate, use `OD_DATA_DIR="$(mktemp -d)" npm start` in a POSIX shell in place of the last command. The directory must be outside `dist`. Rebuild after client changes. `npm run build` includes the TypeScript check.

For browser changes, the Playwright suite builds its own client and uses port 5182. Install its two browsers on the development machine, then run the checks.

```sh
npx playwright install chromium webkit
npm run test:browser
```

## Reproduce a turn

1. Open **Solo**, choose **Suomi** and **Living Frontiers**, and use Normal difficulty with one AI. Keep seed 17.
2. On turn 1, use the settler at Harbor and choose **Found city**. The first city should be Turku.
3. For the other opening, start the same setup, choose **Walk inland**, and end turns until the settler reaches Inland and can act. You should still have a settler. Choose **Found city** to settle there.

The following [regression test](tests/frontier.test.mts) checks both sites, the crossing, a saved position and the opponent’s visibility on that opening.

```sh
node --test --test-name-pattern="public sites are reproducible" tests/frontier.test.mts
```

When tracking a reported issue, first match the game version, map, seed, civilization, seat count, difficulty and turn. Replay the orders in sequence, including automation and reloads. A seed recreates terrain, while the order history determines the position. For older saves, keep the original rules and map revisions when making a test fixture. See [Living Frontiers](docs/frontier.md) and [generated worlds](docs/newworld.md).

Open the game menu to find the version at the bottom and the generated map seed near the top. In a checkout, `git rev-parse --short HEAD` also identifies the build’s source revision. Use the [gameplay report](.github/ISSUE_TEMPLATE/gameplay.md) or [presentation report](.github/ISSUE_TEMPLATE/presentation.md). Crop out room codes, invite links and account names. Keep session details, databases and private saves out of public reports.

## Rebuild an illustration and a cue

With Node alone, run the [example exporter](docs/export-examples.mjs). It prints a temporary directory followed by the files’ SHA-256 digests. To choose the location, pass a new directory name as the final argument. An existing directory is left untouched.

```sh
node docs/export-examples.mjs
node --test tests/contribution.test.mts tests/wards.test.mts tests/fx.test.mts
```

| Output | How to check it | Editable source |
| --- | --- | --- |
| `market.svg` | Open at 640 × 800 and inspect the awning, counter and shadow as separate paths. | [Ward paths](src/earth/wards.ts) |
| `march.wav` | Listen for staggered footfalls. This is the first synthesized march take, 19,920 mono samples at 24 kHz, lasting 0.83 seconds. | [Movement synthesis](src/earth/movementfx.ts) and [gain and fades](src/earth/fieldrecordings.ts) |
| `CREDITS.txt` | Keep the attribution, source and license alongside shared exports. | [Example credit](docs/export-examples.mjs) |

The tests rebuild both files twice, compare the SVG to the game’s layer data and check each PCM sample against the game’s generated cue. For an illustration change, compare the same city before and after the edit at near, regional and strategic zoom. For a cue change, compare the exported waveform with the in-game **March** preview. Once stereo samples load, playback can use the separate recorded bank. The [art guide](docs/art.md) covers layer order and camera checks. The [audio guide](docs/audio.md) includes the stereo bank sources, attribution and optional download and rebuild procedure.

## Submit a change

- Keep each commit focused. Describe the affected player action, how to reproduce it and which checks you ran. Add a regression test when behavior changes.
- For rules or saves, compare a new game with a restored position. Keep hidden state out of other seats’ views.
- For the interface, compare keyboard and pointer input on a narrow screen and a desktop. Include the language and display settings with matched screenshots. For sound, include a caption or description of the audible difference.
- Follow the [project licenses and attribution instructions](LICENSE.md). Original software uses AGPL-3.0-only. Original artwork, music, sound, writing and documentation use CC BY-SA 4.0. Retain any separate upstream terms and notices.
- For creative work, supply editable masters, runtime exports, the exact rebuild command, author, source, permission or license, and a summary of changes. Identify generated material and explain how it was produced. Flag uncertain permissions before submitting assets.
