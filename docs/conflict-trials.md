# River Fair dispute trials

The [opening trials](opening-trials.md) reached Mars without a war on the final validation maps. These shorter tests deliberately create a dispute or break an active agreement. They check diplomacy, the cost of lost trade and save continuity. They do not measure battle balance or predict how often players will choose war.

## Method

Run `node --test tests/conflict.test.mts` on Node 24.15 or later. Each test starts Suomi at the harbor against one ordinary Living Frontiers rival under the second ruleset, founds the first city and delegates the worker. The ten seeds are 17, 37, 739, 113, 2129, 4507, 6203, 8123, 9007 and 10039. Each difficulty plays the same ten maps through regular orders.

## A disputed crossing

The player sends the starting Warrior to River Fair and ends turns through turn 20 without declaring war. A second run from a JSON copy of turn four must reproduce the complete serialized state. Each count below represents a map on which the event occurred at least once.

| Difficulty | Maps with a warning | Maps with a rival declaration |
| --- | ---: | ---: |
| Easy | 0 of 10 | 0 of 10 |
| Normal | 9 of 10 | 0 of 10 |
| Hard | 9 of 10 | 4 of 10 |

The four declarations occurred on seeds 4507, 8123, 9007 and 10039. All followed a warning. A warning does not guarantee escalation. The rival needs continued sight of the dispute when its deadline arrives.

## An agreement kept or broken

A separate opening sends the Explorer to seek neighbors and accepts passage. All 30 starts reached a first payment of two gold for Suomi and one for the rival. From this same paid position, the test compares two choices.

- With an alliance offer, the rival accepted in all 30 cases. Six additional harvests brought cumulative route receipts to 14 and seven gold.
- Declaring war ended the agreement immediately. All 30 immediate truce offers failed. The rival accepted a new truce offer after the five-turn distrust period, with receipts still at two and one gold. Peace alone did not restart payments. A fresh trade agreement reopened the crossing and preserved the original receipts in history.

The breach and truce sequence also ran from a JSON copy of the paid position. All 30 restored outcomes matched uninterrupted play. These figures compare route receipts only. City yields and treasury spending are separate.
