# Community cash forecast

## Why

A growing crop or a queued export is not money available to spend. Players need to distinguish sunk construction costs, operating costs and the uncertainty of future cash flow.

Finances now keeps up to 91 daily totals in centavos in addition to the bounded transaction list. The seven-day outlook uses up to seven **complete** observed days, including days without transactions. It excludes construction purchases and projects the lowest and highest observed daily operating change for seven more days. This is a scenario range, not a confidence interval or a guarantee. New saves and older saves without daily records wait for complete observations; past activity is not invented.

The screen separately shows construction investment and other cash expenses. Inventory and installed buildings are explicitly not cash. The forecast assumes unchanged purchasing, outside work, bills and exports, so it does not anticipate seasonal harvests or new projects.

Verification: `scripts/verify-v02-forecast.mjs` checks complete versus partial days, quiet days, construction exclusion, persistence and malformed totals. This does not replace long-run economic balance validation.

Finances also derives a replacement-cost breakdown for available stores, project/export reservations, processing inputs, travelling goods and installed building materials. Project pickup manifests are references to already-owned materials and are not counted twice. Land, vehicles, labor, depreciation and separately installed upgrades are excluded and explicitly labeled in the screen.

The Finances screen also compares a week of scheduled part-time pay after bus fares with seven days of purchased ingredients in whole packs. This is a planning comparison. The seven-day forecast above continues to use recorded cash movements.

Food replenishment uses a reserve in days and a daily cap including transport. The default allows enough whole orders for three portions per resident per day, rounded up to the next R$10. The standard five-person camp has a R$260 cap for car pickups or R$330 for deliveries. A manually entered limit, including zero, takes priority. If fewer than two meals per resident are covered and no food is coming, the grocer can split a 12 kg sack when funds or budget are short. The six-portion order costs R$60 plus the same fare. The budget sets no money aside. Only freight for outstanding project orders is committed.

An employer can advance a bus fare and withhold it on return. The ledger shows gross wages and commuting expenses separately. Cancelled building purchases and unused fuel reduce expenses.
