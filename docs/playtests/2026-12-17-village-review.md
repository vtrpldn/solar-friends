# Solar Friends systems review · 17 December 2026

Reviewed revision `460c8ffd` in a separate worktree. These are headless Story simulation probes using `scripts/fixtures.mjs` and source inspection. No browser playthrough or balance study was performed. The first five cases have observable consequences. The final three are design opportunities.

## 1. Automatic sales can resell a part bought for an open order

**High priority.** Start a five-person village on seed 42 or 1 with zero stock except 25 meals, one bucket, one carpentry set and one hardware pack. Set wood to zero, savings to R$2,000, emergency shopping off and the craft budget to R$100. Add a timber workbench at (40,39). Enable plumbing sales with both thresholds at zero and no daily limit. Order one watering can without parts preparation. Advance 1,100 simulation seconds at 0.1 seconds per step.

Both villages spent R$95.40, sold two plumbing kits and still had the order open. With sales off, each spent R$47.70 and finished the can. The spending limit worked. Sales got to the deliveries first.

In [simulation.js](../../web/v02/weekend/simulation.js), sales run before planning and more frequently. [protectedStock](../../web/v02/weekend/economy-policies.js) assumes queued inputs already left the shelves, while [craft orders](../../web/v02/weekend/craft-orders.js) defer reservation. Protect the outstanding quantity for the next batch through unloading. Release the claim on cancellation or when production takes ownership. Keep genuine surplus sellable.

## 2. Automatic sales can empty a kitchen's fresh meal reserve

**High priority.** Give a kitchen a 12-meal fresh target, 12 fresh meals expiring tomorrow and 36 preserved meals expiring in ten days. Enable meal sales with both thresholds at zero. One call to automaticSales sold into the export queue all 12 fresh meals and left 36 preserved. The kitchen then sees zero fresh meals against its target.

[Production stock](../../web/v02/weekend/food-planning.js) distinguishes the two pools. [Target reserves](../../web/v02/weekend/building-policy.js) combine them, so the export picker can take the wrong lots. Protect actual lots for each pool before choosing the earliest-expiring eligible surplus. Test both kinds of target, both sales paths and cancellation.

## 3. Finished meals on the way home trigger grocery trips

**High priority.** Seed 0, five people, 20 meals, four corn, one log, R$1,000 and a 1.5-day reserve. Add a camp kitchen at (40,39). With shopping off, queue camp_cook_corn and advance in half-second steps until the return phase. Enable shopping and force the next food check. At 172.5 seconds the worker had four finished meals. The forecast saw 20 of 23, spent R$127.70 and sent a car. Twenty seconds later 24 meals were stored while the car was still outbound.

[pantryForecast](../../web/v02/weekend/food-planning.js) includes stock transfers and incoming purchases. Include completed production lots too, retaining expiry times and counting only undelivered quantities. Exclude speculative harvests and unfinished recipes.

## 4. Packed water jugs remain a functioning water supply

**High priority.** Prepare a seed 42 camp, auto-arrange gear and advance 150 seconds. Add a water tank at (42,38) with 10 L, pack the jugs and advance 100 seconds. The tank emptied and camp node 0 held 50 L with 100 L capacity. With personal water at zero and hydration at 4, a resident drew 0.5 L at (31,−12). The packed jugs had stood at (38,−13).

[packGear and utilitySpot](../../web/v02/weekend/simulation.js) remove the model and fall back to a supply location. [Infrastructure](../../web/v02/weekend/infrastructure.js) still maintains the camp reservoir. Transfer water to valid storage before packing or explain insufficient capacity. Suspend only the jug service until it is pitched again. Preserve the shared node's sanitation functions.

## 5. Switching off power puts five sleepers in a three-bed tent

**Medium priority.** Use the same camp. Assign two residents to a completed home-lane at (41,2), pack the two-bed tent and let the move finish. Use switchBuilding on the house, set all residents to 10 energy with full needs, then advance 85 seconds at half-second steps. All five were inside at (29,−10), the three-bed tent.

[Building controls](../../web/v02/weekend/building-controls.js) say “Switch power off”. [Rest selection](../../web/v02/weekend/simulation.js) excludes the house, then falls back to camp without checking bed occupancy. Separate electrical service from habitability and reserve a real bed per sleeper. Show an explicit temporary sleeping arrangement if no bed remains.

## Design opportunities

- **Mixed meals.** With two corn, two cowpeas and a log, the automatic camp kitchen reported “Missing 4 food.” A full kitchen with two pumpkin, two beans and water reported “Missing 6 greens.” Both manual recipes were ready. [Meal selection](../../web/v02/weekend/food-policy.js) deliberately excludes requested recipes. Let residents use mixed recipes when ordinary batches cannot run, especially before spoilage. Account for both ingredients in [surplus planning](../../web/v02/weekend/farm-surplus.js).
- **Apiaries and pollination.** Compare an orchard beside an apiary with the same orchard beside a warehouse, seed 42, over 72 hourly surveys. Both yielded the same bee index sequence of 3, 4, 5, 6. [Ecology](../../web/v02/weekend/ecology.js) models flowers, canopy and wild visitors. Managed hives produce honey independently. Tie hive output to forage and allow healthy hives to improve nearby pollination within existing caps.
- **Weekly roda.** [Meetings](../../web/v02/weekend/village-life.js) record concerns and [Neighbours](../../web/v02/weekend/village-life-ui.js) displays them. Give each actionable concern a link to the relevant management screen and revisit it at the next meeting using the original resident's current needs. Keep staffing autonomous.
