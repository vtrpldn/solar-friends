# Building order

Which building the village works on first, and why. The code is `web/v02/weekend/build-order.js`; the Projects panel shows the result.

1. **The player's order.** Anything placed with **Do this next** or the arrows comes first and stays where it was put. **Undo** hands one building back; **Let residents decide the order** hands back all of them.
2. **What the village is short of.** Every other building falls in one of four groups:

| Group | Examples |
| --- | --- |
| Urgent | Drinking water for under 12 hours, food for under half a day, someone without a bed, no working toilet |
| Eases a shortage | Water for under 36 hours, a quarter of the irrigated beds wilting, food for under a day, waste tanks almost full, buildings short of power, a delivery with nowhere to go, someone about to leave for want of leisure |
| Basics still missing | No pump, garden, kitchen, home, toilet, washing place or electricity yet; stores almost full |
| When there is time | Everything else |

3. **What waits for what.** A workshop that makes a building's parts goes just before it. So does the power source of a pump, and the well a pump draws from.
4. **Taste.** Within a group, residents choose by preference, skill, friends on the crew, tiredness and distance.

Only as many homes as there are people without one count as a need. A garden never counts as urgent, because it feeds nobody this week.

The village takes stock every ten game minutes, and a shortage has to show twice before the order changes. When urgent work, a shortage or the player's choice can start, builders on lesser jobs go over to it after putting down what they carry. A building that waits for materials keeps its place while builders do the next one that can start.

Tending beds normally comes before building. The exception is a well or pump: while irrigated crops grow and it is the next building that can start, a third of the people at home, and at least one, build it instead of carrying water.

The thresholds are estimates. `verify-v02-build-order.mjs` covers the rules.

## Errands

A resident already on the way to town also brings back whatever else the village orders, while it fits in the car and until they set off for home. The fare is paid once. Food is bought on its own trip. `verify-v02-shared-errands.mjs` covers this.
