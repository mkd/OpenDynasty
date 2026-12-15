# Opening trials for 1.0

In the opening experiment a scripted player faced one standard rival in 432 complete campaigns. The [validation results](#validation-with-both-changes) show how the final changes affected six additional seeds. The player used each opening from each starting seat, with both civilizations and their starting hexes held fixed within the pair. This rotates which side controls a civilization and its geography. It cannot separate a civilization’s effect from its starting location or move order. In both seats the scripted player issues orders before ending the round.

## Method

The [runner](../tests/opening-trials.mjs) uses the second campaign ruleset. It flips only the controller flags in the initial fixture. Public lobby rules still require one human for Living Frontiers. Both sides use the same difficulty and share the game's research, movement, production, religious and diplomacy logic. The pilot obtains its own projection for the following priorities and spends ordinary movement, production and gold.

- **Expansion** picks Terrace keepers, favors growth and tries to train and fund settlers at size two until six cities.
- **Diplomacy** picks Hill guilds, favors learning and proposes an alliance or truce whenever allowed.
- **Defense** picks Hill guilds, favors industry, prioritizes walls and adds guards for unprotected cities.
- **Trade** picks Tide readers, favors learning, prioritizes markets and opens or accepts exchanges in standard games.

The pilot sets mandates and direct production priorities through turn 40. Mandates and the tradition persist. Diplomatic and commercial initiatives can continue. Both sides use the usual River Fair policy in Living Frontiers. The trade pilot there relies on its markets and tradition to distinguish its play. Every setup uses the same visibility, costs, win conditions and maximum of 350 turns.

Each panel includes three difficulties, four policies and both pilot seats on nine starts. Each seed supplies a New World start and a Living Frontiers start on the same geography. Earth is unseeded. The engine selects the other civilization as it does in a regular solo campaign.

| Panel | Earth | Seed and first civilization on generated maps |
| --- | --- | --- |
| A | Suomi | 37 Egypt, 739 Rome, 3329 China, 7001 Mali |
| B | Greece | 113 India, 1297 Maya, 4133 Norse, 9001 Japan |

## Reproduce

The reference run used Node 24.22.3 and engine revision `0fa30c4`. Run the following in the repository root. The full trial is optional. The ordinary test suite checks the schedule and a mirrored, repeated pair.

```sh
node --test tests/opening-trials.test.mts
node tests/opening-trials.mjs > openings.jsonl
node tests/opening-trials.mjs --summary < openings.jsonl
```

Append `A` or `B` to the simulation command to run one panel. Concatenate A and B in that order to reproduce the full output. Every output line includes the starting tiles, both identities, setup, winner relative to the pilot, outcome, turn count, turn-40 city count, first contact, observed treaties, commerce, conflicts and mission counts. The summary computes a SHA-256 digest so repeated trials can be checked without storing the log in the repository.

## Results before balancing

The following groups are different cuts of the same games. Wins belong to the scripted player. The turn is the median finish for either winner. Cities are the mean number held by the pilot at the start of turn 40. Contact, alliances, paid or signed routes and wars count games where the event was observed at a round boundary. Short events can escape that sampling.

| Group | Games | Wins | Turn | Cities | Contact | Allies | Trade | Wars |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Panel A | 216 | 110 | 154 | 5 | 141 | 69 | 107 | 0 |
| Panel B | 216 | 108 | 153 | 5.02 | 161 | 89 | 111 | 0 |
| Map Earth | 48 | 23 | 156.5 | 5.1 | 14 | 14 | 3 | 0 |
| Map World | 192 | 98 | 154 | 5.14 | 96 | 96 | 23 | 0 |
| Map Frontier | 192 | 97 | 153 | 4.85 | 192 | 48 | 192 | 0 |
| Level easy | 144 | 93 | 225 | 3.69 | 92 | 44 | 70 | 0 |
| Level normal | 144 | 76 | 154 | 4.9 | 106 | 58 | 74 | 0 |
| Level hard | 144 | 49 | 125 | 6.44 | 104 | 56 | 74 | 0 |
| Seat 0 | 216 | 70 | 154 | 4.9 | 152 | 80 | 110 | 0 |
| Seat 1 | 216 | 148 | 153 | 5.12 | 150 | 78 | 108 | 0 |
| Policy expansion | 108 | 62 | 153.5 | 5.88 | 77 | 29 | 48 | 0 |
| Policy diplomacy | 108 | 53 | 150.5 | 4.76 | 74 | 74 | 48 | 0 |
| Policy defense | 108 | 50 | 155 | 4.64 | 77 | 29 | 48 | 0 |
| Policy trade | 108 | 53 | 154.5 | 4.76 | 74 | 26 | 74 | 0 |

One pair covers the same identities and geography twice. A split means the pilot won from exactly one seat.

| Opening | Won from both | Split | Lost from both |
| --- | ---: | ---: | ---: |
| Expansion | 24 | 14 | 16 |
| Diplomacy | 0 | 53 | 1 |
| Defense | 3 | 44 | 7 |
| Trade | 1 | 51 | 2 |

Both sides contribute to the mission counts. The first three count completed mission reports. A patrol counts once per distinct ship observed adding defense to a passenger, at a round boundary. See [the controlled mission comparisons](tactics.md) for costs and benefits.

| Activity | Total | Games with at least one |
| --- | ---: | ---: |
| Deliveries | 2370 | 432 |
| Surveys | 4001 | 215 |
| Delegations | 1234 | 214 |
| Escorts | 38 | 38 |

The complete JSON Lines output has SHA-256 digest `45ed06f14b2e6b4f92b73d5bb92eb155abd8160b766b9636d96902d6d5f8c98a`.

## What changed when identities were reversed

All 432 matches finished on Mars. None had a war at a sampled boundary, so this exercise says little about the value of an early defense in a hostile game. The expansion script often secured an earlier lead in city count. The effect of geography was larger. To check that finding, we repeated the 384 generated matches with the civilizations exchanged before the first order. Both starting locations, the controller schedule, development rules and all other settings remained fixed. Earth was excluded because its starts belong to specific civilizations.

| Map | Original wins in seat 0 | Original wins in seat 1 | Reversed wins in seat 0 | Reversed wins in seat 1 |
| --- | ---: | ---: | ---: | ---: |
| Earth | 14/24 | 9/24 | — | — |
| New World | 44/96 | 54/96 | 35/96 | 65/96 |
| Living Frontiers | 12/96 | 85/96 | 11/96 | 84/96 |

Run `node tests/opening-trials.mjs --reverse` for the follow-up. Its reference digest is `6a52be058c263674d089e2496bd524b8f446f79d4ed35746eb805d4a9b8b62fd`.

The conspicuous difference persisted on Living Frontiers. The harbor district had 14–25 land hexes within three steps while seven of eight rival districts had 37. The original selector required fish at the harbor, then chose the first qualifying grassy, plains or river start opposite the crossing. It never compared how much land the two sides could develop. Both pilots always settled in place. These measurements do not cover a deliberate move to the inland alternative.

## Rebalancing Living Frontiers

The full investigation used 2,448 scripted campaigns. That figure includes repeated measurements of the same scenarios. We used the original eight seeds to compare adjustments, then tested the chosen settings on six further seeds that were excluded from tuning.

**Start selection.** The new selector searches for two coastal districts with fish. It minimizes differences in early food, production, land within three steps and walking distance to the fair. It also penalizes cramped districts. No resources are added. The original legal placement remains a fallback when a pair cannot be found. Across the first eight seeds the mean absolute difference in nearby land fell from 14.125 hexes to 1. In a separate check on seeds 1 through 100 the difference fell from 13.19 to 0.90. All 100 supported the two-turn inland trip and made contact by turn 20 with either scout policy.

**Rival choices.** Easy and Normal bots had always chosen extra food in seat 0 and extra production in seat 1. That difference affected every city. On new frontiers a production-oriented civilization now chooses science and the others choose production. A tradition still follows local terrain, with the same fallback in both seats. Neither change alters older campaigns.

Each cell in the table gives pilot wins from that seat. Both the original and the reversed civilization assignments are included. Each row for the first eight seeds covers 384 trials. Each validation row covers 288.

| Rules under test | First eight seeds, seat 0 | Seat 1 | Six validation seeds, seat 0 | Seat 1 |
| --- | ---: | ---: | ---: | ---: |
| Initial frontier rules | 23/192 | 169/192 | 24/144 | 126/144 |
| Comparable districts only | 70/192 | 115/192 | 52/144 | 80/144 |
| Comparable districts and updated rival choices | 90/192 | 98/192 | 70/144 | 67/144 |

### Validation with both changes

The six extra seeds and first civilizations were 2129 Egypt, 4507 China, 6203 Maya, 8123 Rome, 9007 India and 10039 Norse. All 288 final games reached Mars and recorded contact and trade. No war was observed. The difference between the two seats was three wins overall. Results still vary by level, policy and seed.

| Group | Pilot wins | Games | Median finish |
| --- | ---: | ---: | ---: |
| Easy | 61 | 96 | 230.5 |
| Normal | 49 | 96 | 159 |
| Hard | 27 | 96 | 127.5 |
| Expansion | 42 | 72 | 159 |
| Diplomacy | 38 | 72 | 151 |
| Defense | 23 | 72 | 163 |
| Trade | 34 | 72 | 162 |

Run the following to reproduce validation. For the earlier comparison, revision `326ac58` includes the runner before either adjustment. Revision `beb740b` includes the new districts only. Full output from the first two panels changes under the new rules.

```sh
node tests/opening-trials.mjs validation > validation.jsonl
node tests/opening-trials.mjs validation --reverse >> validation.jsonl
node tests/opening-trials.mjs --summary < validation.jsonl
```

The measured digest with both changes was `787f9f8809c56c435658666e61fbedfc82e6bd995828233ead38bf565916b341`. The trials were local and deterministic. Six validation seeds cannot establish universal balance. A larger check should include adversarial diplomacy, intentional inland openings and conflicts at the fair.

## Human follow-up

Only scripted sessions have been run. A separate playtest still needs volunteers. Record map, seed, seat, difficulty, first decision requiring help, exit turn and the player's own reason for stopping. Offer a second session with no obligation to return. Record voluntary replays separately from assigned repeats and ask what prompted the return. Report the invitation count as well as the replay count. No participation, enjoyment or retention estimate follows from these scripted trials.
