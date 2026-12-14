# OpenDynasty music and sound

Select **Play all** to hear three original pieces in sequence, or pick a title to repeat just that one. Each score spans 96 measures and has six arrangements that follow the era. A complete rotation lasts about 14 to 15 minutes. Switching pieces fades the outgoing music while keeping map sounds and notifications in place.

| Score | What to listen for | Source |
| --- | --- | --- |
| Crown of the Sun | A horn call in D minor over short bow strokes and tuned kettle drums. In the 12/8 finale the choir and high strings take the theme into D major. | [Processional](../src/earth/crowns.ts) |
| Tides of Time | The original flute and harp theme returns on horn. Low strings now answer the choir. Short bows and timpani support the final climb. | [Suite and playlist](../src/earth/music.ts) |
| Atlas of Stars | A nocturne in three for soft piano, ringing glass and strings. The pulse shifts into two groups of three under the high melody, then returns to a waltz. | [Nocturne](../src/earth/stars.ts) |

The browser synthesizes instrument samples locally at 48 kHz on first use and caches them for the life of the Web Audio context. There are no soundfonts, third-party recordings or streaming services.

## Arranging the score

Edit shared chord voicings in [orchestra.ts](../src/earth/orchestra.ts). Each measure starts with a chord name, followed by alternating MIDI pitches and lengths in eighth notes. Zero means a rest. Each bar contains twelve eighth notes for Crown, eight for Tides and six for Stars. Repeated phrases vary by soloist, tempo and dynamics. The scheduler uses the audio clock to place notes. Changes to the game era affect the next unscheduled measure.

For example, Tides changes as follows.

| Era index | Arrangement |
| --- | --- |
| 0 | Orchestral strings, flute and harp with lute and percussion in the faster passages |
| 1 | Lute answers the harp on more offbeats |
| 2 | Choir supports the traveling theme and upper strings fill the quiet measures |
| 3 | More frequent drum accents and brush strokes accompany the fastest tempo |
| 4 | High celesta doubles long melody notes |
| 5 | The pulse recedes, the tempo eases and the celesta adds a second line |

[Instrument designs](../src/earth/instruments.ts) include body and vowel resonances, bow and breath noise, plucked string decay, tuned drums, inharmonic piano strings and glass tones. Each section player has independent tuning and vibrato. Harmonics move together as the pitch changes. Sustained parts loop continuously. A struck or plucked note fades naturally. The player transposes nearby samples, shapes each sustained note's attack and brightness, adds vibrato to the flute and places the sections across a stereo stage. Music and effects feed a shared hall. Outdoor ambience goes directly to the final compressor.

## Listening to the map

The selected hex sets the listening position. Call `setLocation(view, tile)` after a selection or game update, and `setLocation()` when leaving the map. This also updates the score's era. The [environment mixer](../src/earth/ambience.ts) checks explored terrain and visible cities up to two hexes away. Unexplored terrain and hidden settlements add no sound.

| Setting | What to listen for |
| --- | --- |
| Forest, jungle and open country | Rustling leaves near trees, trills and lower birdsong, and crickets in warmer regions |
| Desert, mountain and frozen ground | Exposed wind with fewer calls, falling silent over ice except for wind and nearby water |
| Rivers and shores | Rippling currents, breaking surf and intermittent gulls |
| Early settlements | Crackling hearths, workshop knocks, voices and passing carts, growing busier with population and markets |
| Industrial cities | Rhythmic machinery, louder at factories, and passing traffic |
| Information and interplanetary cities | Traffic moving across the stereo field and occasional distant aircraft |

Each layer fades independently as the listener moves. The [sound generator](../src/earth/fieldrecordings.ts) builds 24 kHz samples on demand. Overlapping wind, crowd and water recordings sustain the scene. The scheduler leaves gaps between individual calls and passing vehicles. The mixer uses the same audio clock as the score and keeps running with the music fader at zero.

## Units and movement

The [movement sounds](../src/earth/movementfx.ts) include footsteps, marching ranks, hoofbeats, carts, engines, water wakes and flybys. Marching combines staggered boot strikes, shifting gravel, clothing and rattling gear. The stereo pan follows travel direction, including across the map seam. Each group alternates between three variations and changes playback speed slightly on each move.

Call `move(previousUnit, destinationTile)` after a confirmed move. The [movement check](../src/earth/duty.ts) picks a single unit if several complete orders together. Stationary orders, new recruits and rival movement produce no footsteps. A short two-part horn call announces new recruits once per batch. If a discovery arrives at the same time its chime sounds first.

## Combat feedback

Call `play('battle')` for an outgoing engagement, `play('defend')` when a rival attacks the player, or `play('capture')` for a city taken by the player. A clash and low impact mark an engagement. A double alarm bell announces an incoming attack, and rising horns mark a capture. Play the combat cue before `turn` or `research` when events arrive together. The scheduler leaves a short gap so an attack during a rival's turn remains audible.

## Playback and checks

Use a single [Soundscape](../src/earth/audio.ts) per page. Call `setEnabled(true)` from a user gesture and `resume()` on interaction after an interruption. The next measure picks up a change of era. The independent faders `setMusicVolume(level)`, `setEffectsVolume(level)` and `setAmbienceVolume(level)` accept values from 0 to 1, even before audio starts. They default to 0.75, 0.8 and 0.62 respectively.

Open **Music and sound** to preview a sample. **Nature** plays leaves and birdsong at the ambient volume. **March** and **Recruit** use the effects volume. Switching samples fades the previous preview. These buttons leave the map position, orders and game notifications untouched.

Call `play(cue)` once per relevant event. In addition to combat, the player supports `join`, `select`, `move`, `turn`, `found`, `build`, `research`, `recruit` and `victory`. Selection and movement use short, rate-limited sounds. The scheduler uses the audio clock and a short lookahead. Audio randomness stays independent of campaign state.

Muting with `setEnabled(false)` or hiding the tab fades the mix and suspends the audio context. The score resumes when the page is visible and sound is enabled. Call `dispose()` on permanent teardown to release the audio context and listeners.

Run `node --test tests/audio*.test.mts tests/fx.test.mts` to check arrangements, environmental layers, generated samples, movement, combat timing, faders and the audio lifecycle. For a listening check, turn down the music, move an explorer and then move a warrior. Compare the individual footsteps with marching ranks. Fund a new unit and listen for the horn call at the next harvest. Mute effects and switch between a coastal hex and a city. Listen for the change in ambience over the next two seconds. Switch tabs during playback and return. Audio should resume without a burst of overdue notes.

## Credits

“Crown of the Sun”, “Tides of Time”, “Atlas of Stars” and sound designs © OpenDynasty contributors, 2026. Original compositions and procedural instrument designs created for OpenDynasty with Codex. The score and generated audio are released under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The synthesis and playback code is licensed under [AGPL-3.0-only](../LICENSE.md).
