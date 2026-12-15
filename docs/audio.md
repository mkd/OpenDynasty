# OpenDynasty music and sound

Select **Play all** to hear three original pieces in sequence, or pick a title to repeat just that one. Each score spans 96 measures and has six arrangements that follow the era. A complete rotation lasts about 14 to 15 minutes. Switching pieces fades the outgoing music while keeping map sounds and notifications in place.

| Score | What to listen for | Source |
| --- | --- | --- |
| Crown of the Sun | A horn call in D minor over short bow strokes and tuned kettle drums. In the 12/8 finale the choir and high strings take the theme into D major. | [Processional](../src/earth/crowns.ts) |
| Tides of Time | The original flute and harp theme returns on horn. Low strings now answer the choir. Short bows and timpani support the final climb. | [Suite and playlist](../src/earth/music.ts) |
| Atlas of Stars | A nocturne in three for soft piano, ringing glass and strings. The pulse shifts into two groups of three under the high melody, then returns to a waltz. | [Nocturne](../src/earth/stars.ts) |

The optional [stereo library](#sample-sources) is served from the same host as the game. It uses no external service at playback time. The existing 48 kHz synthesizer remains available on every device. The recordings add 6.43 MB to the full distribution.

Open **Game menu → Music and sound settings** to try Nature, March, Recruit, Shore, Battle and Trade. **Stereo samples loaded** lists each collection after the browser finishes decoding it. If you try a sound before its recording loads, try again after the name appears. Music, ambience and effects have separate volume controls.

## Living Frontiers playback

With **Play all**, the frontier opens with *Tides of Time*. A specific soundtrack selection always wins. The full 96-bar piece keeps its live tempo changes, six era variations, flute and harp melody, string responses and brass. These are original arrangements played with an edited stereo sample bank. No complete orchestral performance was recorded for the game.

At a visible settlement or in its immediate surroundings, the harmony and percussion join the lead line. In open country the pulse drops away and the strings recede. Both arrangements use the same timed notes, so the change takes effect on the next unscheduled measure. The music starts with synthesis while the orchestra file loads. The same bar boundary governs the switch to samples. Parts outside the sampled pitch range and the remaining instruments stay synthesized.

Starting sound requires an intentional gesture. The browser requests the local banks only as needed. Each download and decode is attempted once per audio context. Missing files, bad durations, mono data, unsupported codecs and offline loads leave the existing synthesizer in use. Turning off music leaves effects and landscapes independent. A full stereo set occupies about 141 MiB of decoded PCM at 48 kHz, in addition to the synthesizer and playback nodes. Disposing the player releases its references and aborts pending requests.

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

Each layer fades independently as the listener moves. The [sound generator](../src/earth/fieldrecordings.ts) builds 24 kHz samples on demand. Overlapping wind, crowd and water textures sustain the scene. The stereo forest and shore replace the procedural leaves and surf after loading, overlapping by two seconds. Birds and wildlife remain independent. The scheduler leaves gaps between individual calls and passing vehicles. The mixer uses the same audio clock as the score and keeps running with the music fader at zero.

## Units and movement

The [movement sounds](../src/earth/movementfx.ts) include footsteps, marching ranks, hoofbeats, carts, engines, water wakes and flybys. Marching combines staggered boot strikes, shifting gravel, clothing and rattling gear. The stereo pan follows travel direction, including across the map seam. Each group shuffles four takes without immediately repeating one, even across a shuffle. Grass and softer surfaces use a different footfall mix from hills, exposed mountains or ice. Hoofbeats have their own gallop takes. Wheels, engines, wakes and aircraft stay procedural.

Call `move(previousUnit, destinationTile)` after a confirmed move. The [movement check](../src/earth/duty.ts) picks a single unit if several complete orders together. Stationary orders, new recruits and rival movement produce no footsteps. A short two-part horn call announces new recruits once per batch. If a discovery arrives at the same time its chime sounds first.

Trade confirmations combine coin sounds with a lute and harp response. Founding a settlement adds three hammer strokes under the fanfare. Call `setFrontier(true)` on entry and `setFrontier(false)` when leaving the scenario. Call `play('trade')` for a confirmed deal.

## Combat feedback

Call `play('battle')` for an outgoing engagement, `play('defend')` when a rival attacks the player, or `play('capture')` for a city taken by the player. Four metal clashes and four low impacts rotate independently. Urgent cues lower music by 4 dB, then release the reduction after 840 ms without changing the user’s fader. A double alarm bell announces an incoming attack, and rising horns mark a capture. Play the combat cue before `turn` or `research` when events arrive together. The scheduler leaves a short gap so an attack during a rival's turn remains audible.

## Playback and checks

Use a single [Soundscape](../src/earth/audio.ts) per page. Call `setEnabled(true)` from a user gesture and `resume()` on interaction after an interruption. The next measure picks up a change of era. The independent faders `setMusicVolume(level)`, `setEffectsVolume(level)` and `setAmbienceVolume(level)` accept values from 0 to 1, even before audio starts. They default to 0.75, 0.8 and 0.62 respectively.

Open **Music and sound** to preview a sample. **Nature** plays leaves and birdsong at the ambient volume. **March** and **Recruit** use the effects volume. Switching samples fades the previous preview. These buttons leave the map position, orders and game notifications untouched.

Call `play(cue)` once per relevant event. In addition to combat, the player supports `join`, `select`, `move`, `turn`, `found`, `build`, `research`, `recruit` and `victory`. Selection and movement use short, rate-limited sounds. The scheduler uses the audio clock and a short lookahead. Audio randomness stays independent of campaign state.

Muting with `setEnabled(false)` or hiding the tab fades the mix and suspends the audio context. The score resumes when the page is visible and sound is enabled. Call `dispose()` on permanent teardown to release the audio context and listeners.

Run `node --test tests/audio*.test.mts tests/fx.test.mts` to check arrangements, environmental layers, generated samples, movement, combat timing, faders and the audio lifecycle. For a listening check, turn down the music, move an explorer and then move a warrior. Compare the individual footsteps with marching ranks. Fund a new unit and listen for the horn call at the next harvest. Mute effects and switch between a coastal hex and a city. Listen for the change in ambience over the next two seconds. Switch tabs during playback and return. Audio should resume without a burst of overdue notes.

## Sample sources

The five MP3s in [public/audio](../public/audio) are edited stereo banks at 44.1 kHz. They contain excerpts, combinations and arrangements of the following materials. The source authors retain their original terms. No author endorses the project.

| Bank | Original credits and permissions | Processing |
| --- | --- | --- |
| tides | [VS Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e), recorded by Sam Gossner and Simon Dalzell, cut by Elan Hickler/Soundemote, [CC0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE) | Six flute, eight harp, thirteen bowed string and five horn notes. Trimmed attacks, filtered rumble, shaped levels and fades. Each slot spans five seconds. |
| keys | [VS Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) by Sam Gossner and Simon Dalzell, cut by Elan Hickler/Soundemote, [CC0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE) | Ten soft Upright Nr1 notes, two tuned timpani hits, ten spiccato cello, viola and violin notes and two low French horn notes. Trimmed, filtered and faded to four, two, one and four seconds respectively. |
| forest | [Forest Ambience](https://opengameart.org/content/forest-ambience) by TinyWorlds, [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | A 64-second bed made from the supplied 44.74-second stereo ambience. A second pass starts at 40 seconds with reversed channels and a lower pitch. |
| shore | [Alkai Beach](https://freesound.org/people/jasinski/sounds/18363/) by jasinski, four [Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves) excerpts supplied by qubodup, [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | Three independently timed series of waves at varying speed, level and stereo location, filtered and faded over 64 seconds. |
| foley | The selected gravel, gallop, wood, metal, stone and coin recordings listed below | Nine families of four one-second cues, built from edited transients, variations of speed, layering, filtering, panning and fades. |

The effect bank uses only the following clips from the published collections.

- [Gravel Footsteps](https://freesound.org/people/Ali_6868/packs/21608/) by Ali_6868, [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The ten gravel cuts are from [Footsteps on Different Surfaces](https://opengameart.org/content/footsteps-on-different-surfaces), mastered by congusbongus under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The soft-soil sound is filtered gravel. The stony variation mixes a second layer over it.
- [Single Horse Galopp](https://freesound.org/people/D4XX/sounds/564628/) by D4XX, [SRS Foley Horse Galloping](https://freesound.org/people/StephenSaldanha/sounds/165532/) by StephenSaldanha and [SFX Horse Trot](https://freesound.org/people/MrFizzywig/sounds/581834/) by MrFizzywig, [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The ground, grass and muffled cuts are from [Horse Gallop on Different Surfaces](https://opengameart.org/content/horse-gallop-on-different-surfaces), adapted by congusbongus under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [100 Metal and Wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) and [80 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) by rubberduck, [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The selected clips are metal hits, hammer taps, wood hits and slams, stone and coin sounds.

### Rebuild the banks

The [rebuild script](audio-sources.py) contains exact source paths, SHA-256 digests, slice order and mix parameters. Run from the repository root with Python 3.12, NumPy, SciPy, SoundFile, curl and FFmpeg with libmp3lame on the executable path. Builds were tested with SciPy 1.18.1, SoundFile 0.14.0 and FFmpeg 9.0. Use a private scratch directory for the original downloads. Only the five edited MP3 banks go into the distribution. No download is needed for a normal build.

```sh
python3 docs/audio-sources.py "$(mktemp -d)"
```

The renderer checks each source before opening it. Encoder versions may change the output bytes. To check a rebuild, decode the banks in stereo at 44.1 kHz. Tides should span 160 seconds of separate dry notes, Keys 62 seconds, each landscape 64 seconds and Foley 36 seconds. The score itself is a live performance of 96 bars.

## Credits

“Crown of the Sun”, “Tides of Time”, “Atlas of Stars” and sound designs © OpenDynasty contributors, 2026. Original compositions and procedural instrument designs created for OpenDynasty with Codex. The score and generated audio are released under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The synthesis and playback code is licensed under [AGPL-3.0-only](../LICENSE.md).
