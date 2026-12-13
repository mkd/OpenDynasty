# Under One Sky

The original OpenDynasty score and effects are synthesized in the browser. The editable source is [audio.ts](../src/earth/audio.ts). No samples, soundfonts or streamed tracks are required.

The score is a sixteen-measure piece in D Dorian. The opening phrase rises from D through E to A and returns to the river theme. During the first half of each alternate cycle, the melody rests and a quieter plucked line takes its place. The same phrase changes color as the civilization advances.

| Era index | Arrangement |
| --- | --- |
| 0 | A reed melody over two sustained voices and a low pulse |
| 1 | Plucked strings join the melody |
| 2 | A third bowed voice fills in the harmony |
| 3 | A second drum accent and soft brushes mark the offbeats |
| 4 | Bell tones pick up the melody above a faster pulse |
| 5 | The pulse falls away and the bells open into a slower, high register |

## Integration

Use a single `Soundscape` per page. Call `setEnabled(true)` from the player's sound button, then `setEra(index)` as research advances. The scheduler uses the audio clock and queues notes slightly ahead of playback. Main-thread delays pause the phrase without triggering a burst of missed notes.

Call `play(cue)` once per relevant event. Supported cues are `join`, `select`, `move`, `turn`, `found`, `build`, `research`, `battle` and `victory`. Selection and movement use short, rate-limited sounds. Founding, research and victory use distinct motifs. Audio uses its own noise generator and never consumes game randomness.

Muting with `setEnabled(false)` or hiding the tab fades the mix and suspends the audio context. Revealing the page resumes the score only while sound is enabled. Call `dispose()` on permanent teardown to release the audio context and listeners.

## Listening check

1. Open a fresh page. Confirm the game stays silent until the sound button is pressed.
2. Select a unit repeatedly, move it and found a city. Listen for a short pluck, two soft footfalls and a rising chord.
3. Switch tabs during the score, return and mute. Check the mix fades without a burst of notes and remains muted when revisiting the tab.
4. Compare the early and final instrumentation. Check that the quieter passages leave room for cues.

## Credits

“Under One Sky” and all sound designs © OpenDynasty contributors, 2026. Released under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The synthesis and playback code is licensed under [AGPL-3.0-only](../LICENSE.md).
