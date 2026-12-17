# Farming progression over 100 days

At revision `3e33da3c`, 10 residents finished at farming level three, 13 at four and two at five. Nina reached mastery in Praça do Ipê and Pomar da Serra. The [previous resident playtest](../residents-100-days/) had all 25 at level five. The runs also differ in other gameplay changes merged from main.

| Day | Level 0 | Level 1 | Level 2 | Level 3 | Level 4 | Level 5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 20 | 0 | 8 | 13 | 4 | 0 | 0 |
| 40 | 0 | 1 | 9 | 14 | 1 | 0 |
| 60 | 0 | 0 | 4 | 7 | 14 | 0 |
| 80 | 0 | 0 | 1 | 9 | 15 | 0 |
| 100 | 0 | 0 | 0 | 10 | 13 | 2 |

In a separate comparison on the merged game, Praça do Ipê kept at least three portions at the original learning rate. Slower farming progression with the original meal rule led to 1,382 empty ticks on day 100. Requiring four portions per resident before early meals brought the minimum to four portions village-wide. The lowest stock in any of the five final runs was four. There were no severe hunger or critical thirst ticks. These fixed scenarios do not guarantee outcomes on other maps.

[Progress by village](progress.csv) reports levels at each checkpoint and food and save measurements over the preceding ten days. Each village ran in story mode with emergency food orders and the grid off. All 500 daily saves reloaded. A separate check restored the 50 checkpoints and matched population, time, portions and cash. To repeat a village, use the following command with ipe, sol, livros, barro or pomar.

```sh
mkdir -p artifacts/fieldfood
SAVE_DIR=artifacts/fieldfood node scripts/measure-ecovillage.mjs ipe 100 > artifacts/fieldfood/ipe.csv
```
