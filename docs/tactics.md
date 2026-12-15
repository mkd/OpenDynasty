# What a rival can see and do

New second-ruleset games use these rules. Saved first-ruleset games retain their original decisions and orders.

## Objectives

After diplomacy, each rival weighs the threats it can see against settlement, the public River Fair agreements and the public Mars standings. A nearby threat to a home city takes precedence. A sighting stores a tile, owner and expiry, never a unit reference. The rival abandons an observation when that hex is visibly empty, its owner makes peace or three turns have elapsed. Seeing a new threat can replace it earlier. Only the controlling seat gets the objective.

On Normal and Hard a contested crossing can draw a guard close during the warning. A signed deal sends nearby guards back toward the capital. The rival also covers settlers. In era four, after its first project or when another civilization reaches 65% progress, it favors its strongest industrial city for launches and pauses new settler orders. Immediate threats still matter.

## Specialist decisions

Rivals use the same training, movement and mission orders as players. They consider a specialist only after reserving major projects, expansion, emergency defenders and core infrastructure. A short voyage must fit six turns of estimated training and travel. Other visits have twelve turns. Only one order per role can be active, with eight turns between the planned arrival and another order. Scouting, losses and changed diplomatic terms can interrupt these estimates.

A patrol follows an embarked land unit. A delegation needs a peaceful visit and less than 40 stored faith. A survey needs a peaceful visit before Planetary Engineering. Cargo requires another reachable home city and less than 120 gold per city. A signed fair can supply a public destination. Otherwise a visitor needs a sighting. It can follow the old city location for the limited duration of its assignment.

### Paired checks

Run `node --test tests/{strategy,specialists,battle,upgrades}.test.mts`. Each of four specialist fixtures loads a district one production point short of the unit cost. Its governor would choose research. In the control the district stays on research, earns the extra science shown during that harvest and keeps its production stock. The other district completes a unit, then the rival sends it on its mission. All four changed the local result. This comparison measures a final production decision, not a campaign win rate.

| Role | Production paid | Control science this harvest | Observed benefit |
| --- | ---: | ---: | --- |
| Coastal patrol | 23 | 1 | +4 defense for a passenger two hexes offshore |
| Survey | 39 | 2 | 195 science |
| Delegation | 13 | 2 | 26 gold and 13 faith |
| Cargo | 21 | 2 | 54 gold on a four-hex trip |

## Orders and encounters

Compare compatible, more expensive units from the unit panel. The quote lists strength, movement, sight, required research, location and any order that would end. A legal upgrade costs three gold per point of extra production. It requires a friendly city, remaining movement and legal recruitment there. The unit keeps its identity, health and home city. It spends its movement and drops previous orders.

Before an attack, the preview uses only the active seat’s view. It accounts for visible supports, era, government and terrain while bounding unknown orders, possible research bonuses, unseen support and private city defenses. In a stack it bounds the strongest possible defender and clips damage to available health. Both participants receive actual losses after the clash. A bystander receives neither report.
