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

Switching off the grid stops accrual and preserves the current cycle. A shortfall at settlement carries forward and is paid automatically as money becomes available. Funds committed to freight remain protected. Ledger entries use whole centavos and carry fractions into later electricity payments. The simulation omits interest, reconnection fees and compensation for exported electricity. Sandbox has no electricity charges.
