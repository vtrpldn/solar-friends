# Leafy greens and kitchen reserves over 100 days

[Explore the daily comparison](index.html) or inspect the [original results](../100-days/README.md).

We replayed the same five Story presets at revision `510ad89d` using the original measurement script, maps, five friends, R$10,000 starting funds, food targets, weekday jobs and one-second simulation steps. Grid power and emergency food purchases stayed off. Each run began from a fresh preset and continued for 100 days without intervention. To reproduce one CSV, run `node scripts/measure-ecovillage.mjs ipe 100 > /tmp/ipe.csv`. The five file names give the village IDs.

Automatic farm work can now leave ripe greens in the bed for up to one day while the village has both a drying batch and enough edible food to cover its fresh target. Kitchens try fresh meals first and can dry six kilograms of greens into four portions that last ten days. This comparison measures the combined effect of both changes.

| Village | Days with empty stores, before → after | Severe hunger in hours, before → after | Ending portions, before → after | Updated net cash (R$) |
|---|---:|---:|---:|---:|
| Praça do Ipê | 4 → 1 | 22.3 → 0 | 0 → 0 | 12,082.50 |
| Vila Girassol | 3 → 0 | 16.4 → 0 | 10 → 22 | 10,637.10 |
| Bosque das Letras | 2 → 2 | 10.8 → 4.3 | 7 → 3 | 11,884.60 |
| Pátio de Barro | 0 → 0 | 0 → 0 | 7 → 20 | 12,683.64 |
| Pomar da Serra | 0 → 0 | 0 → 0 | 11 → 30 | 11,043.84 |

Across 500 village-days, time without edible food fell from 108.9 to 18.0 game hours. Time with at least one resident below 5% fullness fell from 49.5 to 4.3 hours. Each village contributes at most one count per tick, regardless of how many residents are affected. The food measure counts whole edible portions in stock. A day counts as empty if this reached zero at any point.

The villages harvested 8,844 kg compared with 8,853 kg originally. Combined net cash rose from R$58,140.26 to R$58,331.68. All 500 daily saves loaded. No critical thirst or sampled power or sanitation failures occurred. Utility checks run every 20 ticks and can miss shorter problems.

Two villages remain vulnerable. Praça do Ipê ended day 100 without food after harvesting nothing on days 98–100. Bosque das Letras ran out on days 99 and 100 and finished with three servings. Its day-100 shortage accounts for all remaining severe hunger. The trial ends before the next harvest cycle and covers one deterministic run per preset.
