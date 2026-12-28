# Neighbours, mutirões, courses and festas

The village has neighbours. They are not residents: they come for an event and leave after it. `village-life.js` owns the rules, `village-life-ui.js` the **Neighbours** screen (key O), and `visitors.js` draws the people who came.

## Why

An ecovila is a community among other communities. These events give the kitchen, the hall, the classroom and the gathering places something to be for, and give the village ways to live that are not selling produce or taking day shifts in town.

## Goodwill

One number, 0–100, starting at 40. It sets how many people come: up to `2 + goodwill/12` neighbours to a mutirão (2–10), up to `4 + goodwill/10` to a festa (4–14), and more course participants. It rises by 3 when a friend returns a day of work, by up to 6 after a festa with neighbours, and by 1 after a course. It falls by 5 when people are called out for nothing, including a mutirão whose materials never arrive, or a course collapses, by 2 for each neighbour sent home from a mutirão without lunch, and when festa guests go hungry. Calling an event off before its day costs nothing.

Goodwill is kept up, not banked. Each week it loses 8% of whatever it holds above 30, so a village that stops hosting drifts back to plain acquaintance within a year, and one that hosts every week settles in the 80s rather than at 100. Below 30 it recovers by 1 a week.

### What goodwill is worth

`goodwill.js` holds the terms. A new village starts at 40, in the neutral band, where nothing changes.

| Goodwill | Produce stall and café | Borrow 2 seed packets, give back | Letters each Monday |
| --- | --- | --- | --- |
| Under 15 | 10% less | Nobody lends | 1 |
| 15–34 | Usual | 3 | 2 |
| 35–59 | Usual | 3 | 3 |
| 60–79 | 5% more | 2 | 4 |
| 80 and up | 10% more | 2 | 5 |

From nine days after the last request, a neighbour asks for food, timber or a day of work. Helping adds 4 or 5 goodwill. The request lasts four days, and refusing or ignoring it costs nothing.

## Friendships and strain

Friendship never changes how fast anyone works. It is time spent together, and it shows in what people choose. `friction.js` keeps one record per pair in `s.ties` and reads the clock once a game hour.

- **Growing:** 24 (friends) takes about 50 hours of company and 64 (close friends) about 200, after [Hall's 2018 study](https://news.ku.edu/news/article/2018/03/06/study-reveals-number-hours-it-takes-make-friend). In a played village the closest pairs were friends within one to two months, and two months in none were close friends yet. Visits are drawn shorter than they would last, so each stands for a set time: a talk 1 hour, or 1.5 about a shared interest; lunch 0.75; a venue 0.5 to 1.25; an hour side by side on a job 0.25; an hour at a festa or roda 1; a day under one roof 0.5. Someone who was listened to gains half as much again. A pair can take in 4 hours a day. Friendship does not fade.
- **What friends do:** sit, eat and spend evenings together, join each other's jobs, take their worries to each other, and look in on a friend who is lonely or low. Each resident says who they would like to live with, or apart from.
- **What causes strain:** only things that happened. A housemate who comes to bed after others are asleep wakes them; the fourth night in a fortnight starts to count (6 a night). Someone who did under a third of the usual work in a week, with no trip to town, upsets whoever did the most (30). Breaking a promise about either adds 12 or 30. Close friends take half.
- **What settles it:** 3 a day once nothing new has happened. The one at fault apologises after four days, or nine if they find it hard. An apology takes off 25 and brings a promise: to come in quietly, which holds unless they are below 25 energy, or to do a fairer share, which means fewer breaks for a fortnight. Suggesting a talk in **Residents → Relationships** only brings it forward.
- **At odds, from 40:** they choose other company, venues and jobs where they can, and decline an invitation where the other is sitting. Their friendship stops growing until it passes.

## Dreams

Each resident has three, one after the other: the building in their profile, then the two in `dreams.js`. The later ones ask for a building, friends, courses taught, festas, a tradition, a skill or pages of a collection. At least 30 days pass between one and the next. One that comes true is a happy day, once, and a memory. It gives no lasting advantage.

## Venues

`venue-feel.js` gives each venue its own rates for company, fun and rest, and how much company a shared visit is worth to a friendship. Reserved residents get more from quiet places, sociable ones from lively ones. Card hands favour practice and a clear head, and the evening's winner is announced at 21:00.

## Events

| Event | When | Where | What it needs | What it gives |
| --- | --- | --- | --- | --- |
| Mutirão | Saturday or Sunday, 08:00–16:00 | A building under construction | Its materials on site; a portion of food per neighbour at 12:00 | Each neighbour works at 70% of a resident's pace, up to 97% of the building. The village then owes one day of work |
| Weekend course | Saturday or Sunday, 09:00–15:00 | A finished outdoor classroom or community hall | A resident to teach, who is kept from other work; lunch for the participants | R$120 per participant with lunch, R$95 without. 2–12 come. One course a fortnight |
| Festa | Any day, 17:00–21:00 | A finished gathering place, fire circle or community hall | A portion of food for everyone; 2 pieces of timber for the fire | Company and enjoyment for the friends, memories, and goodwill when neighbours come. In June it is a festa junina and uses 4 kg of sweet corn if there is some |
| Roda | Sunday, 18:00–19:30 | A gathering place | Nothing | The friends who are free sit together; what they say is kept as minutes. Lasting problems become questions for the player |

A day of work owed is returned by sending a resident from the Neighbours screen. The booking can be called off until they set out. They leave between 08:00 and 11:00 when rested and free, are away for a working day like a town shift, and are not paid. Help already asked for counts towards the limit of two days owed. Guests eat as residents do: a portion of whatever the stores hold, oldest first, so a village without a kitchen can still feed a mutirão from ingredients.

A teacher cannot book a paid shift or a day of help with neighbours on the same morning. If an earlier shift slips into the course day, the teacher keeps the class and takes the next available shift. Other residents handle supply runs that morning. When a teacher attends less than 40% of a class, the village returns the fees and loses goodwill.

## Wellbeing, the roda's questions and leaving

Story only. Sandbox has none of this.

**Strain** (`wellbeing.js`). Once a game hour, each resident at home gains an hour of strain for every problem they are living with and loses one for each that is fine, up to 96. The problems are hunger or a pantry below one portion each, thirst or empty tanks, no wash or toilet, exhaustion, loneliness and boredom. Two comforts build much more slowly: sleeping in a tent after day 60, and having no leisure place after day 30. **Mood** (0–100) is worked out from strain and shown in the resident's Overview.

**Questions** (`roda.js`, `roda-choices.js`). Anyone with six hours of strain on a subject can raise it. On Sunday the roda asks up to three questions. If no roda is held, they come to the player on Sunday evening instead. Each answer in Neighbours changes something: cooking ahead, buying more food, town shifts, fuller tanks, time to wash, an easier week, a small festa, or a promise to build a home or a leisure place. Most run until the next roda. A promise runs 30 days for a leisure place and 90 for a home.

**Being ignored.** A question left open, or answered “Not this week”, counts against the village if the problem is still there a week later. After two for food or water, or four for anything else, someone with 20 hours of strain on a bodily or social need gives notice, with an urgent alert: a week for food or water, 30 days otherwise. They stay if the problem eases, and an answer buys one or two more weeks. Otherwise they walk to the road and go. Only one person can be on notice, departures are 30 days apart, the last three residents never leave, and nobody leaves over comforts alone. After about twelve weeks they may write asking to come home. `departures.js` clears every record that names them.

**Illness.** A day of hunger, 14 hours of thirst, two days of exhaustion or three without washing can make someone ill. They work at 60% pace until food, water and rest bring them round: a day and a half after thirst, two or three days after hunger or poor hygiene, about a week after exhaustion. At most half the village is ill at once, and nobody dies.

**Applicants** (`newcomer-visit.js`) look around before accepting a bed: a day of food and 3 L of water each with them included, a working toilet, a village mood of 50 or more and nobody on notice. Whoever accepts moves in 30 days later (`s.community.arrivals`), and their bed is kept. If it is gone by then they take another, ask again weekly for four weeks, then look elsewhere. In Sandbox they come at once.

Where each time comes from: [How long things take people](people-times.md). The other thresholds are authored estimates. Check with `node scripts/verify-v02-roda-wellbeing.mjs` and `node scripts/verify-v02-roda-browser.mjs`.

## Everyday places

Four small buildings and one kind of trouble. Nothing here creates goods or money: every kilo on a table came from a shelf, and every coin came from somebody who took something. Residents carry it all on foot (`errands.js`), and no choice ever interrupts play.

### Escaped goats

Goats leave for two causes only. After `HUNGRY_HOURS` without feed or water they push through the fence, and a keeper with less than `TIRED_KEEPER` energy may leave the gate unlatched. They walk to a standing bed and each eats `BROWSE_KG_PER_HOUR`, about 5 kg of fresh leaves over a long day. Goats eat 1.8 to 2.0% of their body weight in dry matter a day ([MSD Veterinary Manual](https://www.msdvetmanual.com/management-and-nutrition/health-management-interaction-goats/nutrition-of-goats)). The bed loses that crop for good. Somebody notices, coaxes them out and leads them home. A spring latch (one fastener pack) ends the open gates, not the hunger.

### Roadside honesty stall

People driving past buy from 07:00 to 18:00. `buyersPerDay` multiplies vehicles, the share that stops, weekday, rain, distance from the road gate, variety, freshness and the price level. Low-traffic rural roads carry between 5 and 200 vehicles a day; `PASSING` (100) and `STOPPING` (5%) are our estimates inside that range, not measurements. A [field study of a flower honour box](https://econpapers.repec.org/RePEc:eee:soceco:v:57:y:2015:i:c:p:186-199) found payments high enough to be profitable but gives no rate we could use, so the shares in `paid` are estimates too: about one buyer in ten leaves nothing, a few pay short, most pay what the board says.

Residents set spare food aside before the rest is packed for the market, carry up to 16 kg a trip, clear away spoiled food and empty the money box in the late afternoon. In a test village with a steady surplus the stall took about R$ 37 a day, mostly in place of town sales. It needs automatic meal planning, because that is what tells residents what is spare.

### Swap corner

On Saturday from 09:00 to 11:30 one resident sits at the table with up to 16 kg of spare food, seeds beyond `SPARE_SEEDS` packets and spare baskets. Three to five neighbours come, half of them only if it is dry. They swap whole units for the same value in town prices, within 15%. There is no money, no goodwill and no debt. What the player asks for decides what six in ten of them bring. `swapCallers` is the one place that decides who comes.

### Community fridge

A cooler with its own shelf. It cools with power at the same rate as a kitchen's cold storage. After eating there, residents with a careful trait put their name on one portion for up to `LABEL_DAYS`. Others go elsewhere while anything else is ready; if nothing is, someone eats the labelled portion and that causes a small strain (`plate`), which passes like any other. Visitors do not leave food in it.

### Own plots

Four beds of 4.5 m². Residents who like growing, nature or food take one in their free time. They dig, sow, water, weed and pick there only in their free time, and a break does not undo what was dug. A plot uses two seed packets when at least four are in store; otherwise they plant flowers, which feed nobody. Growth uses the crop table, soil moisture, season and weeds, and yields 70% of a tended bed. For comparison, a UK study found [about 1.8 kg/m² a year over 87 visits](https://eprints.whiterose.ac.uk/172095/1/sustainability-13-02628-v2.pdf) on allotments. Water comes from the nearest tank with some to spare. Harvests are carried to the shared stores. A plot is free again when its owner moves away.

## Assumptions and limits

- Fees, turnout, the helper pace and every goodwill step are authored estimates, not sourced figures. The course fee is in the range of a day workshop with lunch at a Brazilian permaculture site.
- Neighbours appear at the event and vanish after it. They do not walk in, use toilets or water, or have names.
- A mutirão does not change what the residents themselves choose to work on.
- The roda has no votes. Several people can share a problem, and the player decides.
- Strain rates, goodwill terms and venue rates are authored game values.
- Residents break off from a festa or roda only for a pressing bodily need, and return while it lasts. At a festa, each resident gets one chance to eat on arrival. Neighbours eat at 18:00. Only attendees count toward the food shortage penalty. A friends-only festa uses firewood and June corn once the first friend arrives.
- Rain halves the neighbours who come to a festa unless it is held in the community hall or music gazebo, and halves the pace of neighbours at a mutirão. The Neighbours screen estimates the share of a building a mutirão would add on a dry day.
- Guest stays are not modeled. The only craft sold at the roadside is the harvest basket.
- In sandbox, events run with unlimited food and no money changes hands.

## Checks

`node scripts/verify-v02-friendships-goodwill.mjs` covers friendship, strain, making up, goodwill terms, requests, dreams, venue rates, cards and invitations.

A story playthrough on 2026-11-25 (Cerrado, with savings raised to R$250,000 so every building could be tried) ran these events weekly for over 180 days without an error. It led to the goodwill fade, guests eating from any food in stores, the longer roda, and course participants standing under the classroom roof.

`node scripts/verify-v02-village-life.mjs` plays thirteen days in a village: planning rules, a mutirão, a returned day of work, the Sunday roda, a festa and a taught course, with saves in the middle of each. Story checks cover fees, lunches, attendance after reloading, schedule conflicts and the 12-entry history limit for completed, missed and called-off events.

`node scripts/verify-v02-goat-escapes.mjs` and `node scripts/verify-v02-everyday-places.mjs` cover the everyday places, including saves in the middle of an errand and taking a stocked stall down.
