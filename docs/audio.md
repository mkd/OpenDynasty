# Tides of Time

The original OpenDynasty score is a 96-measure suite. One cycle lasts between 5 minutes and 5 minutes 25 seconds, depending on the era. A solo flute opens in D minor. The motif returns on the horn before a faster crossing with plucked strings, frame drum and brushes. A quiet harp interlude and a wordless choir precede the last climb. The horn brings the theme back down to the opening register.

The score and sound effects use Web Audio. All instrument samples are synthesized locally on first use and cached for the life of the audio context. The game downloads no soundfonts, recordings or streamed music.

## Arranging the score

Edit the voicings, melodies and orchestration in [music.ts](../src/earth/music.ts). Each measure starts with a chord name, followed by alternating MIDI pitches and lengths in eighth notes. A pitch of zero means a rest. Each measure has eight eighth notes. Repeated phrases can have different soloists, tempi, dynamics and accompaniment.

| Era index | Arrangement |
| --- | --- |
| 0 | Orchestral strings, flute and harp with lute and percussion in the faster passages |
| 1 | Lute answers the harp on more offbeats |
| 2 | Choir supports the traveling theme and upper strings fill the quiet measures |
| 3 | More frequent drum accents and brush strokes accompany the fastest tempo |
| 4 | High celesta doubles long melody notes |
| 5 | The pulse recedes, the tempo eases and the celesta adds a second line |

[Instrument designs](../src/earth/instruments.ts) define detuned ensemble voices, body and vowel resonances, bow and breath noise, plucked string decay, inharmonic bell tones and percussion. The player transposes nearby samples, shapes each sustained note's attack and brightness, adds vibrato to the flute and places the sections across a stereo stage. Music and effects feed a shared hall. Outdoor ambience goes directly to the final compressor.

## Listening to the map

The selected hex sets the listening position. Call `setLocation(view, tile)` after a selection or game update, and `setLocation()` when leaving the map. This also updates the score's era. The [environment mixer](../src/earth/ambience.ts) checks explored terrain and visible cities up to two hexes away. Unexplored terrain and hidden settlements add no sound.

| Setting | What to listen for |
| --- | --- |
| Forest, jungle and open country | Breezes and short birdsong phrases that vary in pitch and spacing |
| Desert, mountain and frozen ground | Exposed wind with fewer calls, falling silent over ice except for wind and nearby water |
| Rivers and shores | Rippling currents, breaking surf and intermittent gulls |
| Early settlements | Voices and passing carts, growing busier with population and markets |
| Industrial cities | Rhythmic machinery, louder at factories, and passing traffic |
| Information and interplanetary cities | Traffic moving across the stereo field and occasional distant aircraft |

Each layer fades independently as the listener moves. The [sound generator](../src/earth/fieldrecordings.ts) builds 24 kHz samples on demand. Overlapping wind, crowd and water recordings sustain the scene. The scheduler leaves gaps between individual calls and passing vehicles. The mixer uses the same audio clock as the score and keeps running with the music fader at zero.

## Combat feedback

Call `play('battle')` for an outgoing engagement, `play('defend')` when a rival attacks the player, or `play('capture')` for a city taken by the player. A clash and low impact mark an engagement. A double alarm bell announces an incoming attack, and rising horns mark a capture. Play the combat cue before `turn` or `research` when events arrive together. The scheduler leaves a short gap so an attack during a rival's turn remains audible.

## Playback and checks

Use a single [Soundscape](../src/earth/audio.ts) per page. Call `setEnabled(true)` from a user gesture. The next measure picks up a change of era. The independent faders `setMusicVolume(level)`, `setEffectsVolume(level)` and `setAmbienceVolume(level)` accept values from 0 to 1, even before audio starts. They default to 0.75, 0.8 and 0.62 respectively.

Call `play(cue)` once per relevant event. In addition to combat, the player supports `join`, `select`, `move`, `turn`, `found`, `build`, `research` and `victory`. Selection and movement use short, rate-limited sounds. The scheduler uses the audio clock and a short lookahead. Audio randomness stays independent of campaign state.

Muting with `setEnabled(false)` or hiding the tab fades the mix and suspends the audio context. The score resumes when the page is visible and sound is enabled. Call `dispose()` on permanent teardown to release the audio context and listeners.

Run `node --experimental-strip-types --test tests/audio*.test.mts` to check arrangements, environmental layers, generated samples, combat timing, faders and the audio lifecycle. For a listening check, turn down the music and select a unit, move it and found a city. Listen for a pluck, two soft footfalls and a rising chord. Mute effects and switch between a coastal hex and a city. Listen for the change in ambience over the next two seconds. Switch tabs during playback and return. Audio should resume without a burst of overdue notes.

## Credits

“Tides of Time” and sound designs © OpenDynasty contributors, 2026. Original composition and procedural instrument designs created for OpenDynasty with Codex. The score and generated audio are released under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The synthesis and playback code is licensed under [AGPL-3.0-only](../LICENSE.md).
