# Local production in Solar Friends

Open **Resources → Local production** with **I**. The village pauses while you plan. In Story, choose a process and place an order. Resume time so residents can collect water, move materials and work. In Sandbox, choose a design here and start individual jobs at completed sites. Sandbox skips curing time.

## Try an adobe batch

1. Build a bioconstruction bench and an adobe drying yard. Give residents a path to each. A covered drying rack can take the place of the yard.
2. Order **Screen building earth**. Eight earth packs give eight prepared packs. The inventory displays raw earth in kilograms, so this uses 160 kg.
3. For local fibre, enable **Keep collected bed residues as stalks** and collect residues from a bed. Dry six units on a covered rack to obtain three fibre. Leaving the residues in the bed instead helps protect the soil. Fibre is also sold in town.
4. Mould six wet adobe packs with six prepared packs, two fibre and 20 L of water. Residents carry water if there is no pipe.
5. Dry the six packs. An open yard takes 21 equivalent dry days. A covered rack takes 24 and continues at 55% of the current weather-adjusted rate during rain. Residents leave during drying and return for unloading.

Yards, racks, tanks and benches hold several batches at once. An open yard takes 20 batches, or 120 packs, about what a 24 m² yard holds with bricks lying flat. After four dry days residents set them on edge in covered stacks beside the yard, up to 600 packs, and the next load takes the floor. The stacks finish the remaining 17 days. A covered rack takes ten batches at a time. Pressed blocks, wall units, clay blanks and workshop tiles also finish in stacks. The quantities, labour and waiting time of each batch stay as referenced; only the room on the site is larger. Residents move big loads with an 80 kg handcart and wait a short while for a fuller load when more is on its way. The sizes are in `batch-loads.js`.

## Fit out a field

Select a field and tick **Irrigation pots**, **Clay drainpipes** or **Trellises** in its overview. Pots cut a bed's water demand by 20% and drainpipes by a further 12%. Cowpeas and pumpkins sown on a trellis yield 15% more. A weaving shelter and a kiln make the fittings without a separate order. Without those workshops the field buys them if it buys its own supplies. Residents fit each bed between crops, and the fittings stay in place.

## Control production

| Order | When residents start a batch |
| --- | --- |
| One batch | Once a suitable site, storage and inputs are available |
| Maintain stock | When the first output in stock and in progress falls below the target |
| Use surplus only | As above, while leaving at least one input batch and respecting protected trade reserves |
| Seasonal stock | While below target during the selected season |

Targets count stock units. A full batch can take stock above the target. Orders also start the steps that make their missing inputs, unless you clear **Make missing parts here first**. A stock target on a workshop does the same. Residents clear salvaged boards, broken ceramics, sawdust and digestate by themselves once two batches have piled up. One rule is saved per recipe. Removing a rule stops future orders. Paid batches continue. Residents still take breaks and prioritize essential work.

## Prepare a building

Choose a home or warehouse. For homes, select the foundation, structure, walls, roof, finish and fittings. **Use regional design** suggests woven walls with bamboo framing in Mata Atlântica, rammed earth in Cerrado and adobe in Caatinga. Every choice is available everywhere.

Expand the bill and batch list to see missing materials, work sites, active labour and process water. Estimates count pending outputs and reusable formwork. Each process lists its passive wait with the loads and sites standing now. The adobe walls of a family house take 281 batches: 15 loads, or 77 equivalent dry days on one yard and 49 on two. [Construction times](construction-times.md) lists every duration with its source. Estimates exclude walking, seasonal delays, water for growing crops and final construction labour. The plan lists assembly hours separately. **Apply to next build** affects one placement of the matching building. Choose its location in Build. Other blueprints retain their usual bills.

- **Buy missing supplies** uses stock first and quotes the remaining purchases at placement.
- **Make what we can** makes each part that your finished workshops can produce from supplies within reach, in at most 120 days of waiting and 1,000 hours of work. It buys the rest at placement. The plan lists both.
- **Local production only** makes everything here. Items with no recipe, like hardware, still have to be traded or bought.

You can place the home before its parts exist. Workshops set finished parts aside for it, so the stores never need to hold a whole house, and several homes can be under way at once. The building's panel shows progress. **Buy the rest** orders whatever is missing, up to what the town has that day.

Auto-buy, funds and town availability still govern purchases. Materials are reserved at the start of each batch, at blueprint placement and as parts are finished. Other village work may use free stock before placement. You can clear a plan without abandoning work already in progress.

A requested mutirão books two neighbours for the next eligible weekend when the blueprint is placed. Check Neighbours for the date, meals and obligations. If a booking fails, the project remains available for resident construction.

## Materials and tradeoffs

- The manual press uses 120 kg of prepared earth, 6 kg of cement and 12 L of water per batch. Blocks cure for 28 days. Pressed wall assembly takes an estimated 2.1 person-hours/m². Rammed earth uses reusable formwork and takes 1 person-hour/m² to set up and finish; tamping is counted in the wall sections.
- Soak poles for seven days in a bamboo tank and season them on a covered rack for 56 equivalent dry days. Split untreated poles for basketry, trellises and panels. A carpenter can make frames, openings, furniture and handles. Only untreated cuttings enter fuel and compost recipes.
- A powered workshop mills logs into timber, offcuts and sawdust. The timber workbench still works without electricity.
- Separate clay from building earth, shape blanks and air-dry them. A community kiln uses six dry fuel bundles for two tile packs and fourteen for eight packs. Each firing includes 16 hours of heating and 20 hours of cooling. It can also fire bricks, drainage pipes, jars and porous irrigation pots. Eight jars add 64 warehouse spaces.
- A biodigester can convert eight organic residue units into 1.2 biogas units and five digestate over 30 days. Mature digestate with two stalks at the recovery yard for four compost. Village kitchens use biogas when power is unavailable. Camp kitchens can burn dry fuel.
- Dismantling returns different shares of different materials. Recovery yards turn broken ceramics into aggregate, salvaged boards into planks and old adobe into earth. Check the removal preview for actual yields.
- Drying speed varies with climate. Warmer, clearer weather helps. Rain stops exposed drying. Plaster slows rain wear on exposed local houses.

## What a house design changes

The plan compares your design with the original house in your region: indoor temperature on the hottest afternoons and coldest nights, average rest, work after a good night, and wear.

- Heavy walls such as adobe and rammed earth stay cooler on hot days. Light woven walls follow the outdoor temperature. A door and window set lets heat out at night, which helps heavy walls most, but does not replace them.
- Thatch and mats keep out roof heat. Metal roofing adds to it.
- Residents rest faster indoors near 19 to 25 °C, and with one bed and table set per bed. A good night speeds up the next day's work a little.
- Earth walls and thatch wear faster in rain. Plaster removes most of that. Drained footings and timber beams also slow wear.

Finished homes can be improved. Select one and start **Fit doors and windows** or **Add a bed and table set**. These coefficients are game estimates in `house-comfort.js`. Wall masses come from the physical calibration.

Open **Resources → Sources & methods** for worked examples, external publications and the assumptions behind each calculation. See the [physical calibration standard](physical-calibration.md) for units and limits. The model cannot establish structural safety or local construction requirements.
