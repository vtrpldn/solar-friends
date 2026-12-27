# Biological time and outside income

## Why

Harvests must not appear simply because a resident stands at a field for a few seconds. Paid work provides an optional income source while the village establishes slower local production.

## Implemented behavior

Residents perform the first half of a crop or curing job to plant or prepare it, then leave it alone during growth/curing. Egg and milk output instead accumulates from daily care; resident jobs collect already produced output. Once ready, a resident performs the remaining harvest work and physically carries the output to storage. Saving during growth preserves progress. Worker count and skill do not accelerate biological time; simulation speed changes only viewing speed.

The calendar is shared with needs, billing and travel: 3,200 simulation seconds equals one 24-hour game day. The year begins in November in the southern hemisphere. Outdoor growth slows by biome/season; greenhouse and indoor curing remain independent of those outdoor multipliers.

| Cycle | Base game days | Basis |
| --- | ---: | --- |
| Garden vegetables | 45 | Lower end of Embrapa's 45–60 day lettuce production reference; a representative crop group, not every vegetable |
| Greenhouse vegetables | 40 | Engineering/game assumption |
| Mixed orchard fruit | 120 | Three pickings a year from different trees; the first about three years after planting |
| Pequi and umbu orchards | 330 | One season a year with three pickings' worth of fruit; the first about three (pequi) and four (umbu) years after planting |
| Coffee | 330 | One crop a year after a two-year establishment; authored smallholder estimate |
| Bananas | 210 | First bunch 365 days after planting, then one every six to eight months |
| Planted timber | 2,190 | Six-year plantation assumption; standing natural trees remain immediately selectable for cutting |
| Bamboo | 365 | First cut five years after planting, then once a year |
| Compost | 90 | Turned heap; Embrapa's guides give about 90 days |
| Seed drying | 4 or 7 | Beans, cowpeas and corn four days, wet pumpkin seed seven; Embrapa gives two days of sun as the minimum, the rest is an allowance for shade drying |
| Hen care/collection | 3 | Six eggs from three hens per cycle, not eight eggs every few hours |
| Goat care/milking | 1 | Up to four liters from two dairy goats per day. Each visit uses sixteen liters of water and three kg of feed. With grazing enabled, one kg can come from the pasture. See [animal care](farming.md#animal-care-and-compost). |
| Honey | 330 | One 3 kg harvest a year from a stingless colony; see below |

[Embrapa lettuce guide](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1009227/1/DOC142.pdf) supplies the vegetable-cycle reference. [SENAR laying-hen guide](https://ead.senar.org.br/storage/senar-play/temp_zzpgvweijbxllsyjskspgunrvgglwrztcdgm/Cartilha-Completa-147.pdf) gives 115 g feed/bird/day in its example; the game's one kg for three hens over three days approximates that consumption. [Embrapa goat guidance](https://www.infoteca.cnptia.embrapa.br/bitstream/doc/54342/1/Doc85.pdf) notes dry-feed conditions can require eight liters/day. These references do not establish the remaining species yields or seasonal coefficients.

Ripe produce has a harvest window, then loses recoverable output gradually over a second window of equal length. Lost field yield is not added as saleable inventory. Food storage's existing freshness clock starts when harvesting finishes. There is no automatic renewed crop output while the player waits; repeating work still requires inputs and a resident.

### Sources for growing times

Checked on 27 December 2026. Times are favourable days: outdoor plants take longer through a dry or cool season.

| Time in the game | Source |
| --- | --- |
| Orange first harvest at 36 months | [Embrapa citrus study in Sergipe](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1132438/1/Porta-Enxertos-laranja.Bastos.-BPD-146.2021.pdf): first harvest in the third year; some varieties need four to six |
| Grafted pequi two to three years, grafted umbu about four | [Embrapa Cerrados on grafted pequi](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/559889/1/bolpd51.pdf), [Embrapa Semiárido on umbu](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1010258/1/CartilhaUmbuzeiroNelsonEM12052015CB.pdf); umbu from seed takes about ten |
| Banana 11 to 13 months, then every 6 to 8 | [Embrapa, Fruticultura Irrigada](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/897025/1/FruticulturaIrrigada2011p.140155.pdf) |
| Bamboo partial harvest in the fifth year | Globo Rural with Embrapa Acre, reproduced in [Embrapa's archive](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1105149/1/26776.pdf); culms for building are three to four years old |
| Compost 90 days | [Embrapa Arroz e Feijão](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1092422/1/CNPAF2018fd2.pdf) |
| Forest seedling ready at 180 days | [Ciência Florestal study of native seedlings](https://www.scielo.br/j/cflo/a/ZqCyrDb6RmLsLFpfk4JY6ZK/?lang=en) |
| Grass cut every 28 to 42 days | [Embrapa on *Brachiaria*](https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/698926/1/Curva-de-Crescimento-1.pdf); wild forage uses 35 |
| Pitanga fruits about twice a year | [Embrapa Tabuleiros Costeiros](https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1106305/1/Pitanga.pdf); the wild fruit thicket uses 180 days |
| Fallow of 5 to 15 years | [Fallows in the eastern Amazon](https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/1003995/1/Shimizuetal.pdf), and 7.8 years on average in [caiçara communities](https://www.redalyc.org/pdf/3940/394034984006.pdf). Resting perennial plots regain full fertility in seven (`FALLOW_DAYS`); a dose of compost restores 30 points at once |
| Sliced fruit dries in 8 to 11 hours of sun | [Solar dryer trials for banana and mango](https://pmc.ncbi.nlm.nih.gov/articles/PMC9635968/); the dryer uses 10 equivalent full-sun hours, about two bright days |
| Seed dried at least two days in the sun | [Embrapa on vegetable seed](https://www.infoteca.cnptia.embrapa.br/bitstream/doc/780879/1/cot54.pdf) |

These were read through search extracts, not in full. Still authored: coffee's three years, the quintal's 70 days and all yields. Compost nutrients still reach a bed within about a month, which is quick for the slow part of its nitrogen. Bamboo stands and banana plots planted before these times keep their earlier schedule.

## Animals, fish and food

Reviewed on 27 December 2026. One game day is one real day here too.

| Time or rate | Was | Now | Basis |
| --- | --- | --- | --- |
| Egg set to first egg laid | 60 days (unreleased) | 154 days: 21 in the nest, 133 growing | Laying starts at [18 to 20 weeks](https://extension.oregonstate.edu/catalog/pnw-565-why-did-my-chickens-stop-laying); [21 days' incubation](https://www.merckvetmanual.com/exotic-and-laboratory-animals/backyard-poultry/laying-and-reproduction-in-backyard-poultry) |
| Goat's milk | Every day of the year | Ten months a year for each goat, two months dry | [Embrapa](https://www.alice.cnptia.embrapa.br/bitstream/doc/917146/1/16Manejoreprodutivo.pdf18122011.pdf), 12-month kidding interval |
| Goat kid to first milk | Not possible | 395 days after birth | Mated at eight months ([7 to 10](https://extension.psu.edu/dairy-goat-production)), 150 days' gestation |
| Bare goat paddock to full | 10 days | About 31 days at rest | [27 days' rest, 18–22 t of dry matter per hectare a year](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/913926/1/FolderPastejorotacionado.pdf) for Tanzânia grass, on 24 m² |
| Honey, 3 kg | 90 days | 330 favourable days | [1 to 10 kg per colony a year](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1079116/1/CriacaoAbelhaSemFerrao.pdf) |
| Empty fishing ground to full | 8 days | 24 days, 1.5 kg a day on a 32-cell ocean | [5.8 t/km² a year](https://pmc.ncbi.nlm.nih.gov/articles/PMC10477311) over an assumed 0.1 km² |
| Line fishing, 2 kg | 45 min | 99 min plus rowing | [Small canoes](https://www.icmbio.gov.br/cepene/images/stories/publicacoes/btc/vol19/art06-v19.pdf) rarely land over 20 kg in 7 to 10 hours |
| Net fishing, 5 kg | 65 min | 108 min plus rowing | Same source: small-mesh nets stay down for under two hours |
| Picked mussel bed | 14 days | 180 days | *Perna perna* reaches 5 cm in [5.7 to 7 months](https://institutodepesca.org/index.php/bip/article/download/885/866) |
| Eggs on the shelf | 7 days | 15 days | [Quality falls after 15 days](https://www.scielo.br/j/cab/a/4LB9h9dCHnWSjytTPx3yMmB/?lang=en) at room temperature |
| Fish and shellfish on the shelf | 3 days | 1 day | Tropical fish spoil [about 25 times faster at 20–30 °C than on ice](https://www.fao.org/3/v7180e/V7180E07.HTM), where they keep 6 to 35 days |
| Cooked meals on the shelf | 2 days | 1 day, or 4 in a powered fridge | [Five days at most at 4 °C](https://www.legisweb.com.br/legislacao/?id=100899) |
| Dried food | 10 days | 90 days | [About three months at 27 °C](https://hgic.clemson.edu/factsheet/drying-vegetables/) |
| Farinha | 30 days | 90 days | Assumed to keep like other dry food; no source found for a farinha-specific figure |
| Cooking four portions | 11 to 18 min | 27 min | Estimate |
| Fresh cheese from 4 L | 27 min, keeps 10 days (unreleased) | 90 min, keeps 3 days or 12 in a fridge | [40 min to set](https://ainfo.cnptia.embrapa.br/digital/bitstream/doc/1148965/1/CNPC-2023-Fabricacao-de-queijos.pdf), then draining and salting; ["a few days"](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/696798/1/TecnologiaFrescal.pdf) |
| Farinha from 8 kg | 41 min | 90 min | [31 kg peeled an hour, 30 min to toast](https://www.rj.gov.br/pesagro/sites/default/files/arquivos_paginas/13.%20Produ%C3%A7%C3%A3o%20de%20farinha%20de%20mandioca%20na%20agricultura%20familiar.pdf), plus grating and pressing |

Unchanged after review: two eggs a day from three hens, two litres a day from a goat in milk, hand milking and care visits, manure, and a day's shelf life for raw milk.

Still simplified:

- Kitchen-dried provisions count 68 minutes of hands-on work. The 4 to 18 hours in a dryer or oven are not shown, because a kitchen holds one job at a time.
- Cheese skips the overnight press.
- A neighbour's buck is assumed for goats and the hen needs a cockerel. Neither is shown or charged.
- Cockerels, and kids the village doesn't keep, leave without payment.
- Health recovers by five points a day and falls by fifteen without feed or water. These are estimates.
- Fish recovery stands for fish moving in from nearby water as well as growth.

Where the real time is long, grown hens and goats can be bought at any time.

The five friends arrive with their 20 portions as packed dry food instead of cooked meals. Without a powered fridge, kitchens cook for the next sittings only, so meals are eaten in time.

## Optional outside contracts

Residents can enable a weekday part-time contract in their Overview. Iara works at a nursery, Bento does carpentry repairs, Luz cooks at a café, Cauã assists solar installers and Nina teaches environmental education. A four-hour shift pays R$52–65 gross. A bus round trip costs R$12. A resident cycling to a nearby job saves the fare. See [2026 wage and commute assumptions](economy-work.md).

A resident leaves only when rested, needs are reasonably met, no cargo is held and essential physical needs are met. If uncommitted cash cannot cover the fare, the employer deducts it from the return payment, avoiding a zero-cash commuting deadlock. They walk to the entrance, spend the commute and shift offsite, return to camp, then receive one wage payment. The ledger lists the fare separately. Employers supply meals and toilet breaks. Work consumes energy; these residents are unavailable for village jobs. Disabling work during a shift takes effect afterward. Save/load preserves the shift and prevents duplicate settlement. The village's own work has no compulsory shared shift.

## Evidence and remaining calibration

`verify-v02-biological-production.mjs` exercises actual planting, worker release, growth save/load, calendar progress and partial/total field losses. `verify-v02-outside-work.mjs` exercises departure, offsite absence, return, deferred income, fatigue and mid-shift restore. Neither is a complete balance playthrough.

Seasonal coefficients, crop area/yield, juvenile orchards, ongoing care outside productive batches, mortality, construction scale and working capital still need calibration. Long biological cycles intentionally invalidate the old overnight-harvest assumptions; the complete economy must be tested with ordinary income and purchases before release.

## Ongoing moisture and soil

Juvenile growth belongs to the orchard or coffee grove. A failed harvest keeps the growth the trees actually completed, including any head start from nursery saplings. A mature grove stays mature. Once drought has destroyed a crop, the field stops requesting irrigation while it waits for clearing.

Vegetable beds represent 16 m², greenhouse beds 24 m², orchards 64 m² and banana plots 32 m² for the moisture model. Daily dry-weather irrigation is respectively 48, 48, 32 and 48 liters. These are engineering assumptions, not calibrated crop-specific irrigation prescriptions. Residents automatically queue water deliveries while a crop is growing; rain substitutes for outdoor irrigation. Dry soil slows growth. Below 10% moisture, one continuous dry day begins permanent yield damage; seven continuous dry days fail the crop. Watering stops further damage but cannot restore lost yield. Beds keep receiving care through the harvestable stage. Failed beds require clearing and preparation; failed perennial harvests leave the building intact. Irrigation can supply another 2 mm/day to rebuild soil moisture, in addition to replacing daily demand. Each completed crop reduces fertility by ten percentage points; idle soil recovers over 180 game days. Fertility slows growth rather than creating extra harvested mass. Below 70% fertility, residents automatically apply stored mature compost at 0.25 kg/m² and spend 27 resident-minutes spreading it. Each application restores 30 percentage points, capped at 100%. This consumes compost, creates no harvested mass, and runs independently of equipment-maintenance budgets. The dose and work time are model assumptions; crop-specific irrigation and soil coefficients remain estimates. The representative area/yield calibration is documented below.

## Area yields and establishment (17 November)

Garden and greenhouse harvests now use 2 kg of edible produce per square meter: 32 kg from 16 m² and 48 kg from 24 m², before missed-harvest losses. This conservative representative yield is informed by [Embrapa Circular Técnica 56 (2007)](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/780841/1/alface-organico-CT56-2007.pdf), which reports São Paulo's 2006 lettuce production of 129,077 tonnes over 6,570 hectares, about 1.96 kg/m². It is an explicit mixed-crop approximation, not a prediction for every vegetable or biome. Organic residues are modeled separately at 4/6 kg. Large harvests use multiple physical carrying trips with unchanged expiry dates.

A new orchard's first cycle includes 975 establishment days plus its 120-day productive cycle: three years before the first harvest under favorable conditions. Later cycles use 120 days. This is an authored representative fruit-tree assumption; species-specific juvenile periods vary. Existing orchards migrate as established, preserving their current productive state. Timber stands consume two replacement seedlings after their first harvest; the original planting is included in the building bill. Bamboo is retained as a managed perennial stand, not replanted after each cut.

### Grove seedlings and the nursery

Wild groves raise their own seedlings. Each land has a few **grove seedling** patches in a free cell beside standing trees (`wild-seedlings` in `gathering.js`); a resident digs two tree seedlings per visit, the grove seeds the patch again once a year, and it stops for good once every tree within three cells has been felled. Residents gather them unasked while the village holds fewer than four tree seedlings, like other gathering.

A **seedling bench** grows four tree seedlings on for 180 days into four nursery saplings (`BIOLOGY.saplings`). Town sells them too, at three times the price of seedlings (an authored price). An orchard planned while the stores hold four saplings takes them in place of the four bought seedlings, and its establishment is 795 days instead of 975: the 180 days on the bench count one for one (`NURSERY_HEAD_START`). The gain is that the bench can start in the first week, before there is earth, compost or water for an orchard, and that bench months do not slow in unfavourable seasons as field establishment does. These are authored assumptions. Bench saplings need no water yet and none die; coffee, bananas and timber stands do not use them.

An orchard is planted with the fruit tree that belongs to its land (`NATIVE_ORCHARDS` in `biological-production.js`). In the Mata Atlântica it stays a mixed fruit orchard. In the Cerrado it is pequi and in the Caatinga umbu. They bear one 36 kg crop a year, the first about three and four years after planting grafted trees. The trees draw 50% (pequi) or 25% (umbu) of the usual irrigation, survive 14 days of dry soil before damage and 60 more before total loss, as managed timber does, and keep at least 80% of their growth rate through the dry season. These factors are authored to express drought adaptation; they are not measured figures for either species. Orchards in existing Cerrado and Caatinga villages become native orchards on load.

A coffee grove (`coffee` in `catalog-rules.js`) holds about forty shrubs under two shade trees on a 12 × 12 m plot. The first crop takes 730 establishment days plus a 330-day cycle, about three favorable years. Seasonal conditions can push the first harvest closer to four years in the Cerrado. Subsequent crops take 330 favorable days. Residents pick and sun-dry 24 kg of coffee and collect 12 kg of residues in one job. Dried coffee keeps indefinitely and the village sells it as a cash crop.

The [2026 price model](economy-food.md) sets the café’s regular offer at R$27.50/kg, half the R$55/kg town price. Selling the entire crop in one day earns R$638 before transport with fresh demand. The first 20 kg earn R$550 and the last 4 kg earn R$88 at the lower rate. Waiting until the next day to sell the final 4 kg raises the gross total to R$660. The yield of about 1.7 tonnes per hectare, 72 L/day of dry-weather irrigation and growth times are simulation estimates. The game omits pulping, roasting and coffee consumption.

## Timber yield calibration

The 3×3 managed timber stand represents 36 m². Its six favorable-year harvest is now 288 kg (48 raw-wood pieces), with 324 base resident-minutes of work (10% planting/preparation, 90% felling and cutting) plus physical hauling. A 2026 [Embrapa national survey](https://www.embrapa.br/en/web/florestas/busca-de-noticias/-/noticia/149106379/expedicao-silvicultura-revela-produtividade-florestal-e-concentracao-da-expansao-em-mato-grosso-do-sul) reports eucalyptus increment of 27.6 m³/ha/year at a seven-year reference age. Applying that magnitude to 36 m² and six years, with an assumed 500 kg/m³, gives about 298 kg. The game rounds down to 288 kg. This is a managed fast-growing timber proxy, not a claim that native trees or every biome achieve eucalyptus yields. Seasonal slowdown extends elapsed years. Four replacement seedlings are required after each harvest, matching the four trees initially supplied with the stand. Previously queued two-seedling rotations remain loadable. Trees are spaced 3 m apart with 1.5 m boundary setbacks on the 6 × 6 m plot. The visual uses slender trunks rather than buttressed old-growth trunks. Timber drought damage begins after 14 continuous days of critically dry soil and reaches total loss after another 60 days; moisture still limits growth immediately. These tolerance and labor values are authored gameplay assumptions, not species-specific forestry prescriptions. Wild standing trees remain a separate finite resource.

## Weather and animal production

Rainfall uses liters per square meter from the shared [weather model](simulation-climate.md). Cultivation records received rain, irrigation, evaporation and drainage. Drought damage is separate from harvest-window losses and cannot be erased by watering.

Hens and goats consume the existing ration totals continuously from feed and water reserves. Adequate care restores health by at most five percentage points per day; deprivation removes fifteen points per day. Health during production determines yield. Standard groups produce at most two eggs/day or four liters of milk/day. Fractional production is retained, collection issues whole units, and uncollected output is limited to two collection batches with product-specific expiry. Collecting output preserves its expiry rather than making it fresh. Animals do not die, breed, or age in this model.
