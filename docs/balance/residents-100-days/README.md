# Resident decisions over 100 days

[Explore the charts and individual residents](index.html). The original run uses the [agricultural planning baseline](../harvest-100-days/). The updated simulation uses revision `1e8d42d8`. Each run covers the same five fixed story villages, with no player intervention, grid connection or emergency food orders.

| Five villages combined | Agricultural planning | First resident playtest | With early meals deferred during shortages |
| --- | ---: | ---: | ---: |
| Hours without portions | 18.03 | 26.03 | 0 |
| Hours with someone below 5% fullness | 4.34 | 20.64 | 0 |
| Harvest in kg | 8,844 | 8,835 | 8,862 |
| Net cash in R$ | 58,331.68 | 58,475.22 | 58,566.54 |

In the first resident playtest, Praça do Ipê ran out on day 99. All 64 beds were still growing at the end of day 100. With less than a day of food left, automatic food management now defers early meals until fullness drops below 30%. The rerun started from day one. Praça do Ipê and Bosque das Letras each reached one portion at their lowest point. Other maps and longer seasons may still produce shortages.

All 500 daily saves reloaded. A separate check restored 50 ten-day checkpoints and matched cash, population, elapsed time and portions. No critical thirst, sampled power shortfalls or sanitation blocks were recorded. These tests use 3,200 one-second steps per day. They cover these five scenarios only.

## Resident observations

The 25 residents completed 4,088 operations. All reached level five in farming and 19 reached level five in cooking. The starting layouts provide little practice in construction and animal care. The farming cap leaves little room for late-game specialization.

The JSON files contain measurements for the updated run. Earlier agricultural runs did not collect individual statistics. Distance sums on-map movements up to two units per step, excluding canoe trips, town and time away at outside jobs. Empty-handed travel includes personal errands. It cannot by itself measure wasted travel. Work counts selected action states and excludes outside employment. Idle counts only the idle action. Social, low energy and unmet needs can overlap other categories. An unmet need is any need below 15%.

Residents resumed the same assignment after 5,340 of 10,642 interruption reminders. A cleared or expired reminder can mean someone else finished the task. Operation durations include time waiting in the queue. Skill tables use the day 100 saves.

## Repeat a village

From the repository root, choose one of `ipe`, `sol`, `livros`, `barro` or `pomar`.

```sh
mkdir -p artifacts/reserve
RESIDENT_REPORT=artifacts/reserve/ipe.json SAVE_DIR=artifacts/reserve node scripts/measure-ecovillage.mjs ipe 100 > artifacts/reserve/ipe.csv
```
