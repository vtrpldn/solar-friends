# Community cash forecast

## Why

A growing crop or a queued export is not money available to spend. Players need to distinguish sunk construction costs, operating costs and the uncertainty of future cash flow.

Finances keeps up to 91 daily totals in centavos in addition to the bounded transaction list. The seven-day outlook (`money-ahead.js`) starts from savings not held for collection trips and adds what is planned or due:

- wages after travel for the weekday roster, single booked shifts and anyone in town now, leaving out days of teaching or helping a neighbour;
- groceries, in whole packs with transport, for portions the stores will not cover, plus the food reserve automatic buying refills. Each town shift saves one portion because employers feed people at work;
- crops due to ripen within the week, only up to the meals still missing once they are cooked, and only with a working kitchen;
- sales already agreed and waiting for a trip;
- grid imports at this cycle's pace, the monthly minimum if the cycle ends within the week, and overdue bills;
- feed, seeds and repairs at the recent pace, without the dearest day, once three complete days are on record.

New building, courses and later sales are left out. It also says when money would run out. Past days appear next to it as a plain average, not as a forecast.

Finances also turns the week into a pace: savings divided by the week's average daily loss. Below 21 days the village gets a warning, early enough for more town shifts to change the outcome. Harvests and building change the pace, so it is not a promise.

**When the money is gone.** With under a day of food in the plan and no cash for the smallest order, residents offer a full-day shift for the next free morning, best paid first, until the wages due within a day and a half would buy a day of food. At least two in five stay home. Weekday wages already on the way count first. Someone who is ill, leaving or on the water rota is not asked, and a cancelled offer is not repeated that day. Nobody offers while automatic food buying is off. The code is `work-for-food.js`; `verify-v02-food-money.mjs` covers it.

**Building and everyday money.** Building materials (`construction`) and the trips that bring them (`freight`) are kept apart from running costs. The figure under Savings is everyday money over the last 24 hours, never an hourly rate stretched from one purchase. "Available for building" is savings less held trips less the cash reserve, and is the same in Finances, the build catalog, site levelling and pipe or cable lines (`buildingMoney`).

Measured in five simulated weeks (`scripts/verify-v02-money-figures.mjs` repeats two): with nobody in town the estimate matched the result, and with two people on full days it was within R$ 25. A week with a harvest ended R$ 259 better than estimated, because the surplus was sold.

Finances also derives a replacement-cost breakdown for available stores, project/export reservations, processing inputs, travelling goods and installed building materials. Project pickup manifests are references to already-owned materials and are not counted twice. Land, vehicles, labor, depreciation and separately installed upgrades are excluded and explicitly labeled in the screen.

Food replenishment uses a reserve in days and a daily cap including transport. The default allows enough whole orders for three portions per resident per day, rounded up to the next R$10. The standard five-person camp has a R$260 cap for car pickups or R$330 for deliveries. A manually entered limit, including zero, takes priority. If fewer than two meals per resident are covered and no food is coming, the grocer can split a 12 kg sack when funds or budget are short. The six-portion order costs R$60 plus the same fare. The budget sets no money aside. Only freight for outstanding project orders is committed.

An employer can advance a bus fare and withhold it on return. The ledger shows gross wages and commuting expenses separately. Cancelled building purchases and unused fuel reduce expenses.
