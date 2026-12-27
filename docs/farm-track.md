# The farm track

The way in is a farm track, not a finished road. Its state lives in `s.mainRoad`; the rules are in `web/v02/weekend/farm-track.js` (wear and weather), `track-works.js` (work, vehicles, moving it), `road-planner.js` (where a track can run) and `road-layout.js` (the line itself).

## Where it runs

Each new map gets its own gate, line and parking. The planner looks for the easiest way over the ground: no steeper than 16%, clear of the river and the shore, and around what already stands there. The same land always gives the same track. Villages saved before this keep their old curve, worn bare.

The track is recorded in 4 m sections, each with its own bare earth, width of wear, rut depth, moisture, gravel, drains and width.

## Weather and wear

| Rule | Value | Basis |
| --- | --- | --- |
| Water the top soil holds | 40 mm, soft above 14 mm, fully soft at 34 mm | Engineering assumption |
| Drying | 3.5 mm a day in sun, plus a share that seeps away | Engineering assumption |
| Drains | 35% more rain runs off, and seepage is about three times faster | Engineering assumption |
| Rut added by one car pass | 0.2 mm dry, 4 mm soaked | [Rut study][rut]: a 2–4 t vehicle left under 1 cm in two passes |
| Rut added by one truck pass | 1 mm dry, 22 mm soaked | Extrapolated from the same study: a heavy truck left 2–4 cm in 4–8 passes on part-saturated ground |
| Grass coming back | Half the bare earth in about seven weeks without traffic | Engineering assumption |

Feet get no easier going from the track while it is mud.

## Vehicles

- A car drives in at about 15 km/h on a sound track. Mud and ruts slow it.
- A car sinks in where ruts pass 13 cm on soft ground. Digging it out takes 35 minutes (estimate).
- The supplier truck does not drive over very soft ground or ruts deeper than 18 cm. The driver leaves the load at the gate, and residents barrow it in: 60 kg a trip at 3 km/h, plus three minutes of loading and unloading. Nothing counts as delivered until it is in.

## Work

Work goes 4 m at a time. Residents do it, and gravel comes out of the stone in store.

| Task | ILO rate for an eight-hour day |
| --- | --- |
| Clearing medium bush | 200 m² |
| Digging out roots | 175 m² |
| Digging medium soil | 3.5 m³ |
| Barrow haulage | 8.5 m³ up to 20 m, falling to 4.5 m³ beyond 100 m |
| Spreading | 13.5 m³ |
| Compacting by hand | 9 m³ |

Source: [ILO/ASIST Technical Brief No. 2][ilo]. A World Bank paper gives a similar [12–15 m³ of gravel spread a day][wb].

- **Filling ruts** packs the volume of two wheel lines. Residents do it unasked above 8 cm unless you switch that off.
- **Drains** are a ditch on each side, 0.15 m³ per metre of track.
- **Gravel** is 12 cm deep under both wheel lines, 1.4 m wide in all. That is 14 stone packs (280 kg) a metre. [South Dakota's catalogue][sd] gives 11.5 to 16.5 cm for up to five heavy trucks a day.
- **Widening** adds 1.5 m, so wheels spread out and ruts deepen about half as fast.
- **Felling** one tree in the way, digging out its stump and wheeling the wood in takes five hours (estimate). The wood goes to the stores as far as there is room.

Earth and gravel are only packed when the ground is dry enough. Ditches can be dug in the wet.

## Moving it

Choose where the cars should park. The gate stays. The planner follows the present track where it can and goes round trees unless felling one saves a longer detour. The panel shows the length, hours and trees before you decide. The old track stays in use until the new one is cut, the clearing is level and the supplies at the receiving pile have been wheeled over. Then grass takes back what was left behind.

In a village with a founding agreement, a new track is a land and work decision for the roda. Upkeep of the present track is not.

The parking cannot move while a car shelter stands over it.

## Simplifications

- Paved village paths join the track but do not strengthen it. They are made for feet and barrows.
- Goods left at the gate do not get wet or spoil faster.
- Mud does not add fuel or wear to the cars.

[ilo]: https://www.academia.edu/7463085/PRODUCTIVITY_NORMS
[wb]: https://documents1.worldbank.org/curated/en/805291468767426071/text/272340PAPER0SS1thods0for0Road0Works.txt
[sd]: https://19january2021snapshot.epa.gov/sites/static/files/2015-10/documents/2003_07_24_nps_gravelroads_appa_0.pdf
[rut]: https://topsoil.nserl.purdue.edu/nserlweb/isco99/pdf/ISCOdisc/SustainingTheGlobalFarm/P224-Gatto.pdf
