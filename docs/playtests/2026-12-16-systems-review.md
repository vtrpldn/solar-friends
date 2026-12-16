# Solar Friends systems review · 16 December 2026

The review covered the desktop game in `web/v02/weekend/`. The starting point was `e2f4e3dd`, which already included building storage and local stock runs.

## Changes players can see

| Area | What changed |
| --- | --- |
| Audio | Music starts at zero on each launch. The Music slider under **View & options → Sound** turns it on for that session. Interaction sounds retain their own setting. Muted music stops scheduling notes. |
| Resident routines | Washing at the river uses one litre. An empty source or shelf no longer counts as a successful wash, drink or meal. Water jobs release residents when the tank fills or the source empties before collection. |
| Crafting and storage | Moving a half-finished batch sends the worker to collect it from the old workshop. Craftspeople resume their jobs before volunteering for routine restocking. Other residents can use a side entrance while the bench is busy. |
| Kitchens and food | Cooking accounts for the space freed by its ingredients, other batches on the way and the outdoor scrap heap. Carried portions stay in the village reserve. Separate food lots keep ageing during the trip. |
| Water, power and sanitation | Pumps can draw from a second wet well when the nearer one is dry. Power use reflects actual pumping time. Local generation takes priority and a usable home toilet counts toward sanitation. |
| Trade and work | Bulk quotes split quantities at price changes. Outbound and return loads have separate dispatch decisions. The village reserves space for usable returns and orders replacements based on the surviving purchase. A favour and a paid shift cannot be booked together. |
| Simulation and drawing | Route checks consider fewer nearby obstacles, planners reuse recipe lists and skip wild trees, and field resizing matches beds by position. The renderer skips redundant building updates between simulation ticks and reuses standing tree transforms until the terrain changes. |

## Checks that caught problems

- A routing shortcut changed five reference saves on the first accelerated tick. Initializing navigation after natural land appears and rechecking field geometry before routing restored all 13 accelerated reference cases for the isolated optimization. The 13 uncached runs also matched.
- The upkeep test counted only tools immediately available on shelves. It now counts the tool pack being carried as well, checks all four packs are accounted for and confirms the repair budget and parts remain untouched.
- The old audio test expected music after the first pointer action. Its replacement checks silent launch even with a saved high volume, interaction effects, opt-in playback, tab suspension and muting.
- New checks cover transfers of food and unfinished crafts, the water and power used for partial pump cycles, trade reservations and mutually exclusive work bookings. In one test, four of twelve incoming portions spoil. The remaining eight satisfy an eight-portion target and leave twelve of twenty free storage slots for timber.

## The warehouse door

During a ten-day run of Vila Girassol, four tired residents carrying materials circled the same warehouse door. They ran out of energy while holding goods, which kept them from eating, sleeping and leaving for scheduled shifts. The village still had food. Stock totals alone would have missed the problem.

In fast mode a one-second sidestep could undo the entire forward step. The sidestep now tapers as a walker brakes. In a replay of the affected state at game second 4,800, all four residents unloaded within 12 simulated seconds. The previous movement code left all four carrying their loads at that point. With the same starting preset, the ten-day gain in savings rose from R$271 to R$1,156. `verify-v02-stalled-walks.mjs` recreates the approach from four directions.

## Performance


Local headless **Advance days** timings, best of three runs, on a new seed-42 Story village at the entrance. These measure simulation time. Frame rate depends on the browser, hardware and scene.

| Advance days setting | Starting revision `e2f4e3dd` | Final game code `413b6a45` | Time saved |
| --- | ---: | ---: | ---: |
| Paced, 2 days | 3.129 s | 1.728 s | 45% |
| Fast, 6 days | 2.775 s | 1.234 s | 56% |

Run the following command in each checkout with the other checks stopped.

```sh
node scripts/benchmark-v02-advance-days.mjs --paced 2 --fast 6 --runs 3
```

Repeated runs at each revision produced identical saves for the same pace. An isolated comparison of the performance changes also preserved the original save hashes. The complete update changes simulation outcomes through the resource, scheduling and movement fixes, so the final saves differ from the starting revision.

## Verification

- The local in-app browser showed Music at zero and the existing interaction sound volume. Browser checks also covered desktop controls, resident selection, construction and crop management, art styles, the camera, pausing and frame pacing.
- `npm run check -- --syntax --soak` passed all 201 checks, including the eight extended simulations. Coverage included terrain, weather, roads, wildlife, farming, animal care, utilities, routines, relationships, construction, maintenance, economy, inventory ownership, save slots and restoration.
- Three 30-day starts covered default, tight-budget and remote villages. A separate two-week unattended test sampled hunger and hydration hourly. A previously stranded, cash-poor save recovered to R$431.07 by day three.
- After the warehouse adjustment, all 180 affected checks, the time-skip comparison and the site build passed. The commands were `npm run check:changed -- --base origin/main`, `node scripts/verify-v02-time-skip.mjs` and `npm run build:site`. Exact day skips matched the persisted state of natural play for one and two days. Paced and fast runs checked construction progress and reloads independently.
- `node scripts/verify-v02-ecovillages.mjs --days=10` loaded all five presets in Story and Sandbox, then ran the Story versions for ten days. Power, sanitation and food were sampled every 20 simulated seconds. The game checked each save daily. These are finite runs with the preset settings, so longer droughts and custom player strategies can still lead to shortages.

| Story preset | Cumulative harvest at day 10 | Portions left | Cash change |
| --- | ---: | ---: | ---: |
| Praça do Ipê | 205 kg | 32 | +R$1,614 |
| Vila Girassol | 177 kg | 26 | +R$1,156 |
| Bosque das Letras | 205 kg | 28 | +R$1,414 |
| Pátio de Barro | 169 kg | 19 | +R$1,428 |
| Pomar da Serra | 205 kg | 29 | +R$993 |
