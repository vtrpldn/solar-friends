# Electricity in Campinas, 2026

Solar Friends models one ordinary residential, single-phase Grupo B meter shared by the village. The existing connection can supply up to 4 kW. Both the shared meter and its capacity are design assumptions. Living in the countryside does not automatically grant the village an agricultural or social tariff.

## Price and monthly minimum

[ARSESP’s 2026 tariff guide, table 6, p. 22](https://www.arsesp.sp.gov.br/Documentosgerais/Cartilha%20Tarifas%20de%20Fornecimento%20de%20Energia%20El%C3%A9trica%2021-09-26.pdf#page=22) gives CPFL Paulista’s conventional residential tariff as R$ 0.739/kWh, effective 8 April 2026 under REH 3579/2026. [CPFL explains the 2026 adjustment](https://www.cpfl.com.br/tarifa-paulista-2026). The game assumes a green tariff flag and a flat 22% tax share of the final price. Dividing the published rate by 0.78 and rounding gives **R$ 0.95/kWh**. The tax share is an estimate. Actual taxes, flag surcharges and municipal public lighting charges vary.

[ANEEL Resolution 1000/2021, articles 290–291](https://www2.aneel.gov.br/cedoc/ren20211000.pdf#page=128) and [ANEEL’s tariff FAQ](https://www.gov.br/aneel/pt-br/acesso-a-informacao/perguntas-frequentes/assuntos/tarifas/bandeiras-tarifarias/faq-bandeiras-tarifarias) describe the availability minimum. For ordinary single-phase service it corresponds to 30 kWh per billing cycle. Metered imports count toward it.

## In the simulation

The game charges for imported energy as it is used, after local generation and batteries. At the end of each 30-day cycle it collects any remaining difference between the minimum and the imports already charged. A fixed cycle and prorating by connected time simplify billing and let the player leave the grid at any time.

| Time connected in cycle | Grid imports | Metered cost | Additional amount due | Cycle total |
| --- | ---: | ---: | ---: | ---: |
| 30 days | 0 kWh | R$ 0.00 | R$ 28.50 | R$ 28.50 |
| 30 days | 18 kWh | R$ 17.10 | R$ 11.40 | R$ 28.50 |
| 30 days | 36 kWh | R$ 34.20 | R$ 0.00 | R$ 34.20 |
| 15 days | 0 kWh | R$ 0.00 | R$ 14.25 | R$ 14.25 |
| 0 days | 0 kWh | R$ 0.00 | R$ 0.00 | R$ 0.00 |

Switching off the grid stops accrual and preserves the current cycle. A shortfall at settlement carries forward and is paid automatically as money becomes available. Funds committed to freight remain protected. Ledger entries use whole centavos and carry fractions into later electricity payments. The simulation omits interest and reconnection fees. Sandbox has no electricity charges.

## Selling the surplus

Energy the village generates beyond its loads and batteries goes to the grid, up to the 4 kW connection, and becomes credits under [Lei 14.300/2022](https://www.gov.br/mme/pt-br/acesso-a-informacao/legislacao/leis/lei-n-14-300-2022.pdf). Article 27 leaves 60% of the distribution charge ("Fio B") uncompensated in 2026; [Canal Solar puts that share at R$ 0.1239/kWh for CPFL Paulista](https://canalsolar.com.br/consumidores-60-do-fio-b-2026/). With the same 22% tax share a credit is worth **R$ 0.79/kWh** (`CREDIT_VALUE`).

When a billing cycle closes, credits first offset imports above the 30 kWh minimum, which article 16 keeps payable. The player can keep the rest banked or share it through a shared-generation cooperative (article 1, X). Members of such schemes are commonly offered around 20% off, so the village receives 80% of the credit's value, **R$ 0.63/kWh**. That discount is an assumption, not a quote. The 60-month expiry of credits, the yearly rise of the uncompensated share after 2026, and cooperative fees are left out.

## Power cuts

ANEEL counted [4.66 interruptions and 9.3 hours without power per consumer in 2025](https://agenciainfra.com/blog/frequencia-de-interrupcoes-de-energia-caiu-em-2025-diz-aneel-veja-ranking/). The village is assumed to sit at the end of a rural feeder with about twice as many: a 5% chance on a wet day, 1.5% on a dry one, lasting half an hour to six hours. None happen in the first ten days. Draws depend on the land seed and the date, so Advance days and reloads meet the same cuts. A severe storm (`s.storms.active` with severity above 0.8) may also bring the line down for about 7 to 8 hours, likelier the stronger it is; weaker storms leave the line up. `cutGrid(s, hours, cause)` in `grid-outages.js` starts a cut from any other event.

During a cut nothing is imported or exported. Generation and batteries keep working.

## Priorities and backup

Each consumer is essential, normal or spare-power-only. Essential loads are served first. The battery backup setting holds back 25, 50 or 75% of capacity: normal loads import rather than touch it, and only essential loads use it, when the grid can't supply them. Spare loads run on fresh surplus or the grid and never drain batteries.

## Cables and pipes

A finished building joins any other within 30 m by cable and within 60 m by pipe at no charge, and passes the service along. Farther ones stay separate until the player runs a line from the building's Overview or the Power and Water pages. A line takes one electrical pack or pipe kit and about one person-hour per 8 m; supplies missing from the stores are bought at catalog prices with normal freight. The alternatives are local generation, a nearby tank or well, or residents carrying water. The two free distances (one overhead span; part of a 100 m pipe roll) and the labour are engineering assumptions. Villages saved before lines existed keep all their long connections.

## Wear

Pumps, generators, kitchens and workshops work at full strength above 95% condition, 90% at 70, about 35% near 15, and stop below that. Kitchens and workshops never fall below half speed. Roofs under 50% leak in the rain, which costs sleep and shortens the life of food stored there. Service is due below a village-wide or per-building threshold: 85, 70 or 45%. Under 40% it becomes an overhaul with twice the work and extra parts. Intervals and curves are engineering assumptions.
