# Solar Friends systems review · 17 December 2026

Reviewed revision `460c8ffd` in a separate worktree. These are headless Story simulation probes using `scripts/fixtures.mjs` and source inspection. No browser playthrough or balance study was performed. The four passes cover 33 findings. Items 6–8 are design opportunities.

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

## Third pass · eight additional findings

### 19. Cancelling a house plan can block food deliveries

**High · construction and food security.** Start seed 0 with five residents, R$500,000, 45 meals, no other materials, delivery only and emergency shopping off. Plan home-lane at (40,39). Advance in half-second steps until all materials arrive. At 3,628 seconds, work was still zero and stores held 15 units. Cancelling returned 1,145 units, pushing storage to 1,160 of 600. A food supply run failed. With emergency shopping re-enabled, the village ran out of meals within the next 2,400 seconds with over R$486,000 left.

[Construction deliveries](../../web/v02/weekend/deliveries.js) bypass general storage. [Cancellation](../../web/v02/weekend/simulation.js) moves the entire delivery into it. Keep excess materials staged on site for collection or offer a supplier return. Verify that grocery deliveries still work after cancellation.

### 20. A resident can leave for work carrying a sleeping tent

**High · arrival and jobs.** On seed 42 with camp unset, run prepareCamp and arrangeGear. At 10.8 seconds Bento was carrying the second sleeping tent. Request an eight-hour shift. After another 150 seconds he was away, still holding the load. The other eight pieces had arrived and setup was waiting on him.

[Shift eligibility](../../web/v02/weekend/outside-work.js) checks ordinary cargo. [Camp setup](../../web/v02/weekend/simulation.js) tracks this load separately under unpack. Defer departure until delivery or hand the load to a local before departure. Check that an upcoming shift still starts after handoff.

### 21. Adding an empty tank can cut off a supplied kitchen

**High · automatic plumbing.** On seed 0 put a kitchen at (40,39) and a tank with 300 L at (30,39). Run automatic connections and 100 one-second infrastructure steps without resident hauling. The kitchen received 6 L. Repeat with an empty tank at (44,39). The new link replaced the original one. The kitchen received nothing while the original tank retained 282 L.

[Automatic connections](../../web/v02/weekend/auto-utilities.js) choose the nearest source. Let automatic supply fall back to another enabled source with usable water above reserve. Preserve manual links. Resident hauling can mask this failure in normal play.

### 22. Reclaimed water immediately counts as drinking water

**Design gap · water quality.** On seed 0 disable camp water replenishment, empty the fresh supply and give a wetland at (36,2) 20 L of greywater. Set the first resident to 1 hydration with an empty bottle. After 34.6 seconds in 0.1-second steps the resident had consumed half a litre and reached 20 hydration.

[Wetland processing](../../web/v02/weekend/infrastructure.js) converts 85% of the input to the same supply used by [residents](../../web/v02/weekend/resident-needs.js). Decide whether reclaimed water should serve irrigation separately or whether the wetland represents a complete treatment chain. Make that choice visible in the water inspector.

### 23. Advance Days counts livestock water as clean village supply

**Medium · reporting.** Take a seed 0 village snapshot with an empty camp tank and a goat pasture. Add 40 L to the trough and move the clock forward one day for the summary. Clean water rose from 0 to 40 L. The HUD still reported zero drinking litres and the urgent drinking water alert remained active. This isolates the summary calculation without simulating a full day.

[Skip summaries](../../web/v02/weekend/time-skip-summary.js) sum fresh water across nodes, including troughs and disabled sites. Use the [HUD availability calculation](../../web/v02/weekend/basic-needs.js) for drinking water and report livestock reserves separately.

### 24. A kitchen waiting for electricity can show no power demand

**Medium · alerts.** On seed 0 with the grid off, 23 food ingredients, no other stock or wood and emergency shopping off, supply a kitchen at (40,39) with 6 L and queue meals. After 60 seconds the kitchen was waiting for power. The network inspector identified the issue, but the HUD showed No demand at 0 W and there were no village alerts.

[Power metering](../../web/v02/weekend/infrastructure.js) depends on worker activity. [Scheduling](../../web/v02/weekend/simulation.js) can withhold the worker until power is available. Keep measured draw accurate and surface sustained unmet requests in [alerts](../../web/v02/weekend/village-alerts.js), excluding deliberate shutdowns.

### 25. An unfunded planting order can prevent changing crops

**Medium · field management.** On seed 0 with R$1,000, 20 meals and no seeds, plan a 2×2 corn field at (35,24) with input buying enabled. Mark bed zero prepared, queue planting and turn off input buying before the next tick. After 45 seconds the job was waiting for seeds with no pickup and zero work. Switching to beans, expanding to 2×3 and demolishing the field were all refused.

[Field operations](../../web/v02/weekend/simulation.js) guard active work, and [field controls](../../web/v02/weekend/cultivation-ui.js) offer no cancellation for this wait. Sourcing corn seed can unblock it. Allow switching crops or abandoning an unstarted job without the planner instantly restoring it.

### 26. Restoring Shared trip only can silently exclude commuters

**Medium · trade.** Queue surplus from one unit of corn with emergency shopping off. Send the first resident to a day shift and advance 200 seconds. The sale completed for R$2. Repeat after applying both routing button changes, first Allow dedicated trip and then Wait for shared trip. The resident left, the sale stayed queued and no income arrived. Both runs displayed the same routing state. The probe applied the button handler's state changes directly.

[Routing controls](../../web/v02/weekend/economy-controls.js) set manualDispatch in both directions. [Commuter packing](../../web/v02/weekend/physical-trade.js) rejects every manually flagged order. Keep the player's routing preference separate from eligibility for a commuter's basket. Verify that a shared-only order never starts a dedicated trip.

## Fourth pass · seven additional findings

The first three cases use seed 0 with a completed bridge at (9,19) and a narrow lane house at (4,39). Both placements pass the placement checks in that order. The house becomes unreachable from the village stock point when the bridge disappears.

### 27. Residents can demolish their only route home

**High · navigation.** Welcome Joana into the house and advance in 0.1-second steps until she and Iara start their welcome break at 87.5 seconds. Request bridge demolition. After 500 more seconds the bridge was gone. Cauã was at (5.5,44) with no route back to stock. He was still cut off 1,500 seconds later. No resident positions were set manually.

[Removal checks](../../web/v02/weekend/building-lifecycle.js) allow the work without checking connectivity. Preview the lost routes before accepting removal. Recheck before the last section comes out, since workers and residents may have crossed during dismantling. Give anyone on the isolated side a chance to return.

### 28. Camp diners can eat from a pantry across a disconnected river

**High · food logistics.** In a fresh copy of the setup, zero stock including wood, disable emergency shopping and put four meals on the house shelf using deliverToStore. Demolish the bridge and advance 250 seconds. Confirm that the route to the house is gone and all four meals remain there. Set Iara's hunger to 1. At 273.4 seconds she finished eating at (33,−13), hunger reached 90 and the distant pantry held three meals.

When [meal selection](../../web/v02/weekend/resident-needs.js) finds no reachable shelf, it can send someone to camp. [Meal consumption](../../web/v02/weekend/food-storage.js) with no shelf specified draws from the whole village. Restrict the fallback to accessible supplies and tell players where unreachable reserves are stored.

### 29. The same isolated bed is valid for a resident and invalid for an applicant

**Medium · housing.** Repeat case 27. After demolition, Joana still had her address and one bed remained. The next applicant had no eligible homes. In another run at the same point, assignHome accepted Iara for the remaining bed.

The [community overview](../../web/v02/weekend/community-overview.js) counts vacancies in enabled homes. [Invitation and assignment](../../web/v02/weekend/simulation.js) apply different route checks. Show accessible vacancies separately and flag existing assignments when access disappears. Check the resident's route before confirming a move.

### 30. Five people can carry plates for one serving

**Medium · shared meals.** Seed 42, no stock except one meal, emergency shopping off. Prepare camp and auto-arrange gear. Once setup finishes, set the clock to noon and all five hunger meters to 12. Within 17.1 seconds all five lunch tasks were marked plated while the meal was still in stock. Nina ate. The other four received “No serving left here” and after 90 seconds all four had hunger below 8.

[Meal tasks](../../web/v02/weekend/resident-needs.js) set the plate flag at pickup and debit food after eating. [The renderer](../../web/v02/weekend/game.js) uses that flag to show a plate. Reserve a real portion when collecting it. Keep that portion with the diner through seating, interruptions and saves. Check that unserved residents can immediately seek alternatives.

### 31. Rehousing goats resets their health

**Medium · husbandry.** Seed 0, 45 meals, no other stock, no emergency shopping. Add a goat pasture at (40,39) and an empty one at (35,39). Set the first herd to 10% health, demolish its pasture and advance 400 seconds. Two goats entered stock. Queue milk at the empty pen. One second later the same pair had 99.995% health with zero feed and water.

[Demolition](../../web/v02/weekend/building-lifecycle.js) preserves a count of animals. [Health and care](../../web/v02/weekend/animal-care.js) belong to the pen. Carry the herd's condition through relocation and give animals waiting for a pen a temporary care arrangement.

### 32. Serving four course lunches pays exactly as much as serving none

**Medium · event accounting.** Isolate the community scheduler on seed 0 with Iara teaching at an outdoor classroom on day 5. Advance hourly from 09:00 through 16:00, crediting her attendance for all six teaching hours. Six participants came. With zero meals the course earned R$570. With four, it consumed all four, earned R$570 and reported “no lunch to offer”. With twenty, it consumed six and earned R$720.

[Course settlement](../../web/v02/weekend/village-life.js) applies one price to everyone despite tracking individual portions. At the [advertised rates](../../web/v02/weekend/village-life-ui.js), four lunches and two base fees would earn R$670. Alternatively, let players choose to skip lunch if they cannot cover everyone. Report the actual number served.

### 33. A fishing crew can head out too late to set the net

**Medium · scheduling.** Seed 17, ocean reach 32, pier at x=16 on the generated pier row. Queue a high-tide net at simulation time 1,002 seconds with 43 game minutes left in the window. Iara boarded about 88 seconds later. The tide closed during rowing. She cast after closing, immediately hauled the net back and stepped ashore about 133 seconds after the order. The operation still had zero work.

[Dispatch](../../web/v02/weekend/simulation.js) checks the current tide. [The voyage](../../web/v02/weekend/canoe.js) checks again once fishing starts. Compare remaining time with boarding, rowing and casting before launch. Wait ashore if no work is possible. Keep the existing ability to carry partial progress into the next tide.

As a control, saves sampled at every stage transition of a separate line-fishing trip on the same coastal setup loaded successfully. These checks exercise simulation state and source code. They do not assess the rendered animations.
