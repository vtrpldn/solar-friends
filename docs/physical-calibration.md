# Physical calibration standard

Use **Resources → Sources & methods** in the game for worked examples. The [economy register](economy-parameter-register.json) gives the underlying data. Its reference date belongs to the economic scenario. It does not indicate when individual publications were checked.

## How to interpret evidence

- **Published input.** Record the publication, geography, period, unit and location in the source when available. The [INMET station records](simulation-climate-sources.json) provide monthly observations for three locations. The hourly weather sequence is simulated.
- **Proxy.** Explain what changes when a value is applied elsewhere. SINAPI 103329 gives 1.610 mason hours plus 0.805 helper hours per square metre for a specific masonry task. The model uses 2.415 combined person-hours for conventional walls. A crew working simultaneously can take less clock time. This reference cannot establish the effort for adobe.
- **Derived value.** Show the calculation, units and rounding. Its reliability depends on the inputs. A mathematically consistent fuel budget can still differ substantially from a field test.
- **Scenario estimate.** Mark the assumption and the observation needed to replace it. A related publication can explain a technique without supporting the simulated yield, price or labour rate.

The [source catalogue](../web/v02/weekend/evidence.js) records the scope of each reference. Recipe source keys identify relevant context. The [economy notes](economy-calibration.md), [biology notes](economy-biology.md) and [construction notes](construction-economy.md) give additional background. There is no measured overall error percentage.

## From a physical quantity to an order

1. Keep stock in whole packs. Record kg and cargo m³ per pack. In the register, input and output counts use saved units. Multiply by the canonical factor for displayed quantities. Cargo volume includes packaging and voids. It cannot determine installed wall thickness.
2. For closed batches, count inputs including process water at approximately 1 kg/L. Subtract usable outputs, including by-products and returned tools. The remainder tracks matter leaving inventory. It does not measure emissions. Biogas is tracked separately in gameplay units. A null balance means the process lacks a closed inventory boundary, as with plant growth.
3. Express active time in person-hours per batch or per m². Convert at 0.45 simulated minutes per work unit. Record passive waits separately in days. Skill, equipment, breaks, hauling, input availability and parallel sites change elapsed time. Sandbox skips waiting.
4. Use the resulting purchases, freight, labour, storage and fuel consumption in the economy. Prices remain regional scenarios where comparable quotes are absent. Keep game pacing separate from the physical coefficients.

## Worked checks and their limits

**Adobe.** Ten square metres of net wall × 0.20 m × 1,750 kg/m³ gives 3,500 kg. Round up once to 185 packs of 19 kg. Moulding six packs needs 120 kg prepared soil, 2 kg fibre and 20 L water. The 132 kg wet output leaves 10 kg of preparation losses. Drying leaves 114 kg. Thickness, density, losses and labour need measurements on the same soil and technique.

**Weather.** [FAO-56, chapter 3, equation 11](https://www.fao.org/4/X0490E/x0490e07.htm) gives saturation vapour pressure. Divide by its value at 25 °C, multiply by 1 minus 0.35 times cloud fraction and clamp to 0.25–1.4. Rain pauses exposed drying and multiplies covered progress by 0.55. The multipliers and reference days are assumptions. Relative humidity, airflow and internal moisture are missing. Drying completion cannot certify strength.

**Kiln.** Heat the dry solids and an equivalent lining mass through the temperature rise. Add residual water mass × 2.57 MJ/kg. Divide by assumed efficiency and round fuel up to whole bundles. [IPCC 2006, volume 2, chapter 1, table 1.2](https://www.ipcc-nggip.iges.or.jp/public/2006gl/pdf/2_Volume2/V2_1_Ch1_Introduction.pdf) supplies a default wood value of 15.6 TJ/Gg or 15.6 MJ/kg. Applying it to mixed biomass adds uncertainty. At 34% efficiency the 112 kg load needs 28 kg fuel. At 25% it would need 38 kg. Compare measured fuel weight, fuel moisture, load and saleable output across several firings before treating either estimate as predictive.

**Salvage.** Multiply installed counts by material recovery and, for wear-sensitive goods, remaining condition. Round down. Recovery rates need paired inventories before dismantling and after sorting reusable material.

## Updating a coefficient

Record the source and its limits in the catalogue. Keep formulas in [physical calibration](../web/v02/library/physical-calibration.js) and batch assumptions in [local industry](../web/v02/library/local-industry.js). Update the worked example and test an independently calculated case. Run the following from the repository root.

```sh
node scripts/report-v02-economy-parameters.mjs
node scripts/verify-v02-physical-calibration.mjs
node scripts/verify-v02-local-industry.mjs
node scripts/verify-v02-local-industry-browser.mjs
```

Inspect the register diff for changed units, source coverage and downstream quantities. These checks verify arithmetic and gameplay. Field validation requires independent observations from comparable sites.
