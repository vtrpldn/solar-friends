---
description: Climate sources, weather generation, and watershed assumptions for the v2 simulation.
---
# Weather and water

## Why

A single weather sample drives the forecast, scene lighting, rainfall, and solar production. Water shortages then depend on stored reserves, extraction, and the season. One game day remains 3,200 simulation seconds.

## Climate references

Amazônia, Pantanal and Pampa use illustrative monthly gameplay curves for rainfall, rainy days and temperature. They represent humid lowlands, a seasonal floodplain and southern grasslands respectively.

The other three January–December profiles use INMET 1991–2020 normals for São Paulo Mirante de Santana (83781), Brasília (83377), and Petrolina (82983). These represent particular climates within Mata Atlântica, Cerrado, and Caatinga; they do not describe every location in each biome. The [source extract](simulation-climate-sources.json) records table URLs, source-file SHA-256 hashes, station rows, and values. The tables are precipitation in mm/month, days/month with at least 1 mm precipitation, and mean compensated temperature in °C.

The source is [INMET's climate normals](https://portal.inmet.gov.br/normais). Values are bundled locally and gameplay never fetches weather. Months with rounded zero rainy days but positive precipitation use trace drizzle; this is an explicit interpolation assumption.

## Authored weather behavior

A hash of seed, absolute day, and model version determines weather. Shared three-day wet/dry draws create persistence. Wet days have one six-hour rain period, with total precipitation varying between half and one-and-a-half times the monthly mean per rainy day. Temperature uses a four-degree diurnal amplitude and a daily offset within two degrees of the monthly normal. Cloud cover and storm duration are gameplay assumptions, not observed hourly data.

Clouds reduce solar output by up to 75%. Forecasts show three calendar days, including today, with rainfall categories and temperature bands rounded outward to five degrees. Opening progress cannot start or stop weather. Save/reload and forecast inspection cannot reroll it.

### Storms

Some wet days (10 mm or more) also bring strong wind. The land seed decides which, so a save always meets the same storms. None come in the first seven days or in Sandbox. The forecast marks them and the village is told within a day of arrival. Nothing stops play to ask for a decision. A standing order under the forecast says what the village does before every storm: nothing (the default), tie buildings down, or cover crop beds. The last two use timber. If timber is short, the village tries again each hour until the wind arrives. Wind lowers building condition and crop yield. Trees within 16 m shelter a site by up to half, and a bare riverbank adds flood damage. A severe storm can bring down a lone tree and refreshes fallen wood. Dry weather has no event of its own: open beds dry out unless they are watered, and crop residues left on a bed after harvest slow the drying.

The wind comes with about a tenth of days that are wet enough, which gives five to eleven windstorms a year in most biomes and about two in the Caatinga. Two or three of them a year are more than strong wind, and a severe one comes about once in one to two years. Weather services call gusts above [25 m/s](https://link.springer.com/10.1007/s00382-025-07811-8) severe, and [tropical Brazil](https://meetingorganizer.copernicus.org/ECSS2025/ECSS2025-220.html) sees favourable conditions for them for at most about 60 hours a year. No source found gives damaging winds per year at one place, so the counts are an estimate in `storms.js`, not storm statistics.

### Slopes and earthworks

Hillsides of 25% or more take 1.6 times as long to walk, so residents go around them where they can. A made path halves the penalty, and shaping the land removes it. Shaping land costs R$6 per cubic metre for a hired backhoe. A building site must be level before work starts. Camp gear, garden furniture, lamps and drying racks stand on legs or posts cut to the ground, and garden beds follow the slope, so those need no levelling. Residents dig up to 20 m³ by hand, at 3.96 person-hours per cubic metre ([SINAPI 93358](https://orcamentor.com/composicao/93358/)). For more, the village hires the backhoe, or digs it all by hand if it can't pay. The hire comes back if the plan is cancelled before building starts. The machine's own few hours on site are not simulated. Undoing a stroke before time passes returns the money. Sandbox land is free to shape.

## Authored watershed behavior

Each map shares one aquifer and one river reserve. Water abundance multiplies an aquifer capacity of 120,000 L and upstream supply of 8,000 L/day. Initial reserves and upstream supply also depend on the reference location's monthly rainfall relative to its wettest month.

An off-map 4,000 m² recharge catchment supplies delayed runoff with a two-day release time. Up to 60% of released runoff recharges the aquifer; groundwater discharges to the river with a 180-day time constant. The river discharges downstream with a one-day time constant. These dimensions and coefficients are game assumptions rather than a surveyed watershed. They represent land beyond the playable map, so plot rainfall and roof capture are separate inputs.

Wells share groundwater; pumps and manual river hauling share river water. Equipment throughput remains a separate limit. Hydropower scales with flow and does not consume water. Collection order is stable by infrastructure ID. This is deterministic allocation, not hydraulic pressure simulation.

Cistern catchment is 16 m² and a standalone barrel is 1 m². A collector can also claim the nearest completed roof within six cells; each roof belongs to at most one collector. Roof area uses its building footprint. Capture efficiency is 80%; rejected water and overflow enter delayed runoff. Accounts distinguish catchment rainfall, capture, overflow, recharge, baseflow, extraction, and downstream discharge.

## Where the water goes

Household tanks, cisterns and camp can maintain a drinking reserve of 10 L per resident, with a minimum of 24 L and a maximum of the tank capacity. A trough takes water out of the drinking supply. Pipes fill connected potable tanks first, then split any unprotected balance between stocked livestock sites. A carrier checks the balance again at pickup. Turning off reserve maintenance releases the protected amount for livestock. Residents can still collect river water for the animals when a tank has no surplus. Empty pens and failed crops waiting to be cleared receive no automatic refills.

## River power

The seasonal water budget models the amount of water available locally for withdrawal. A turbine also has access to throughflow that stays in the channel. As a gameplay assumption, a reference outflow of 8,000 L/day corresponds to 20 L/s in the turbine channel. The flow varies in proportion to actual watershed outflow, up to 65 L/s. This leaves the water ledger unchanged. Active river generators less than 16 m apart along the channel share the same flow. Coastal generators use tides independently.

The rendered river is flat. The game estimates the drop available to a side channel from natural land relief on the chosen bank, sampled 15 m inland from the river edge. The estimate starts at 0.45 m, adds 45% of local relief and caps at 5 m. Raising a foundation or editing the land cannot increase it. Power in kW equals 9.81 times drop in metres times flow in m³/s times 65% efficiency, subject to a 2.34 kW nameplate limit and equipment condition.

At the reference flow a 1.7 m drop supplies about 217 W throughout the night. That can maintain refrigeration and some lights. Stronger flows, batteries or other generation can support workshop loads. The placement and inspection estimates show current generation and a range across typical months, using local rainfall, upstream supply and the current equipment condition. Storm timing, withdrawals and delayed groundwater release change actual production.

## Checks

`verify-v02-utility-dispatch.mjs` checks drinking reserve priority, shared troughs, empty pens and terminal crop failure. `verify-v02-tidal-power.mjs` covers site estimates, sharing, output limits, equipment wear, independent tidal power and reloading.

`verify-v02-realism-weather.mjs` compares generated monthly rainfall, rainy days, and temperature with the reference profiles over 1,000 synthetic years. `verify-v02-realism-water.mjs` runs a year across all nine biome/water combinations and checks conservation, competing extraction, delayed recharge, and unique roof ownership. These establish model behavior, not local hydrological accuracy.
