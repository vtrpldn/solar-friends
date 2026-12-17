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

## Second pass · ten additional findings

These probes used the same revision and the simulation fixtures. Where a probe sets a condition directly, it establishes what happens once that state exists. It does not establish how often a player will reach it. No player saves were used.

### 9. A valid village can write a save that fails to load

**Critical · save integrity.** Set the soil fertility of one finished coffee plot, quintal or orchard to 0.69. Each fixture passes a save and reload before the next tick. Advance 0.1 seconds without compost and reload again. The orchard passes. Coffee and quintal both fail with the reason `Upkeep`.

[Upkeep](../../web/v02/weekend/asset-upkeep.js) schedules 0.25 kg per square metre, rounded up. [Crop areas](../../web/v02/weekend/biological-production.js) give 36 kg for coffee, 25 kg for quintal and 16 kg for an orchard. The validator accepts at most 16. A mulched quintal avoids the normal harvest fertility loss. Collecting its prunings removes that protection.

Use the same crop-specific calculation for planning and validation. Check a save while materials are missing, after pickup and after application. Test existing rejected saves against the corrected validator before asking anyone to restart.

### 10. Reloading during a move drops the resident's address

**High · persistence.** Assign Iara to a completed home-lane at (40,39) in a seed 0 village. Queue a move to (50,50) and reload before a worker starts. The save loads but her home changes from 1 to null. With salvage queued instead, undoing immediately kept her assignment. Saving, reloading and undoing the same order lost it.

[restoreHomeAssignments](../../web/v02/weekend/simulation.js) uses availableHomes, which excludes every pending removal, including relocations. Keep existing assignments through a move or reversible dismantling. Block new occupants separately. Release assignments when demolition actually finishes.

### 11. Expanding a field silently changes crops and irrigation

**High · farming.** On seed 0 at the clearing, place a 2×2 field at (35,24), rotating corn and cowpeas, irrigation off, input purchases on. Resize to 3×3 while paused. The two existing beds retain their settings. All four new beds default to greens with irrigation on and no alternating crop. Automatic purchases remain enabled for the field.

[resizeField](../../web/v02/weekend/simulation.js) copies retained beds over defaults. Keep the original planting plan for expansion or preview the new rows and let the player choose before residents order inputs.

### 12. Salvage can become irreversible before capacity is checked

**High · construction.** In a village with empty stores and no other buildings, salvage a finished home-lane. The order is accepted. In a focused removalStep test, set remaining labour to 0.1 seconds and provide a worker already at the site. Progress reaches 100% and waits for storage. Undo is refused. The home returns 777 units but only 600 spaces survive removal. A home-shared returns 3,144 units, requiring five additional 600-space warehouses even with no other inventory.

The [confirmation](../../web/v02/weekend/building-decisions.js) lists materials but omits the capacity shortfall. [Removal](../../web/v02/weekend/building-lifecycle.js) checks capacity at completion. Show the post-removal shortfall before committing. Allow staged recovery or a deliberate choice to discard excess material if space disappears.

### 13. An empty refrigerator cannot help an overloaded one

**High · food storage.** Supply two powered, upgraded kitchens with 80 L of cooling each. Put 60 units of ingredients in kitchen one. After cooling, 40 units were chilled, 20 were warm, and the other 80 L remained unused. The stock planner offered no transfer. In a second probe, it offered to carry four litres of milk from a warehouse to a powered kitchen, but skipped the same milk in a shaded food safe.

[Preservation jobs](../../web/v02/weekend/stores.js) exclude every source with powered cooling or a shaded safe. Compare each lot's actual protection with the destination and reserve available litres for the journey. Avoid moving goods between equally effective shelves.

### 14. The two maintenance budgets can authorize a stranded purchase

**High · spending.** Give a battery bank eight years of age, one electrical pack in stores, R$20,000 in savings, delivery only, a R$7,000 shopping budget and the default R$100 daily materials allowance. [Restocking](../../web/v02/weekend/simulation.js) paid R$6,044.60 for a battery and delivery. After arrival the [service job](../../web/v02/weekend/asset-upkeep.js) remained at zero work. Its parts are valued at R$6,036. Even a fresh daily allowance cannot cover it.

Both limits were respected individually. Before a purchase, distinguish a daily allowance already used up from one permanently below the cost of a single job. Show the exact minimum and offer an explicit exception or defer the order.

### 15. Explicitly requested service loses access to shopping

**Medium · ambiguous controls.** Give a warehouse 85% condition, a tool pack, no fasteners, delivery only and R$200 for upkeep shopping. Request service manually. With automatic upkeep on, the village ordered fasteners for R$74.60. With it off, the request was accepted and spent zero in the same 15 seconds. The status suggested missing parts or a higher budget.

[Service labour](../../web/v02/weekend/asset-upkeep.js) accepts requested jobs independently of automatic upkeep. [Shopping](../../web/v02/weekend/simulation.js) excludes them when automation is off. Either let explicit requests use the separate allowance or state that shopping is paused in the order confirmation.

### 16. Zero-condition kitchens still run at full speed

**Medium · maintenance design.** Compare otherwise identical seed 0 kitchens with 0% and 100% condition, automatic upkeep and cooking off, 25 ingredients, water and biogas available. Manually queue one meal batch. Both delivered four meals at 133.6 simulation seconds, even though the worn kitchen had a service factor of zero.

[Asset condition](../../web/v02/weekend/asset-upkeep.js) influences generators, pumps, salvage and some comfort effects. [Kitchen labour](../../web/v02/weekend/simulation.js) lacks an equivalent consequence. Define how damage affects kitchen service and show the effect in the inspector. A slower fallback stove could preserve emergency cooking.

### 17. A finished road can lengthen the same walk

**Medium · route choice.** On seed 0, walk Iara from (49,51) to (57,51) at full energy in 0.1-second steps. Open ground and a straight paved route both took 10.1 simulation seconds. Put seven finished road cells alongside the route at z=50 instead. The chosen route grew from 8 to about 8.50 cells and took 10.7 seconds.

[Route scoring and movement](../../web/v02/weekend/simulation.js) discount road cells to 65% of normal cost and worn tracks to 80%, but ordinary movement speed ignores the surface. Align the chosen route with actual travel time or give the detour an explicit comfort or effort benefit.

### 18. A mutirão can charge a day of work for zero progress

**Medium · neighbour agreements.** Set a house to 98% complete. The estimated contribution is zero, but the game accepts two helpers for day 5. Advance the community scheduler from 08:00 through 16:00 with materials ready and the project held at 98%. The neighbours ate two meals, logged 0.0 hours of work and added one day of debt.

[The event rules](../../web/v02/weekend/village-life.js) stop helpers at 97% but accept bookings until completion. Prevent zero-work bookings and recheck before departure. If the intent is to charge for attendance, explain that distinction and allow reassignment when work runs out.
