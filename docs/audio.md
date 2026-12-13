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

[Instrument designs](../src/earth/instruments.ts) define detuned ensemble voices, body and vowel resonances, bow and breath noise, plucked string decay, inharmonic bell tones and percussion. The player transposes nearby samples, shapes each sustained note's attack and brightness, adds vibrato to the flute and places the sections across a stereo stage. The two volume buses feed a shared hall and a compressor.

## Playback and checks

Use a single [Soundscape](../src/earth/audio.ts) per page. Call `setEnabled(true)` from a user gesture and `setEra(index)` as research advances. The next measure picks up the new arrangement. Music and effects can be adjusted independently even before audio starts. Both `setMusicVolume(level)` and `setEffectsVolume(level)` take values from 0 to 1. The defaults are 0.75 and 0.8 respectively.

Call `play(cue)` once per relevant event. Supported cues are `join`, `select`, `move`, `turn`, `found`, `build`, `research`, `battle` and `victory`. Selection and movement use short, rate-limited sounds. The scheduler uses the audio clock and a short lookahead. Audio randomness stays independent of campaign state.

Muting with `setEnabled(false)` or hiding the tab fades the mix and suspends the audio context. The score resumes when the page is visible and sound is enabled. Call `dispose()` on permanent teardown to release the audio context and listeners.

Run `node --experimental-strip-types --test tests/audio.test.mts` to check the arrangement, generated samples, cue throttling, volume controls and audio lifecycle. For a listening check, turn down the music and select a unit, move it and found a city. Listen for a pluck, two soft footfalls and a rising chord. Restore the music, mute effects and repeat. Switch tabs during playback and return. The score should resume without a burst of overdue notes.

## Credits

“Tides of Time” and sound designs © OpenDynasty contributors, 2026. Original composition and procedural instrument designs created for OpenDynasty with Codex. The score and generated audio are released under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The synthesis and playback code is licensed under [AGPL-3.0-only](../LICENSE.md).
