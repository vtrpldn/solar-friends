# Paid work in Campinas, 2026

The game models occasional shifts paid in reais. A recurring job pays for four hours each weekday the resident attends. A one-off day pays for eight hours at the same hourly rate and replaces that morning’s recurring shift.

| Resident | Town job | 4 h gross | 4 h after bus | 8 h gross | 8 h after bus |
| --- | --- | ---: | ---: | ---: | ---: |
| Iara | Plant nursery assistant | R$58 | R$46 | R$116 | R$104 |
| Bento | Carpentry repairs | R$64 | R$52 | R$128 | R$116 |
| Luz | Café cook | R$52 | R$40 | R$104 | R$92 |
| Cauã | Solar installation assistant | R$58 | R$46 | R$116 | R$104 |
| Nina | Environmental education tutor | R$65 | R$53 | R$130 | R$118 |

## Wage estimates

The [Ministry of Labour’s October 2026 Novo Caged summary, tables 4 and 5](https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/acoes-e-programas/programas-projetos-acoes-obras-e-atividades/estatisticas-trabalho/novo-caged/2026/outubro/sumario-executivo_outubro-de-2026.pdf#page=6) reports average monthly starting salaries for formal employment. The game uses the national averages for agriculture and related activities (R$2,279.97) for Iara, lodging and food services (R$2,016.61) for Luz, and the broad public administration, education, health and social services group (R$2,559.28) for Nina. Each is scaled by the São Paulo state average divided by the national average (R$2,722.55 / R$2,420.63). This estimates a regional adjustment from all sectors combined. Individual job offers and local sector averages can vary.

The [Campinas construction agreement effective May 2026](https://sindusconsp.com.br/campinas-tem-convencao-coletiva-assinada/) gives a monthly floor of R$2,801.98 for qualified carpenters. Bento uses that reference. Cauã uses the R$2,552.37 training grade (meio-oficial) as a proxy for an installation assistant.

The game assumes 22 eight-hour workdays per month. A four-hour contract pays the monthly reference divided by 44, rounded to the nearest real. A full day pays twice that amount. The conversion estimates cash per day worked. The construction agreement uses a separate 220-hour payroll basis. The simulation leaves out payroll deductions, paid leave, the 13th salary and formal benefits. Employers provide meals, water and bathroom access during the shift.

## Getting to work

Each resident is assumed to have a [Campinas Bilhete Único Comum](https://campinas.sp.gov.br/servico/emdec-onibus-bilhete-unico-comum). The municipal fare is R$6 per journey from January 2026. Both shifts outlast the two-hour transfer window. A return trip therefore costs R$12. All three town distances are assumed to be within municipal service. The village pays at departure when free cash covers both journeys. Otherwise, the employer advances the fare and withholds it on return. The ledger shows gross wages and commuting costs separately in both cases.

The travel model assumes an average bus speed of 20 km/h including stops, plus six minutes waiting each way. The 4, 6 and 18 km routes take 36, 48 and 120 minutes round trip, plus the resident’s walk through camp. On the two shorter routes an available village bicycle takes 32 or 48 minutes at 15 km/h. Each bicycle can serve one commuter at a time and accumulates wear during the ride. Neighbours give a lift for unpaid favours.

`node scripts/verify-v02-outside-work.mjs` checks wage estimates, travel time, bicycle use, prepaid and deferred bus fares, cash recovery and settlement across a saved game.
