# OpenDynasty music and sound

Select **Play all** to hear 14 original pieces in sequence, or pick a title to repeat just that one. Each score spans 96 measures and has six arrangements that follow the era. At a fixed era, one rotation spans 1,344 bars and takes between 69 minutes 29 seconds and 74 minutes 30 seconds. The clock counts a single pass through the playlist. Alternate arrangements, event cues and repeats of the playlist add nothing to that total. Switching pieces fades the outgoing music while keeping map sounds and notifications in place.

| Score | What to listen for | Source |
| --- | --- | --- |
| Crown of the Sun | A horn call in D minor over short bow strokes and tuned kettle drums. In the 12/8 finale the choir and high strings take the theme into D major. | [Processional](../src/earth/crowns.ts) |
| Tides of Time | The original flute and harp theme returns on horn. Low strings now answer the choir. Short bows and timpani support the final climb. | [Suite and playlist](../src/earth/music.ts) |
| Atlas of Stars | A nocturne in three for soft piano, ringing glass and strings. The pulse shifts into two groups of three under the high melody, then returns to a waltz. | [Nocturne](../src/earth/stars.ts) |

The following 11 movements form [Passages](../src/earth/passages.ts), a suite that follows *Atlas of Stars*.

| Score | What to listen for |
| --- | --- |
| First Fires | A horn call in seven, grouped 2 + 2 + 3, returns on flute. |
| Willow Bridges | A flute melody rocks between two groups of three. Piano takes the second pass. |
| The Reed Gate | A broad string line passes to horn over a 3 + 3 + 2 rhythm. |
| Court of Swifts | Harp and flute trade phrases over quick broken chords. |
| Salt and Copper | Uneven accents pull a lute theme across the beat. Strings carry the return. |
| Winter Sound | A spare piano line leaves room for the string voices between attacks. |
| The Weaver’s Child | The meter turns to 3 + 2 + 2. A harp picks up the flute melody. |
| From Steel to Steam | The quickest pulse in the suite drives a horn and piano march. |
| Beacon Light | Three pairs of beats carry the piano theme into a flute reprise. |
| Helios Transfer | Accents fall in groups of 3 + 2 + 3 under sustained strings. |
| Gardens in Red Dust | Horn and strings close the journey in D, with a quiet eight-bar farewell. |

The optional [stereo library](#sample-sources) is served from the same host as the game. It uses no external service at playback time. The existing 48 kHz synthesizer remains available on every device. The recordings add 6.67 MB to the full distribution.

Open **Game menu → Music and sound settings** to try Nature, March, Recruit, Shore, Battle, Trade, City, Discovery and Mars launch. **Stereo samples loaded** lists each collection after the browser finishes decoding it. If you try a sound before its recording loads, try again after the name appears. Music, ambience and effects have separate volume controls.

## Sound library

In **Music and sound settings**, expand **Sound library**, choose a category and a sound, then select **Play sound**. The first list shows the number of choices in each category. **Ambient sounds** controls Landscapes. **Sound effects** controls the rest. The library plays the individual parts so that you can hear how they fit together in the game. For instance, compare the isolated ignition sound under Travel with the full **Mars launch** preview above it.

| Category | Count | Where it plays |
| --- | ---: | --- |
| Landscapes | 20 | Visible terrain, wildlife, improvements and city activity |
| Travel | 24 | 23 formation sounds layered over movement, plus ignition on the Mars flight |
| Civilizations | 25 | Entry, founding, victory and four answers in each piece |
| Discoveries | 28 | The technology just learned, sometimes as the closing figure in an age change |
| Construction | 12 | A building or space project finishes |
| Recruitment | 23 | A new unit joins, with a phrase for its formation |
| Ages | 8 | The first founding or advancement to a new age |
| Cities | 8 | Opening one of your cities, with a different greeting at each age |
| Victory | 2 | Horns on Earth or strings and choir on Mars |

These 150 additions consist of [44 synthesized effects](../src/earth/foley.ts) and [106 written motifs](../src/earth/cuebook.ts). The effects occupy 6.59 MiB at 24 kHz mono if all have played. The engine positions them in stereo during playback. The motifs use the instruments already in the game. These are original musical interpretations, including the civilization themes. The game makes no claim to historical authenticity for them.

A civilization's theme returns every 24 measures. The arranger fits its pitches to the sounding chord, alternating the home instrument with the current age's city instrument. Age cues follow the [eight stages of discovery](../src/earth/ages.ts). The six underlying rules eras still set score tempo and orchestration. On Mars, the launch roar gives way to a harp ascent, low strings, the landing theme and a last statement of the home melody. During a real victory, the music recedes under the finale. Previewing a launch keeps the usual music level.

## Living Frontiers playback

With **Play all**, the frontier opens with *Tides of Time*. A specific soundtrack selection always wins. The full 96-bar piece keeps its live tempo changes, six era variations, flute and harp melody, string responses and brass. These are original arrangements played with an edited stereo sample bank. No complete orchestral performance was recorded for the game.

At a visible settlement or in its immediate surroundings, the harmony and percussion join the lead line. In open country the pulse drops away and the strings recede. Both arrangements use the same timed notes, so the change takes effect on the next eligible measure after the hold time. The music starts with synthesis while the orchestra file loads. The same bar boundary governs the switch to samples. Parts outside the sampled pitch range and the remaining instruments stay synthesized.

Starting sound requires an intentional gesture. The browser requests the local banks only as needed. Each download and decode is attempted once per audio context. Missing files, bad durations, mono data, unsupported codecs and offline loads leave the existing synthesizer in use. Turning off music leaves effects and landscapes independent. A full stereo set occupies about 146 MiB of decoded PCM at 48 kHz, in addition to the synthesizer and playback nodes. Disposing the player releases its references and aborts pending requests.

## Music during the campaign

The 14 scores share two sample banks. **Orchestra** carries the flute, strings, harp and brass. **Piano & percussion** adds a softly played upright, short bow strokes, kettle drums, lower and muted horns and upper strings and harp. The scheduler freezes the available banks for each measure. A late download cannot change tone midway through a phrase of short notes in that measure. Synthesized choir, celesta, glass, lute, brushes and drums keep their original character. Unavailable samples and notes outside their playable range also use synthesis.

- **Quiet** keeps the melody, bass and an outline of the accompaniment over open land.
- **Full** restores the written arrangement near inhabited places.
- **Tension** adds low horn answers, tuned drums and string strokes drawn from the actual chord. They fall on the upbeats in *Crown*, the offbeats in *Tides* and groups of two in *Atlas*.
- **Resolution** opens up space for ascending and descending figures on harp or piano, answered by the flute.

The [arranger](../src/earth/arrangement.ts) holds each mood for at least 12 seconds of audio time. Battle and loss extend tension to 28 seconds after the last event. A 17-second release follows. Founding, trade, capture, a new era, arrival and victory request a 21-second resolution. New decisions happen only on bar lines. The first changed measure blends the outgoing and incoming accompaniments at half strength. Sustained notes finish their own releases. Changing mood leaves the tempo and melody in place. Previews never change the campaign mood.

### 75-minute score simulation

Run `node --test tests/audio-arrangement.test.mts tests/audio-clock.test.mts`. The arrangement test passes through all six eras, alternates between town and open ground, schedules conflict every 143 seconds and a positive milestone every 189 seconds. The session traverses 14 pieces and returns to Crown. In 1,411 measures, 21,771 notes start and 19,400 of them use recorded instruments with both banks ready. Peak polyphony reaches 21 written notes. All 178 mood changes use a blended transition bar and respect the hold time.

Calculated music buffer use at 15-minute intervals was 92.48, 92.48, 93.21, 93.21 and 95.41 MiB. This combines the two stereo music banks at 48 kHz with the measured lengths of cached synthesis buffers for the remaining voices. It excludes nature, actions, effect nodes, the hall, decoder overhead and the browser itself.

A separate [virtual audio clock check](../tests/audio-clock.test.mts) drives the production scheduler with a 120 ms tick, no map ambience and muted effects. It verifies both banks are used across all 14 pieces and requested once each. The simulated device checks the start and stop times of every sampled note against its slot and playback speed. In this scenario 19,638 recorded notes fit their slots. The longest interval between written attacks was 3.93 seconds, including held notes and rests. The device mock emits no sound. For a listening check, compare the same melody over open terrain and a visible city, then trigger a battle and listen through the following 45 seconds. Verify the low strings give way to a harp or piano response without a restart.

## Arranging the score

Edit shared chord voicings in [orchestra.ts](../src/earth/orchestra.ts). Each measure starts with a chord name, followed by alternating MIDI pitches and lengths in eighth notes. Zero means a rest. Each bar contains twelve eighth notes for Crown, eight for Tides and six for Stars. Repeated phrases vary by soloist, tempo and dynamics. The scheduler uses the audio clock to place notes. Changes to the game era affect the next unscheduled measure.

*Passages* uses 66 eight-bar phrases, six per piece. The 12-section form for each movement returns to earlier melodies with a different instrument, accompaniment and tempo. A word in the score is a chord and one measure of melody. Uppercase letters refer to the octave beginning at middle C, lowercase the octave above, and digits the octave below. A dash holds a note and an underscore leaves space. Each movement applies its own key signature, pulse and accent pattern.

The era changes in *Tides* illustrate how the arrangements work.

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

**Follow map** listens around the center of the camera. Pan from a shore to a settlement, then zoom in. Nearby workshop sounds, voices and wildlife come forward. Choose a visible coastal hex, open **Music and sound** and choose **Pin selected hex**. The sound stays at that hex even if you pan inland or select a different unit. Choose **Follow map** to release it. A pin goes silent under fog and clears when leaving the world.

The [environment mixer](../src/earth/ambience.ts) blends the two nearest distinct visible habitats within two rings of the camera, using the wrapped horizontal distance. It scales detail by zoom and city population. Unseen cities contribute nothing. A fast drag uses only the last position on each audio tick. Gain adjustments use a 260 ms time constant, so a change of focus has a soft onset and tail. The camera calls `listener.setCamera(x,y,size)` on a dirty frame. `setLocation(view,tile)` updates the visible area, selection and era. `setLocation()` clears them.

| Setting | What to listen for |
| --- | --- |
| Forest, jungle and open country | Rustling leaves near trees, trills and lower birdsong, and crickets in warmer regions |
| Desert, mountain and frozen ground | Exposed wind with fewer calls, broken by singing sand, falling rock or cracking ice |
| Rivers and shores | Rippling currents, breaking surf and intermittent gulls |
| Early settlements | Crackling hearths, workshop knocks, voices and passing carts, growing busier with population and markets |
| Industrial cities | Rhythmic machinery, louder at factories, and passing traffic |
| Information and interplanetary cities | Traffic moving across the stereo field and occasional distant aircraft |

Sound follows the camera or the pinned hex. Visible activities pan toward their source and recede with distance. This includes movement and city visits. A report without a visible location can still be heard in the center. Try comparing a farm with a mine, or a town with a shrine against a city preparing for launch. A press can be heard around a library after printing, a train around an industrial factory, and the mission relay while your own city builds space projects.

Each layer fades independently as the listener moves. The [sound generator](../src/earth/fieldrecordings.ts) builds 24 kHz samples on demand. Overlapping wind, crowd and water textures sustain the scene. The stereo forest and shore replace the procedural leaves and surf after loading, overlapping by two seconds. Birds and wildlife remain independent. The scheduler leaves gaps between individual calls and passing vehicles. The mixer uses the same audio clock as the score and keeps running with the music fader at zero.

## Units and movement

The [movement sounds](../src/earth/movementfx.ts) include footsteps, marching ranks, hoofbeats, carts, engines, water wakes and flybys. Marching combines staggered boot strikes, shifting gravel, clothing and rattling gear. The stereo pan follows travel direction, including across the map seam. Each group shuffles four takes without immediately repeating one, even across a shuffle. Grass and softer surfaces use a different footfall mix from hills, exposed mountains or ice. Hoofbeats have their own gallop takes. Wheels, engines, wakes and aircraft stay procedural.

Call `move(previousUnit, destinationTile)` after a confirmed move. The [movement check](../src/earth/duty.ts) picks a single unit if several complete orders together. Stationary orders, new recruits and rival movement produce no footsteps. A short drum strike and a formation phrase announce new recruits once per batch. A generic horn call covers missing formation information. A simultaneous discovery takes priority over recruitment.

Trade confirmations combine coin sounds with a lute and harp response. Founding a settlement adds three hammer strokes under the fanfare. Call `setFrontier(true)` on entry and `setFrontier(false)` when leaving the scenario. Call `play('trade')` for a confirmed deal.

## Combat feedback

Call `play('battle')` for an outgoing engagement, `play('defend')` when a rival attacks the player, or `play('capture')` for a city taken by the player. Four metal clashes and four low impacts rotate independently. Urgent cues lower music by 4 dB, then release the reduction after 840 ms without changing the user’s fader. A double alarm bell announces an incoming attack, and rising horns mark a capture. Play the combat cue before `turn` or `research` when events arrive together. The scheduler leaves a short gap so an attack during a rival's turn remains audible.

## Milestones and captions

**Event captions** starts on, works while muted and is saved on this device. The result appears with the main report or in the active dialog. Reduced motion in the game or operating system removes the short entrance animation. No order waits on the animation or the audio. The strip clears after 6.5 seconds or when replaced by a newer report. Use **Chronicle** to review individual reports.

The [milestone score](../src/earth/milestones.ts) has five general themes. Confirmed ages and completions use more specific music from the sound library when the game supplies details. In **Music and sound**, choose an event and select **Preview event** to compare them without changing the course of the score.

| Result | Motif |
| --- | --- |
| Completed | Two short bows land on piano and harp. Choosing production still uses a small acknowledgement. |
| Diplomacy | A horn on the left receives an answer from a flute on the right. First contact shares this theme. A new war also cues tension. |
| New era | Timpani, an open fifth on horns and climbing harp notes resolve on celesta. |
| Loss | A low drum and descending horns over a sustained chord accompany a lost unit, settlement or campaign. |
| Arrival | Harp and flute answer a unit reaching its route destination. A colony on Mars gets the arrival label and the longer victory music. |

A catch-up update plays one motif. Final victory, losses and combat take precedence over a new era, trade, diplomacy and routine completions. The caption groups simultaneous results by kind and shows counts for repeats. Event IDs and the player's seat prevent another player's messages, stale reports or restored saves from replaying these cues. Era changes come from the player's current and previous views, independent of the language of the reports.

## Playback and checks

Use a single [Soundscape](../src/earth/audio.ts) per page. Call `setEnabled(true)` from a user gesture and `resume()` on interaction after an interruption. The next measure picks up a change of era. The independent faders `setMusicVolume(level)`, `setEffectsVolume(level)` and `setAmbienceVolume(level)` accept values from 0 to 1, even before audio starts. They default to 0.75, 0.8 and 0.62 respectively.

Open **Music and sound** to preview a sample. **Nature** plays leaves and birdsong at the ambient volume. **March** and **Recruit** use the effects volume. Switching samples fades the previous preview. These buttons leave the map position, orders and game notifications untouched.

Call `prepare(view, before, freshEvents)` before playing a confirmed update and `city(view, id)` on opening a city. Call `play(cue)` once per relevant event. In addition to combat, the player supports `join`, `select`, `move`, `turn`, `found`, `build`, `research`, `recruit` and `victory`. Selection and movement use short, rate-limited sounds. The scheduler uses the audio clock and a short lookahead. Audio randomness stays independent of campaign state.

Muting with `setEnabled(false)` or hiding the tab fades the mix and suspends the audio context. The score resumes when the page is visible and sound is enabled. Call `dispose()` on permanent teardown to release the audio context and listeners.

Run `node --test tests/audio*.test.mts tests/fx.test.mts` to check arrangements, environmental layers, generated samples, movement, combat timing, faders and the audio lifecycle. For a listening check, turn down the music, move an explorer and then move a warrior. Compare the individual footsteps with marching ranks. Fund a new unit and listen for the recruitment phrase when training finishes. Mute effects and switch between a coastal hex and a city. Listen for the change in ambience over the next two seconds. Switch tabs during playback and return. Audio should resume without a burst of overdue notes.

## Sample sources

The five MP3s in [public/audio](../public/audio) are edited stereo banks at 44.1 kHz. They contain excerpts, combinations and arrangements of the following materials. The source authors retain their original terms. No author endorses the project.

| Bank | Original credits and permissions | Processing |
| --- | --- | --- |
| tides | [VS Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e), recorded by Sam Gossner and Simon Dalzell, cut by Elan Hickler/Soundemote, [CC0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE) | Six flute, eight harp, thirteen bowed string and five horn notes. Trimmed attacks, filtered rumble, shaped levels and fades. Each slot spans five seconds. |
| keys | [VS Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) by Sam Gossner and Simon Dalzell, cut by Elan Hickler/Soundemote, [CC0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE) | Ten soft Upright Nr1 notes, two tuned timpani hits, ten spiccato cello, viola and violin notes and five responses from the low and muted French horn, harp and upper strings. Trimmed, filtered and faded to four, two, one and four seconds respectively. |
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

The renderer checks each source before opening it. Encoder versions may change the output bytes. To check a rebuild, decode the banks in stereo at 44.1 kHz. Tides should span 160 seconds of separate dry notes, Keys 74 seconds, each landscape 64 seconds and Foley 36 seconds. Each of the 14 scores is performed live in 96 bars.

## Credits

“Crown of the Sun”, “Tides of Time”, “Atlas of Stars”, the eleven movements of “Passages” listed above, event motifs and sound designs © OpenDynasty contributors, 2026. Original compositions and procedural instrument designs created for OpenDynasty with Codex. The score and generated audio are released under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The synthesis and playback code is licensed under [AGPL-3.0-only](../LICENSE.md).
