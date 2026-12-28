# Field notes for the Naturalist’s Journal

Open the Almanac and choose **Naturalist’s Journal**, or press **Shift+J**. Each save has a local checklist. Switch to **Here now** to find a live visitor. **Watch on map** centres the camera and temporarily clears trees between the camera and the visitor. Pan, use the stop button or reopen the Almanac to end tracking. Use the mouse or left and right arrows on the portrait to turn it.

## Finishing a page

The hourly surveys only record signs of animals. A page is finished when you have watched the animal yourself with **Watch on map** while it is here, and answered its field question correctly. Answers are saved, and a wrong one can be reconsidered. Pages record what you have learned. They give no goods, money or bonuses.

## Reading the evidence

A survey records one observation per visiting species or group per game hour, even when an animal arrives in a group. Residents continue their surveys during Advance Days. A recorded visit means that the simulation found a suitable place and time for an encounter. It does not imply the player personally saw the animal, which is why a survey alone never finishes a page. Several guide entries, such as butterflies and stingless bees, represent groups. The game compresses regional ranges, body sizes, movement distances and seasonal windows into a small plot.

The population index estimates how well the plot supports a visitor. Residents of the area move in or out slowly, by about one point a day, so a new grove takes months to fill. Migrants arrive and leave within days of their season. The journal retains 15 daily values. This lets the player compare a change in local habitat with changes in visits. A low count is weak evidence on its own. A rare species may go unseen on suitable land.

## Experiments to try

1. **Open land and forest**. Generate the same seed twice with different forest density. Compare the largest patch and the index for grassland birds. Plant an orchard between isolated stands. Neighbouring 12 m canopy squares connect along their edges. A small gap can make a large difference.
2. **Follow the water**. Compare two pens with different distances to a stream. After rain, record the river score before and after manure collection. The game uses accumulated manure, rainfall, river distance and bank vegetation to estimate runoff pressure. The water runs clear within days, but river life, shown as river health, declines over about a week of foul water and needs months to return.
3. **Follow a seed**. Leave a stump near living trees. Fruit-eating visitors can bring seedlings. You can also select the stump, or use **Replant** in the journal, to plant a native seedling from the groves or from town. A nursery sapling costs more and is six months ahead. Trees take years, as described below. Building over the gap removes a young tree.
4. **Follow a flower**. Compare outdoor pumpkins with and without nearby flowering habitat. The game tracks visits by pollinators in the previous 48 game hours. Support can add up to 35% to pumpkins, 8% to beans and cowpeas, 25% to the growth rate of established orchard fruit and 15% to coffee. Insect hunters such as frogs, owls and dragonflies add up to 8% to every open bed and halve crop raids. Corn gets no pollination bonus. River health and a wooded bank set how quickly coastal fish recover. These are game balance choices. Actual responses vary with crop and pollinator.
5. **Check a field edge**. In Story, an exposed ripe bed may lose 8% of its edible output to a nearby visitor. At most one bed is affected each day. A greenhouse or completed home within 14 m of the plot protects it under the game rules. Browsing and spoilage are separate losses.
6. **Check the tide line**. Look for sanderlings between September and April on coastal maps. Compare encounters when they leave. The arrival and departure months are simplified for play.

## How trees grow back

| Group | Species | Cover | Full size |
| --- | --- | ---: | ---: |
| Fast pioneer | embaúba, guapuruvu, samaúma, corticeira, cambará, jurema | 2 years | 6 years |
| Canopy tree | jequitibá, quaresmeira, araucária, seringueira, castanheira, juazeiro, espinilho, açaí, juçara | 4 years | 12 years |
| Slow | every other species, such as ipê, pau-brasil and pequi | 8 years | 25 years |

These are for planted, tended seedlings. Trees seeded by animals take half as long again. Full size is what a standing tree in the game gives: about 12 m tall, 15 cm thick and 72 kg of wood. Growth is in `replanting.js`.

- **Seedling to a third of the way:** a passable young plant with no effect yet.
- **From a third:** about 5 m tall. It stands, casts shade, counts as wildlife cover and slows storm wind in proportion to its height. Felling it yields a single 6 kg pole.
- **From three fifths:** its crown can hold nests and blossom.
- **Wood** follows girth squared times height, so a tree halfway to full size gives one log and one at four fifths gives six of the full twelve.

Sources, checked on 27 December 2026 through search extracts:

- Height: Embrapa trials put bracatinga, a pioneer, at 7.4 m and canafístula at 3.2 m [two years after planting](https://www.alice.cnptia.embrapa.br/alice/bitstream/doc/299364/1/ResultadosExperimentais0001.pdf), and slow peroba-rosa at 5.6 m [after nine](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/290805/1/PA1999CarvalhoComparacaoEspecies.pdf). The game gives 5.0, 2.9 and 5.3 m.
- Girth: planted *Dalbergia nigra* and *Cariniana legalis* (jequitibá) gain [1.33 and 1.16 cm a year](https://bv.fapesp.br/en/publicacao/266721). Fast, intermediate and slow timber species reach 35 cm in [under 50, 50 to 70 and over 70 years](https://bv.fapesp.br/pt/publicacao/278290). The pioneers' 2.5 cm a year is an estimate below the [3.4 cm measured for taxi-branco](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1182341/1/EmbrapaFlorestas-2025-ComunicadoTecnico519.pdf).
- Cover: restoration plantings are expected to shade [more than half the ground at three years](https://www.imasul.ms.gov.br/wp-content/uploads/2019/12/Aula-7-Operacional-dez-2019.pdf).
- River life: a stream had [not recovered three months](https://scholarworks.boisestate.edu/bio_facpubs/287) after a slaughterhouse stopped discharging; other streams took from ten weeks to decades. The game uses a 120-day time constant.

Which group a species belongs to, the half-as-long-again for untended seedlings and the pace of wildlife returning are judgements, not measurements.

## Further reading

- The [Smithsonian’s golden lion tamarin profile](https://nationalzoo.si.edu/animals/golden-lion-tamarin) describes the limited natural range of this Atlantic Forest primate and how it finds food.
- [ICMBio’s giant otter conservation plan](https://www.gov.br/icmbio/pt-br/assuntos/biodiversidade/pan/pan-ariranha/1-ciclo/pan-ariranha-sumario.pdf) discusses habitat and group behaviour in Brazilian river systems.
- [ICMBio’s native canids guide](https://www.gov.br/icmbio/pt-br/assuntos/biodiversidade/pan/pan-canideos/1-ciclo/produtos/2020-pan-canideos-produtores-rurais-canideos-silvestres.pdf) covers the diet and seed dispersal role of the maned wolf.
- [ICMBio’s shorebird plan](https://www.gov.br/icmbio/pt-br/assuntos/biodiversidade/pan/pan-aves-limicolas-migratorias/2-ciclo/pan-aves-limicolas-sumario.pdf) explains how migratory birds depend on habitats across borders.
- The [Federal University of Goiás Pampa guide](https://escola.lapig.iesa.ufg.br/app/bioma/pampa/tema/fauna-e-flora) introduces grassland and woodland habitats. [ISPN’s Cerrado guide](https://ispn.org.br/biomas/cerrado/fauna-e-flora-do-cerrado/) gives an overview of the region’s fauna and flora.
- [Embrapa’s pumpkin pollination guide](https://www.infoteca.cnptia.embrapa.br/bitstream/doc/746154/1/documento225.pdf) explains how pollen moves between male and female flowers.

## Tracing a polluted intake

Open the **Ecology** map lens. Each river marker covers eight map rows, or 16 metres. Compare the affected stretch with the one just downstream. A pump marker shows the fraction of its normal intake that can be treated in the time available. The notebook separates energy already consumed by the pump for treatment from litres treated by hand.

The hourly survey gives full bank cover to eight nearby trees. Full cover reduces local manure pressure by 67%. The next stretch also receives 25% of the pressure left upstream. The calculation uses a single catchment for water volume. Sealed tanks and covered pits contribute no exposed load.

These rates tune gameplay. Once the source is removed, each hour closes 4.8% of the remaining cleanliness gap. The intake runs at full rate above 80% cleanliness and falls to a tenth of normal at the worst condition. The model uses the existing pump throughput and power curve. A two-pump fixture that draws 24 L in 15 minutes draws 2.4 L at minimum cleanliness, with 0.00648 kWh of its motor load attributed to treatment. A hand collection of up to 12 L yields up to 1.2 L under the same conditions. Only collected litres leave the river.

Aquatic health responds over a seven-day timescale when deteriorating and 120 days when recovering. These timescales describe gradual adjustment. They are not deadlines for full recovery. Run `node scripts/verify-v02-commons-integration.mjs` to reproduce the comparison.
