# Neighbours, mutirões, courses and festas

The village has neighbours. They are not residents: they come for an event and leave after it. `village-life.js` owns the rules, `village-life-ui.js` the **Neighbours** screen (key O), and `visitors.js` draws the people who came.

## Why

An ecovila is a community among other communities. These events give the kitchen, the hall, the classroom and the gathering places something to be for, and give the village ways to live that are not selling produce or taking day shifts in town.

## The farms along the road

There is no goodwill score. `neighbours.js` describes three households that share the village's road, and what the village has with each of them is a count of days of work and a short memory of what happened.

| Farm | Who | What they keep | Hands | Household | Walk | Heavy weeks |
| --- | --- | --- | --- | --- | --- | --- |
| Sítio Boa Vista | Dona Zefa, Seu Raimundo and their two sons | Dairy cows and a field of corn | 4 | 6 | 25 min | 5–18 February (silage), 8–17 September (planting corn), and four days after a storm that brings fence down |
| Sítio do Açude | Dona Lourdes and her daughter Cida | Beans, cowpeas and the district's seed bank | 2 | 3 | 15 min | 10–21 January and 6–17 May (bean harvests) |
| Chácara Beija-Flor | Tião, Marta and Marta's brother Nando | Cassava, pumpkins and a flour house | 3 | 4 | 35 min | 9–18 April (pumpkins), 4–17 July (farinha) |

- **Days of work.** Every neighbour who comes to a mutirão is a day the village owes their farm, in the tradition of *troca de dias*. That holds when the materials were missing, when lunch ran out, and when the mutirão is called off on the morning itself: they gave up their day. A resident sent from the Neighbours page walks over, works a full day unpaid and takes one day off the count. A day can also be given ahead, and the farm then owes it; a farm accepts no more of those than it has hands.
- **How much a farm lends.** Each of its hands once to people it hardly knows, so nine people at most for a new village. Once the village has returned a day or the family has eaten at a festa, twice over. A farm in its heavy weeks sends nobody.
- **When a farm asks.** On the first day of its heavy weeks, and at Boa Vista on the day after a storm of strength 0.55 or more (the village's own storm, from `storms.js`), a farm asks for hands: up to two of the days it is owed, or one day as a favour it will owe back. Not giving a favour costs nothing. Letting the heavy weeks pass without the days owed means that farm lends nobody until the debt is paid.
- **Festas.** Whole households are invited by farm. Guests who all eat make the farm one that knows the village; guests who go hungry remember that instead.
- **Seeds.** Açude keeps the seed bank. Borrowing 2 packets books a call: Cida walks them over at 07:30 the next morning and stays twenty minutes. Packets given back are set aside at once and collected the same way. The seed bank asks 3 back for 2, and 2 for 2 once any loan has been given back.
- **Town prices** do not depend on the neighbours. The produce stall and café pay everyone the same.
- **Letters.** Three people write each Monday. A festa with neighbours who ate, and a course, each add one for the following 30 days.
- **Courses** draw 4 to 7 people the first time and one more for each course taught, up to 12: people hear of it from those who came.

`farmsOn(day)` lists what each farm has over for a swap (milk and corn, beans and cowpeas, cassava and pumpkins; doubled for eight weeks after that crop's harvest), for the swap corner to use.

Neighbours are drawn walking in from the gate during the 45 minutes before a mutirão or festa and walking home afterwards (`visitors.js`).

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
| Mutirão | Saturday or Sunday, 08:00–16:00 | A building under construction | Its materials on site; a portion of food per neighbour at 12:00 | Each neighbour works at 70% of a resident's pace, up to 97% of the building. The village then owes each helper's farm a day of work |
| Weekend course | Saturday or Sunday, 09:00–15:00 | A finished outdoor classroom or community hall | A resident to teach, who is kept from other work; lunch for the participants | R$120 per participant with lunch, R$95 without. 2–12 come. One course a fortnight |
| Festa | Any day, 17:00–21:00 | A finished gathering place, fire circle or community hall | A portion of food for everyone; 2 pieces of timber for the fire | Company and enjoyment for the friends, memories, and neighbours who know the village. In June it is a festa junina and uses 4 kg of sweet corn if there is some |
| Roda | Sunday, 18:00–19:30 | A gathering place | Nothing | The friends who are free sit together; what they say is kept as minutes. Lasting problems become questions for the player |
| Meeting | The evening something weighty comes up, 18:00–18:45 | A gathering place, or at camp before there is one | More than half the friends | A decision under the [community agreements](community-agreements.md) |

A day of work owed is returned by sending a resident from the Neighbours screen. The booking can be called off until they set out. They leave between 08:00 and 11:00 when rested and free, walk to the farm, are away for a working day like a town shift, and are not paid. Guests eat as residents do: a portion of whatever the stores hold, oldest first, so a village without a kitchen can still feed a mutirão from ingredients.

A teacher cannot book a paid shift or a day of help with neighbours on the same morning. If an earlier shift slips into the course day, the teacher keeps the class and takes the next available shift. Other residents handle supply runs that morning. When a teacher attends less than 40% of a class, the village returns the fees, and the class does not count towards word of mouth.

## Wellbeing, the roda's questions and leaving

Story only. Sandbox has none of this.

**Strain** (`wellbeing.js`). Once a game hour, each resident at home gains an hour of strain for every problem they are living with and loses one for each that is fine, up to 96. The problems are hunger or a pantry below one portion each, thirst or empty tanks, no wash or toilet, exhaustion, loneliness and boredom. Three comforts build much more slowly: sleeping in a tent after day 60, having no leisure place after day 30, and [eating too much of the same](diet.md). **Mood** (0–100) is worked out from strain and shown in the resident's Overview.

**Questions** (`roda.js`, `roda-choices.js`). Anyone with six hours of strain on a subject can raise it. On Sunday the roda asks up to three questions. If no roda is held, they come to the player on Sunday evening instead. Each answer in Neighbours changes something: cooking ahead, buying more food, town shifts, fuller tanks, time to wash, an easier week, a small festa, or a promise to build a home or a leisure place. Most run until the next roda. A promise runs 30 days for a leisure place and 90 for a home.

**Being ignored.** A question left open, or answered “Not this week”, counts against the village if the problem is still there a week later. After two for food or water, or four for anything else, someone with 20 hours of strain on a bodily or social need gives notice, with an urgent alert: a week for food or water, 30 days otherwise. They stay if the problem eases, and an answer buys one or two more weeks. Otherwise they walk to the road and go. Only one person can be on notice, departures are 30 days apart, the last three residents never leave, and nobody leaves over comforts alone. After about twelve weeks they may write asking to come home. `departures.js` clears every record that names them.

**Illness.** A day of hunger, 14 hours of thirst, two days of exhaustion or three without washing can make someone ill. They work at 60% pace until food, water and rest bring them round: a day and a half after thirst, two or three days after hunger or poor hygiene, about a week after exhaustion. At most half the village is ill at once, and nobody dies.

**Applicants** (`newcomer-visit.js`) look around before accepting a bed: a day of food and 3 L of water each with them included, a working toilet, a village mood of 50 or more and nobody on notice. Some bring a child or an old parent, and then want beds and food for all of them ([families](families.md)). Whoever accepts moves in 30 days later (`s.community.arrivals`), and their bed is kept. If it is gone by then they take another, ask again weekly for four weeks, then look elsewhere. In Sandbox they come at once.

Where each time comes from: [How long things take people](people-times.md). The other thresholds are authored estimates. Check with `node scripts/verify-v02-roda-wellbeing.mjs` and `node scripts/verify-v02-roda-browser.mjs`.

## Everyday places

Four small buildings and one kind of trouble. Nothing here creates goods or money: every kilo on a table came from a shelf, and every coin came from somebody who took something. Residents carry it all on foot (`errands.js`), and no choice ever interrupts play.

### Escaped goats

Goats leave for two causes only. After `HUNGRY_HOURS` without feed or water they push through the fence, and a keeper with less than `TIRED_KEEPER` energy may leave the gate unlatched. They walk to a standing bed and each eats `BROWSE_KG_PER_HOUR`, about 5 kg of fresh leaves over a long day. Goats eat 1.8 to 2.0% of their body weight in dry matter a day ([MSD Veterinary Manual](https://www.msdvetmanual.com/management-and-nutrition/health-management-interaction-goats/nutrition-of-goats)). The bed loses that crop for good. Somebody notices, coaxes them out and leads them home. A spring latch (one fastener pack) ends the open gates, not the hunger.

### Roadside honesty stall

People driving past buy from 07:00 to 18:00. `buyersPerDay` multiplies vehicles, the share that stops, weekday, rain, distance from the road gate, variety, freshness and the price level. Low-traffic rural roads carry between 5 and 200 vehicles a day; `PASSING` (100) and `STOPPING` (5%) are our estimates inside that range, not measurements. A [field study of a flower honour box](https://econpapers.repec.org/RePEc:eee:soceco:v:57:y:2015:i:c:p:186-199) found payments high enough to be profitable but gives no rate we could use, so the shares in `paid` are estimates too: about one buyer in ten leaves nothing, a few pay short, most pay what the board says.

Residents set spare food aside before the rest is packed for the market, carry up to 16 kg a trip, clear away spoiled food and empty the money box in the late afternoon. In a test village with a steady surplus the stall took about R$ 37 a day, mostly in place of town sales. It needs automatic meal planning, because that is what tells residents what is spare.

### Swap corner

On Saturday from 09:00 to 11:30 one resident sits at the table with up to 16 kg of spare food, seeds beyond `SPARE_SEEDS` packets and spare baskets. One person walks over from each of the three farms (`neighbours.js`), unless their own heavy weeks keep them there; rain keeps about half of them home. They bring food the farm has over that week, or seeds, young trees or tools it keeps (`KEEPS`, authored). They swap whole units for the same value in town prices, within 15%. There is no money and no debt; the farm only remembers that it happened. What the player asks for decides what six in ten of them bring. `swapCallers` is the one place that decides who comes.

### Community fridge

A cooler with its own shelf. It cools with power at the same rate as a kitchen's cold storage. After eating there, residents with a careful trait put their name on one portion for up to `LABEL_DAYS`. Others go elsewhere while anything else is ready; if nothing is, someone eats the labelled portion and that causes a small strain (`plate`), which passes like any other. Visitors do not leave food in it.

### Own plots

Four beds of 4.5 m². Residents who like growing, nature or food take one in their free time. They dig, sow, water, weed and pick there only in their free time, and a break does not undo what was dug. A plot uses two seed packets when at least four are in store; otherwise they plant flowers, which feed nobody. Growth uses the crop table, soil moisture, season and weeds, and yields 70% of a tended bed. For comparison, a UK study found [about 1.8 kg/m² a year over 87 visits](https://eprints.whiterose.ac.uk/172095/1/sustainability-13-02628-v2.pdf) on allotments. Water comes from the nearest tank with some to spare. Harvests are carried to the shared stores. A plot is free again when its owner moves away.

## Assumptions and limits

- Fees, turnout, the helper pace, the farms, their calendars and lending limits are authored estimates, not sourced figures. The course fee is in the range of a day workshop with lunch at a Brazilian permaculture site.
- Neighbours walk in and out but do not use toilets or water. Their farms are off the map, and only the seed bank's keeper is drawn by name.
- A mutirão does not change what the residents themselves choose to work on.
- The roda's questions about lasting problems go to the player. The weightier decisions are made by the friends who come, at the roda or an evening meeting: see [community agreements](community-agreements.md).
- Strain rates and venue rates are authored game values.
- Residents break off from a festa or roda only for a pressing bodily need, and return while it lasts. At a festa, each resident gets one chance to eat on arrival. Neighbours eat at 18:00. Only attendees count toward the food shortage penalty. A friends-only festa uses firewood and June corn once the first friend arrives.
- Rain halves the neighbours who come to a festa unless it is held in the community hall or music gazebo, and halves the pace of neighbours at a mutirão. The Neighbours screen estimates the share of a building a mutirão would add on a dry day.
- The only craft sold at the roadside is the harvest basket. Guests who stay the night have [rules of their own](guest-stays.md).
- In sandbox, events run with unlimited food and no money changes hands.

## Checks

`node scripts/verify-v02-friendships-goodwill.mjs` covers friendship, strain, making up, town prices, letters, storm calls from Boa Vista, dreams, venue rates, cards and invitations.

A story playthrough on 2026-11-25 (Cerrado, with savings raised to R$250,000 so every building could be tried) ran these events weekly for over 180 days without an error. It led to guests eating from any food in stores, the longer roda, and course participants standing under the classroom roof.

`node scripts/verify-v02-village-life.mjs` plays thirteen days in a village: planning rules, a mutirão, a returned day of work, the Sunday roda, a festa and a taught course, with saves in the middle of each. Story checks cover fees, lunches, attendance after reloading, schedule conflicts and the 12-entry history limit for completed, missed and called-off events.

`node scripts/verify-v02-goat-escapes.mjs` and `node scripts/verify-v02-everyday-places.mjs` cover the everyday places, including saves in the middle of an errand and taking a stocked stall down.
