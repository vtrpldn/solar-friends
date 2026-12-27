# Food prices in Campinas, São Paulo

Prices use nominal reais and a December 2026 snapshot. The town sells whole packs, with a six-kilogram emergency option for [automatic food shopping](economy-forecast.md). The figures below exclude transport, spoilage and resident time. Market listings and public procurement tables can change after the observation date.

## A resident’s food budget

The Observatório PUC-Campinas priced a monthly basic basket at [R$879.15 in October](https://www.puc-campinas.edu.br/apesar-da-alta-do-tomate-cesta-basica-recua-042-e-fecha-em-r-87915-aponta-observatorio-puc-campinas/) and [R$977.81 in November](https://www.puc-campinas.edu.br/puxada-pelo-tomate-cesta-basica-sobe-1122-em-novembro-e-chega-a-r-97781-aponta-observatorio-puc-campinas/). The simulation budgets **R$900 per resident over 30 days** for three bought ingredient servings a day. Each serving uses one game kilogram. This maps the cost of a mixed basket onto camp portions. The weights and serving substitutions are gameplay approximations.

Five residents use 15 servings per day, so a 12 kg pack cannot cover the whole day. A fully purchased month for five residents takes 38 whole packs for R$4,560, with six servings left. A vegetable harvest, orchard fruit or a canoe catch can replace purchases. Line fishing returns 2 kg and a tide net returns 5 kg of the shared ingredient stock, displacing R$20 or R$50 of purchases when eaten. The game has no separate fish market.

| Town purchase | Pack | Price | Basis for the estimate |
| --- | --- | --- | --- |
| Mixed ingredients | 12 kg | R$120 | R$10 per camp serving |
| Prepared meals | 12 portions | R$192 | R$16 in bulk. [O Marmitex in Campinas](https://omarmitex.app.criarmenu.com.br/) advertised individual meals at R$19–19.90. |
| Eggs | 12 eggs | R$12 | [Procon-SP, October](https://www.procon.sp.gov.br/wp-content/uploads/2026/11/CB-outubro-2026-com-comparativo-anual.pdf#page=10) recorded R$10.10 per dozen. São Paulo school procurement averaged R$11.59 for white eggs. |
| Fresh goat milk | 6 L | R$72 | R$12/L assumes a local discount from a [pasteurized goat milk listing in São Paulo state](https://www.mfrural.com.br/produtos/3-3333/alimentos-laticinios-leite-de-cabra/sao-paulo) at R$18/L. |
| Honey | 4 kg | R$232 | São Paulo school procurement averaged R$58.63/kg across eight entries. |
| Dry fodder | 12 kg | R$42 | R$3.50/kg for general feed. [Rede Santa Terezinha in Campinas](https://www.redesantaterezinha.com.br/comprar/racao-para-cavalo-gado-e-criacao) listed laying feed at R$3.98/kg. The village shares one stock across species. |
| Dried coffee | 10 kg | R$550 | The [CEPEA/ESALQ arabica indicator](https://www.mg.gov.br/system/files/media/agricultura/documento_detalhado/2026/dados-conjunturais/precos-correntes/precos-correntes-de-produtos-selecionado-01-12-2026.pdf#page=12) was R$1,655.43 per 60 kg on 30 November, about R$27.59/kg. The model assumes a retail price twice the café’s regular R$27.50/kg offer. |

A four-egg serving costs R$4 and a two-liter milk serving costs R$24. At full health a coop can produce six eggs in three days on R$3.50 of bought feed. A goat pen can produce four liters a day on R$10.50 of bought feed before grazing. Eating these products saves the cost of an alternative serving. At the town’s first offer of R$5.63 per dozen, six eggs earn about R$2.81. Selling eggs from a coop running entirely on purchased feed loses money.

## Fresh crops

All eight packs weigh 10 kg. The model uses rounded estimates for town customers. Public family-farm purchases give a comparison for supplied produce, sometimes peeled or prepared. The São Paulo agriculture secretariat published September–November averages for the [Campinas region](https://codeagro.agricultura.sp.gov.br/uploads/historicocompras/RA_Campinas.html) and [São Paulo state](https://codeagro.agricultura.sp.gov.br/uploads/historicocompras/ESP.html). The links in the wholesale column show Conab prices compiled by Calculadora Rural for CEASA Campinas on 2 December for most crops, with sweet corn checked again on 11 December. The radish price is from Ceasa Goiás on 2 October, and its town pack assumes retail at twice wholesale. The game uses these rates for the first four packs of each crop per day. Cowpeas use an assumed R$6/kg buyer offer due to limited local data.

| Crop | Town pack | Wholesale R$/kg | Procurement comparison in R$/kg |
| --- | --- | --- | --- |
| Radishes | R$70 | [3.50 at Ceasa Goiás](https://goias.gov.br/ceasa/wp-content/uploads/sites/48/2026/10/02.10.2026.pdf) | No local procurement figure found |
| Greens | R$90 | [6.25 for couve](https://calculadorarural.com.br/ceasa/produto/couve) | Campinas couve 8.96 and curly lettuce 9.00 |
| Bush beans | R$160 | [12.31 for vagem](https://calculadorarural.com.br/ceasa/produto/vagem) | Campinas fresh pods 18.33, a proxy for the perishable crop |
| Sweet corn | R$60 | [2.00](https://calculadorarural.com.br/ceasa/produto/milho-verde) | São Paulo husked sweet corn 8.68 |
| Cassava | R$45 | [1.74](https://calculadorarural.com.br/ceasa/produto/mandioca) | Campinas whole roots 4.51 |
| Sweet potato | R$55 | [3.50](https://calculadorarural.com.br/ceasa/produto/batata-doce) | Campinas yellow or white 8.00 |
| Pumpkin | R$50 | [2.50](https://calculadorarural.com.br/ceasa/produto/abobora) | São Paulo whole pumpkin 5.60 |
| Cowpeas | R$100 | [9.92 for feijão verde](https://calculadorarural.com.br/ceasa/produto/feijao-verde) | An approximate fresh-bean price from two reporting markets in October. No local contract assumed. |

A kitchen turns 4 kg into four meals with 2 L of water and resident labor. Bought cassava therefore costs R$4.50 per serving and fresh bush beans cost R$16. Toasting 8 kg of cassava into four longer-lasting farinha servings doubles that ingredient cost per serving. Drying 4 kg of purchased sweet corn for 1 kg of fodder costs R$24, so this recipe makes economic sense mainly for excess harvests that would otherwise spoil.

At the café’s regular offer of R$6 per portion, cooking four servings of bought cassava brings in R$24 on R$18 of ingredients, leaving R$6 before work, water and transport. The price falls to R$4.80 per serving after 24 servings in a day. Cooking bought mixed ingredients for the same customer loses money even at the first price.

Run `node scripts/verify-v02-food-prices.mjs` to check pack sizes against physical units, town charges, the monthly basket, resale discounts and cooking yields.
