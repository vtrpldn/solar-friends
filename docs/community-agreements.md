# How a village decides

In Story the friends share the land, the water and the savings. Most of what you ask for simply happens. A few things touch everyone, and those the friends decide together at a meeting you can watch. Sandbox has no agreement.

## The agreement

Open **Neighbours** with **O** and choose **Weekly roda**. The agreement has three choices.

- **Water we keep for drinking.** Irrigation never draws the household tanks below this.
- **We ask each other before spending.** One purchase or building at or above this amount goes to the group.
- **What we work toward.** One measured aim, looked back on every week.

Until the agreement is adopted, nothing goes to the group. Changing it later is itself decided together.

## What goes to the group

- A new resident, or a later moving date for one.
- A change to the agreement.
- How the village shares what people earn, and any loan from the credit cooperative. See [Money of our own](resident-money.md).
- Removing, moving or repurposing a home somebody lives in.
- One expense at or above the village's limit: a building, a path, a supply order, a pipe or cable.
- An irrigated field that, on a dry day, needs more water than the tanks hold above the drinking reserve.
- Groceries beyond a day's need when the village works toward buying no food.
- A new farm track.
- A duty for a named person: the garden water rota, a paid shift on a water day, an answer to a roda concern that gives someone work. That person has to say yes for themselves. When there is no money for the next food, someone on the rota may offer a paid day on their own, after everybody else has.

Everything else happens at once: small buildings, bed and crop settings, pipes and valves, kitchen and food settings, production targets, felling a tree.

## The meeting

A plan that waits is pegged out on the map where it would stand, with a yellow rag on the first stake. At 18:00 that evening the friends walk to the gathering place and sit down for 45 minutes. Before there is a gathering place they meet at camp. On Sunday the weekly roda hears everything instead.

- Whoever sat for ten minutes has a say. Someone in town, ill or asleep does not.
- More than half the members must be there.
- If nobody present objects, the plan goes ahead by itself: the site is planned, the order goes out, the invitation is sent. An order agreed after hours waits for the shops.
- An objection comes from how that person is living: too little drinking water, money needed for groceries, their own home, a missed shift, too little rest. The rag turns red, and the roda page shows who objected and why.
- A plan that was turned down is heard again at the next roda, or sooner when you press **Ask again** or change it. A field can be asked again as a smaller one-harvest plot or with rain only.
- A price can drift between asking and doing. The agreement stands while it stays within a tenth of the quote the friends heard.

Advance days can stop when the village does not go ahead with a plan. A plan that is only waiting for its meeting raises no alert.

## Looking back

Each week the roda compares the measured aim with complete recorded days. **How we are doing** on the roda page shows the result, who gave up time for shared duties and the week's meals. **What we decided** keeps the last decisions with each person's answer.

## Reading the numbers

- Check **Food** for meal origins, groups, missed sittings, illness and time spent hungry. A meal served in town is separate from the village pantry.
- One drinking reserve covers reachable household tanks. Direct rain, stored rain and reclaimed water have separate records. Drinking can draw stock below the reserve. Irrigation cannot.
- A field agreed by the group keeps a budget for seeds, compost and fittings. **Garden budgets** on the roda page shows what is spent and reserved.
- Time estimates use the model's route assumptions. Assignments, weather, time away and access can change the outcome.

## Reproduce the comparisons

Run from the project root. These commands write local artifacts. No network access is needed.

```sh
node scripts/playtest-commons-coast.mjs
node scripts/playtest-commons-seasons.mjs
node scripts/playtest-commons.mjs fresh paraty growth prepared
node scripts/playtest-commons-replay.mjs paraty 60 fast --charter
node scripts/playtest-commons-replay.mjs paraty-buy 60 fast --charter
```
