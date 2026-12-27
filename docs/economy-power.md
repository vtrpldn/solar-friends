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

ANEEL counted [4.66 interruptions and 9.3 hours without power per consumer in 2025](https://agenciainfra.com/blog/frequencia-de-interrupcoes-de-energia-caiu-em-2025-diz-aneel-veja-ranking/), about two hours each. The village is assumed to sit at the end of a rural feeder and do somewhat worse: about seven cuts and 20 hours a year in all. Around five are ordinary faults, a 2.2% chance on a wet day and 1% on a dry one, lasting 20 minutes to 4.5 hours. None happen in the first ten days.

The other two or so come from storms (`s.storms.active`), tuned against 4 to 10 storms a year. Below 0.4 on the storm scale the line holds. Above that the chance of a cut rises evenly to certain at 1, and repairs take 2 to 10 hours. How much worse than average a rural feeder does, and the split between storms and other faults, are assumptions. Draws depend on the land seed and the date, so Advance days and reloads meet the same cuts. `cutGrid(s, hours, cause)` in `grid-outages.js` starts a cut from any other event.

During a cut nothing is imported or exported. Generation and batteries keep working.

## Priorities and backup

Each consumer is essential, normal or spare-power-only. Essential loads are served first. The battery backup setting holds back 25, 50 or 75% of capacity: normal loads import rather than touch it, and only essential loads use it, when the grid can't supply them. Spare loads run on fresh surplus or the grid and never drain batteries.

## Cables and pipes

A finished building joins any other within 30 m by cable and within 60 m by pipe at no charge, and passes the service along. Farther ones stay separate until the player runs a line from the building's Overview or the Power and Water pages. A line takes one electrical pack or pipe kit per 8 m; supplies missing from the stores are bought at catalog prices with normal freight. The alternatives are local generation, a nearby tank or well, or residents carrying water. The two free distances (one overhead span; part of a 100 m pipe roll) are engineering assumptions.

Lines are buried by hand: 8 person-hours per 8 m of cable, 5 per 8 m of pipe. SINAPI allows [3.96 labourer-hours to dig a cubic metre of trench](https://orcamentor.com/composicao/93358/) and [0.79 to refill it](https://orcamentor.com/composicao/93382/). The trench is taken as 30 cm wide, 70 cm deep for cable and 40 cm for pipe, plus a little time to lay the line; those dimensions are assumptions. A 60 m cable is therefore about eight days' work for one resident. The player can hire two labourers instead, at SINAPI's R$ 32.18 an hour each including charges (`LABOURER_RATE`). They come a day later, work from 8:00 to 16:00 and finish the same cable in four days. Villages saved before lines existed keep all their long connections.

## Batteries

A battery takes in or gives out at most half its capacity an hour, 2 kW for each 4 kWh unit. A comparable [EPEVER 4.8 kWh lithium unit](https://epever.com/wp-content/uploads/2023/09/LFP4.8KWH48V-P20R3-EN.pdf) lists 50 A of its 100 Ah for charging and for continuous discharge. It also lists over 6,000 cycles. Capacity falls to 80% over eight years, when the battery is due for replacement; [Intelbras gives its 4.8 kWh unit a life of over eight years](https://backend.intelbras.com/sites/default/files/2023-09/Datasheet%20EBL%204800_V1.pdf). Ageing follows the calendar, not the number of cycles.

## Water and waste rates

| What | Rate | Basis |
|---|---:|---|
| River or well pump | 600 L/h at 0.18 kW | Engineering assumption for a small household pump |
| Groundwater well refilling | 250 L/h, less in dry worlds | [WaterAid](https://www.pseau.org/outils/ouvrages/wateraid_hand_dug_wells_2013.pdf): a dug well with a handpump serves about 300 people; taken at 20 L each a day |
| Pipe flow | 800 L/h | Hazen-Williams for a 25 mm polyethylene pipe, 60 m long, with 2 m of head |
| Desalination | 24 L/h at 0.18 kW | Engineering assumption for a small reverse-osmosis unit |
| Reed bed | 10 L/h (240 L a day), 85% recovered | [UN-Habitat](https://unhabitat.org/sites/default/files/download-manager-files/Constructed%20Wetlands%20Manual.pdf) sizes beds at 1 to 2 m² per person; the rate and recovery are assumptions |
| Biodigester, banana circle | 100 L a day | [Embrapa](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1118875/1/Fossabiodigestoraperguntaserespostas...doc70.pdf): the five-person biodigester takes about 100 L a day. The banana circle is assumed equal |

Treatment is modeled as flow through a working tank: what comes in pushes out water that has already been there for days. The weeks a new reed bed or digester needs to establish are left out.

Biogas is different, because the wait matters to the cook. Sewage stays in the digester for 20 days on average (Embrapa's minimum) and gives 5 L of gas per litre as it breaks down. That is about 25 L per person per day, in [SSWM's realistic range of 20 to 30](https://www.sswm.info/content/anaerobic-digestion-small-scale). SSWM puts cooking at 300 to 900 L per person per day, so toilets alone only stretch the firewood; organic residues give more.

## Wear

Pumps, hydro generators, kitchens and workshops work at full strength above 95% condition, 90% at 70, about 35% near 15, and stop below that. Kitchens and workshops never fall below half speed. Panels have no moving parts and never stop: they fall to 90% at 70 and 55% at zero, reached after about 20 months without cleaning. Brazilian studies [collected by UFMG](https://repositorio.ufmg.br//bitstreams/f7b292f5-0aea-4d4f-a0cb-f930f90f6318/download) found 14% lost over a dry season, and 48.5% less energy than seven years earlier at a plant with no recorded cleaning. Roofs under 50% leak in the rain, which costs sleep and shortens the life of food stored there.

Service is due below a village-wide or per-building threshold: 85, 70 or 45%. Condition falls 30 points per interval:

| Equipment | Days between services | Basis |
|---|---:|---|
| Homes, sheds, warehouses | 365 | [Yearly roof check](https://repositorio.utfpr.edu.br/jspui/bitstream/1/31977/1/planomanutencaoresidenciasunifamiliares.pdf) in a Brazilian home maintenance plan |
| Solar farm | 180 | Cleaning every 5 to 6 or 9 to 10 months in the UFMG review |
| Pump, cistern, greenhouse | 180 | Assumption |
| Groundwater well | 365 | Assumption |
| Kitchen, workshop | 120 | Assumption |
| River generator | 60 | Assumption; [a blocked intake is the usual cause of lost power](https://cdn.shopify.com/s/files/1/0755/7165/9042/files/HYD-200-Manual.pdf) |
| Cars | 5,000 km, or 9 months outdoors, 12 under a roof | [10,000 km or a year, halved for dirt roads and short trips](https://autopapo.com.br/noticia/uso-severo-carro/). The 9 months are an assumption |

Under 40% a service becomes an overhaul with twice the work and extra parts. A routine service takes 1.8 person-hours, an overhaul 3.6 and a battery swap 2.7; all three are assumptions.

Pumps are replaced after 10 years ([InspectAPedia](https://InspectAPedia.com/water/Well_Pump_Life.php): about 10 on average, 4 to 20 for surface pumps), roofs after 20 and panels after 25 (assumptions). Swapping a pump takes 4 person-hours and a set of panels 2 plus 1 for each panel (assumptions). A roof takes 0.85 person-hours per m²: SINAPI's [0.16 to strip the tiles](https://orcamentor.com/composicao/97647/) plus [0.70 to lay clay ones](https://orcamentor.com/composicao/94201/).
