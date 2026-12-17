# Economy calibration register

## Why

A realistic economy needs traceable physical assumptions and consistent quotes before price tuning. This register separates observations from estimates; it does not certify the full catalog as calibrated.

## Reference setting

Rural Campinas, São Paulo, an already-owned plot with road access, an existing residential grid connection, and two already-owned compact four-wheel-drive cars. Land and vehicles are starting assets, not income. Each car has an authored R$60,000 asset estimate; this does not increase cash. Vehicle resale and financial depreciation are outside this version. Climate varies by selected biome; prices do not automatically change with vegetation.

The December 17, 2026 balance uses prices in nominal Brazilian reais. Observation dates vary by source. The same Campinas market applies to all three biomes. Prices stay constant while demand, spoilage, access, local output and the timing of bills change during play.

## Applied references

| Input | Observation | Applied model | Classification |
| --- | --- | --- | --- |
| Electricity | ARSESP's June 2026 ranking reports CPFL Paulista at R$0.739/kWh, REH 3579/2026 | R$0.95/kWh after an assumed combined 22% tax allowance, rounded to centavos | Published base; estimated tax allowance, not an actual bill |
| Gasoline | Campinas regular gasoline, 6–12 December 2026 | R$6.42/L | [ANP weekly mean reported by UOL](https://economia.uol.com.br/noticias/redacao/2026/12/12/gasolina-em-campinas-sp-ficou-mais-cara-ou-mais-barata-nesta-semana-veja-preco.ghtm) |
| Fuel economy | Not yet verified for the exact modeled vehicle/conditions | 10 km/L | Engineering assumption |
| Distance | Player's town-access choice | 4 / 6 / 18 km each way | Scenario assumption |
| Travel | Round-trip distance at 40 km/h plus 12 minutes trading | 24 / 30 / 66 game minutes, excluding walking/parking | Scenario assumption |

[Grid billing](economy-power.md) lists the ARSESP tariff, ANEEL minimum, taxes, meter assumptions and rounding examples. The residential connection has a 30 kWh floor over 30 connected days. Imports count toward that amount. A bill with zero imports costs R$28.50 at the modeled rate. The game prorates the floor while disconnected and carries unpaid charges forward.

A resident pickup costs R$5.14 nearby, R$7.70 at the usual distance or R$23.11 remotely. A return purchase on an existing export trip uses the same fuel. Wear and upkeep use their own materials and labor. Canceling a plan reverses the price of the pending materials and any unused boarding fare in the expense totals. Both the original charges and their refunds remain in the ledger.

## Freight and materials

[ANTT resolution 5867, annex II, table A](https://anttlegis.antt.gov.br/action/ActionDatalegis.php?acao=abrirTextoAto&cod_menu=5411&cod_modulo=161&link=S&numeroAto=00005867&orgao=DG%2FANTT%2FMI&seqAto=000&tipo=RES&valorAno=2020) gives a July 2026 two-axle general cargo reference of R$451.84 for loading and unloading plus R$3.9826 per loaded kilometre. This anchors the full truck in the game. For a shared route the village pays the larger of a stop minimum (R$35 plus R$0.80 per round-trip kilometre) and its share of the full truck price. The game estimates that share using the larger fraction of 5,000 kg or 12 m³ occupied. This allocation and the stop minimum are gameplay assumptions. Actual delivery contracts vary.

At the standard distance a food order costs R$44.60 in delivery fees. An 800 kg shipment of stone costs R$76.12 and a full truck R$475.74. Every additional load has a separate fare. Both the quote and the cash reservation use the planned manifests.

- [São Paulo SINAPI input 7213](https://buscadorsinapi.com.br/sp/insumo/7213-telha-de-fibrocimento-ondulada-e-4-mm-de-2-44-x-0-50-m-sem-a) reported R$18.06 per m² for thin corrugated roofing in July 2026. A [retail 1.22 m² sheet](https://www.lojacasanova.com.br/telha-ondulada-brasilit-244mt-x-050mt-x-4mm-fibrocimento/p) listed at R$23.96 suggests roughly R$20 per m². The game bundles two square metres into one R$40 sheet unit.
- [RuralAqui worm castings](https://ruralaqui.com/categoria/humus-de-minhoca) included asking prices of R$14, R$29 and R$38 for 10 kg bags. The game uses R$3/kg as a small-bag proxy for mature compost. Camp kitchens can use raw branches worth R$8 per lot for four servings. Sawing those branches into construction timber uses a separate job.

## Work, food and local buyers

[Household food and crop prices](economy-food.md) and [wages and commuting](economy-work.md) give the observations, conversions and assumptions. The five friends need 105 servings in seven days. Starting with empty stores, nine separate 12-serving orders by car cost R$1,149.30 with ordinary access and leave three servings. The five weekday contracts together pay R$1,185 per week after bus fares if all shifts are worked. Two contracts alone require other income or locally produced food. The Finances screen compares these planning amounts with the actual trailing cash forecast.

Town buyers offer Campinas wholesale rates for six fresh crops. The café pays R$27.50/kg for dry coffee and an assumed R$6 per meal. A [São Paulo wholesale egg quote](https://minas.ceasa.mg.gov.br/ceasanovo/informacoesmercado/contator_precomaiscomumbhsprjes.asp) of R$168.83 per 30 dozen on December 14 converts to R$5.63 per dozen. Cowpeas use an estimated R$6/kg. Mixed ingredients, goat milk and honey use half their retail price. Once daily regular demand is met, buyers offer 80% of those rates until capacity runs out. Partial orders crossing the threshold earn the two rates on the corresponding quantities, rounded down once to whole centavos.

## Research leads, not applied catalog prices

- [IBGE SINAPI](https://www.ibge.gov.br/estatisticas/economicas/servicos/9270-sistema-nacional-de-pesquisa-de-custos-e-indices-da-construcao-civil.html) distinguishes regional construction references. Per-square-meter aggregates cannot replace material quantities and task labor; do not multiply them into a money charge for resident construction.
- [Embrapa lettuce guide](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1009227/1/DOC142.pdf) identifies a 45–60 day production cycle. This is evidence against treating every crop as an overnight crop, not a calibrated generic ingredient yield.

The [parameter register](economy-parameter-register.json) identifies the remaining scenario estimates. Some equipment, agriculture and building inputs lack a local quote. The model omits financing, household taxes on wages and price changes over multiple years.

## December balance checks

- `node scripts/verify-v02-economy-soak.mjs` plays a seven-day new story with two outside jobs and construction. Seed 42 finished with eight completed buildings, 28 portions and R$6,930.09. The test reconciles money and stock and reloads the village.
- `node scripts/verify-v02-unattended-village.mjs` exercises two weeks while crops are still growing. With all five residents taking recurring four-hour shifts, the test finished R$121.40 ahead after field placement. No hourly sample showed critical hunger or thirst. The older three-worker budget would leave a deficit at these prices.
- `node scripts/verify-v02-economic-recovery.mjs` starts with a recorded village where everyone is starving. By the end of the third day every resident had eaten, the lowest hunger gauge was 72.7 out of 100 and the village held R$43.71. The check tracks net wages separately from cash left after shopping.
- `node scripts/verify-v02-ecovillages.mjs --days=7` checks power, water, meals, harvests, money and reloads for the five established starts. All ended with more cash than they started with. These observations cover the specific starts and time horizons tested.

## Accounting checks

`verify-v02-economy-reference.mjs` checks the independently calculated fares, travel minutes and shared power forecast. Physical trade and procurement tests exercise settlement, multi-trip budget preservation, all catalog collection manifests and legacy trip restoration. These are accounting checks, not evidence of new-game economic viability.

A follow-up regression exposed a real boarding consolidation defect. Adding a compatible prepaid blueprint while the driver was boarding did not refresh the manifest. Boarding now repacks compatible pending orders within capacity; the derived budget excludes the already-paid first fare. Departure locks the manifest. Regression checks cover both branches, overflow trips, restored manifests and no duplicate material payments. Older blueprint checks were also updated to include explicit fuel charges introduced by physical trading.

Power-screen tariff copy and new-game travel estimates now use the shared numeric model rather than independent hard-coded labels. Broader financial, trade, production, spoilage, preservation and cold-storage checks pass; accelerated fixed-step checks pass through 1024×. These remain bounded regression results, not completion of seasonal or full-catalog release gates.


## Construction magnitude check — 17 November

The [IBGE October 2026 release](https://ftp.ibge.gov.br/Precos_Custos_e_Indices_da_Construcao_Civil/Fasciculo_Indicadores_IBGE/sinapi_202610caderno.pdf), published 12 November, lists São Paulo's aggregate construction cost at R$2,096.45/m² with payroll relief, or R$2,216.38/m² without it (tables on pages 5–6). This includes labor and a reference mix of construction, not a quote for a self-built adobe home. It is a magnitude warning: the original toy catalog bills could not be described as realistic house budgets. It is not multiplied into a direct cash charge.

Per-project bills are now captured when the blueprint is purchased. Hauling, ownership valuation and salvage read that captured bill. Future catalog quantity changes therefore cannot retroactively invent or remove paid materials. Historical projects without a captured bill are initialized from their applicable catalog recipe during restore; new area-based bills now apply only to later construction.


## Solar equipment quotes — 17 November

[Minha Casa Solar's module catalog](https://www.minhacasasolar.com.br/painel-solar) lists a TSUN 600 W module at R$719 by card or R$668.67 by PIX. The model now rounds to R$700 per 0.6 kW module, excluding transport and installation. These are national retail listings, not a Campinas delivered quotation.

[Buyers Solar's battery listings](https://buyersenergy.com.br/baterias/) show 4.8 kWh lithium units at R$5,499 (ZTROON), R$6,400 (EPEVER) and R$6,800 (Unipower). The game uses R$6,000 per battery and 4 kWh usable capacity; that usable allowance is an engineering simplification. Vendor-specific discounts and financing are not simulated. The old R$420 unit was incompatible with the modeled storage capacity.

New solar farms now purchase six modules, matching the six modules in the model: 3.6 kW peak before sun/weather/condition. Older paid two-module installations retain their captured bill and 1.2 kW peak; no extra equipment is granted on reload. The grid remains the affordable setup option; rooftop storage is optional for homes.

## Wood and masonry price correction

Campinas' [2026 procurement plan](https://portal-adm.campinas.sp.gov.br/sites/default/files/secretarias/arquivos-avulsos/118/2025/10/01-151651/PCA%202026.pdf) budgets R$18,829.84 for 600 garapeira rafters of 5.5×6 cm×3 m: about R$31.38 per 0.0099 m³. This is a municipal planning estimate, not a completed purchase or retail quote. [O Melhor da Madeira](https://www.omelhordamadeira.com/produto/ver/caibro-de-eucalipto-tratado-6-0-x-5-0-cm-3m) lists a treated 0.009 m³ eucalyptus rafter at R$23.40 in full truckloads or R$28.10 in shared loads, with freight confirmed separately. These references imply approximately R$31–38 for the game's 0.012 m³ timber quantity. New purchases use R$36 per piece (R$432 per 12), replacing the implausible R$3.75.

Raw wood is an explicit rough-cut proxy at R$8 per six-kilogram piece; planks at R$20 per 1.5 kg piece, frames R$80 each and aggregated wall material R$10 per 18 kg pack remain engineering estimates. [Sodimac's ceramic catalog](https://www.sodimac.com.br/sodimac-br/category/cat170449/bloco-ceramico/) lists small blocks at R$1.19–1.25 and a 14×19×29 cm block at R$2.29; this supports a magnitude check, not a direct kilogram conversion for mixed wall materials. The wall pack includes an authored allowance for mortar and small losses.

Hand-saw production now requires 108 resident-minutes for six raw-wood pieces into four timber pieces, or 72 minutes for three timber pieces into six planks, before hauling and needs. This avoids raising finished timber prices while leaving an almost-instant processing route. These manual labor durations are estimates. Previously paid orders retain their quantities and payments; only new quotes change. A tight-capital start must stage purchases after outside earnings rather than buy all five camp structures immediately; tents already provide initial sleep shelter.


A [Telhanorte reservoir listing](https://www.telhanorte.com.br/hidraulica/reservatorios/caixas-d-agua) quotes a 500 L Acqualimp tank at R$319.90 by card or R$300.71 by PIX. New tank purchases use R$320, excluding transport. New 2,000 L cisterns require four 500 L tank units, alongside filtering and plumbing parts; their previous one-unit bill did not explain the modeled capacity. Older paid cisterns retain their installed volume and captured bill. The model divides storage into untreated and clean compartments; actual manufacturer tanks are not claimed to include that partition.

The first staged-budget rerun found a tight/remote Cerrado case still missing the optional gathering place after 14 days, despite food, water infrastructure and four completed structures. That failure is retained in `balance/2026-11-17-priced-bootstrap-before-local-materials.json`. The revised test strategy selects at most six nearby mature trees for felling and sells the returned raw wood through ordinary trade, alongside the two optional jobs. This tests the intended use of already-owned land resources; it does not add stock or lower material prices to make the test pass.
