# Choosing opponents

A solo game supports one to fifteen computer rivals. In a private room, the host can reserve up to fourteen seats for bots and leave room for a friend. The shared limit is sixteen civilizations. The host chooses one difficulty for the whole campaign. It also applies if a bot takes over a departing player’s empire. Older saves use Normal.

| Difficulty | What the rivals do | What to expect |
| --- | --- | --- |
| Easy | Wait for a city to reach size four before training settlers. Aim for three cities. Learn early crafts and sailing before higher education. | Room to explore and experiment. Easy rivals never declare war, though they defend themselves. |
| Normal | Begin training settlers at size two. Aim for five cities. Prioritize writing, education and a mix of diplomacy and expansion. | The original 0.7 pace. Watch for rivals pressuring a shared border. |
| Hard | Aim for seven cities. Compare reachable settlement sites, invest gold in settlers and infrastructure, hold growth festivals and direct space projects to productive cities. | A faster race to Mars. Early expansion and research matter more. |

These city counts guide the training of settlers. Conquest, blocked sites and the loss of a city can change the total. The [rivals](../src/earth/rival.ts) have the same 100 starting gold, yields, movement, research costs and sight rules as human players. They consider public geography, score resources only in explored areas and plan around currently visible occupants. They issue [ordinary game orders](../src/earth/orders.ts). Difficulty changes no combat statistics.

## Comparing the pace

In each local test the human chose Suomi, founded the capital immediately and ended each turn without further orders. Every campaign below ended in a computer victory on Mars. The table shows the median winning turn, with the full range in parentheses.

| Test maps | Computer rivals | Easy | Normal | Hard |
| --- | ---: | ---: | ---: | ---: |
| Earth and New World seeds 17, 123, 271828 and 2147483647 | 3 | 234 (223–239) | 174 (169–175) | 126 (122–130) |
| Earth and New World seeds 17 and 123 | 15 | 201 (195–218) | 154 (152–165) | 113 (106–119) |

These 24 runs measure the speed of the rivals’ economies when left alone. Active diplomacy, competing for territory and human choices will affect the result. Compare levels using the same map, seat count and civilization.

Run the [automated checks](../tests/difficulty.test.mts) with `node --test tests/difficulty.test.mts`. They cover legal spending, replay after saving, older games, expansion, diplomacy, industrial planning and the maximum player count.

## Replay the release baseline

From the checkout root, run `node tests/campaign-matrix.mjs --check > campaigns.csv` with Node 24.15 or later. This optional, slower comparison runs 104 scripted campaigns. It checks all 25 original columns against the reference at `a58ad37` and adds the seat, seed, rules, geography, observed alliance pairs, activity types and outcome. Use `--baseline` to print only the reference columns. Empty seeds mean Earth.

The three seat-zero policies are shown separately on standard error. The first two play Suomi with one, three or fifteen rivals across all difficulties. The final group uses the Hard policy in the first seat across all civilizations. The scripts sample units and relations once per turn. They can miss brief events and do not estimate human win rates.
