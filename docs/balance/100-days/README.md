# Five established villages over 100 days

[Open the interactive comparison](index.html). Each CSV records one uninterrupted Story run at game revision `06e1d8b1`. The measurement script was added in `11d5065a`. No gameplay settings or rules were changed for the test.

To reproduce the measurements from the repository root, run the following command for each of `ipe`, `sol`, `livros`, `barro` and `pomar`, substituting the village ID in both places.

```sh
node scripts/measure-ecovillage.mjs ipe 100 > /tmp/ipe.csv
```

The runs use the same one-second step as fast Advance days. Daily checkpoints fall at 09:00 after 3,200 steps. The simulation continues from the live state after checking that a copy of each save loads. Each village has five friends, starts with R$10,000 and has weekday town work enabled. Grid power and emergency food purchases start disabled.

- Cash and food are checkpoint values. Net cash and harvest are cumulative changes since setup. Harvest measures kilograms removed from crop beds, including crops that still need cooking.
- Minimum portions and the three tick counts use every simulation step. Empty means zero whole edible portions in stock. Hunger and thirst count ticks when at least one resident has fullness below 5% or hydration below 10%, respectively. Multiply by 24/3200 to get game hours. A tick counts once even if several residents are affected.
- Power and sanitation counts use 160 samples per day. Power counts any active demand served at 99% or less. Sanitation counts a blocked system. Shorter outages between samples may be missed.
- These are individual scenarios. Differences between villages do not isolate the effects of biome or layout.

## Findings

| Village | Net cash (R$) | Harvest (kg) | Ending portions | Days with no food at some point | Hours of severe hunger |
|---|---:|---:|---:|---|---:|
| Praça do Ipê | 12,091.12 | 1,785 | 0 | 52, 98–100 | 22.3 |
| Vila Girassol | 10,745.20 | 1,776 | 10 | 52–54 | 16.4 |
| Bosque das Letras | 11,861.48 | 1,794 | 7 | 99–100 | 10.8 |
| Pátio de Barro | 12,721.40 | 1,722 | 7 | None | 0 |
| Pomar da Serra | 10,721.06 | 1,776 | 11 | None | 0 |

The two villages that never ran out still fell to one and two portions respectively. Praça do Ipê ended with four residents at zero fullness while all 64 beds were growing. Bosque das Letras harvested the most yet still ran out on two days. A useful follow-up experiment would stagger planting dates while keeping the same food budget, maps and resident assignments.

Every daily save loaded. No critical thirst, power shortfalls or sanitation blockages were observed at the recorded intervals.
