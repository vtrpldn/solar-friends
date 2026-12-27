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

`friction.js` keeps one record per pair in `s.ties`: the last day they spent time together, and any strain (0–100). It runs once a game hour.

- **What adds strain:** housemates whose bedtimes are 1.25 hours or more apart (9 a day), working side by side below 35 energy (6 an hour), and a particular person sharing a job with a loose one (5 an hour). Close friends take half.
- **What eases it:** 4 on a day that adds none, 5 to 8 for pleasant company once a day, and 30 for a talk about it. A talk the player asked for in **Residents → Relationships** settles it.
- **At odds, from 40:** they work 10% slower together, choose other company and venues, decline an invitation where the other is sitting, and lose 2 friendship a day.
- **Close friends, from 64:** they work 8% faster side by side. Friendship grows at half speed from there, and a pair's fourth talk in a day counts a quarter.
- **Distance:** after ten days without spending time together, friendship falls by 1 a day, down to 20.

## Dreams

Each resident has three, one after the other: the building in their profile, then the two in `dreams.js`. The later ones ask for a building, friends, courses taught, festas, a tradition, a skill or pages of a collection. At most one comes true per day. A dream that comes true is a happy day and a memory. It gives no lasting advantage.

## Venues

`venue-feel.js` gives each venue its own rates for company, fun and rest, and what a shared visit adds to a friendship (1 to 4). Reserved residents get more from quiet places, sociable ones from lively ones. Card hands favour practice and a clear head, and the evening's winner is announced at 21:00.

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

**Strain** (`wellbeing.js`). Once a game hour, each resident at home gains an hour of strain for every problem they are living with and loses half an hour for each that is fine, up to 72. The problems are hunger or a pantry below one portion each, thirst or empty tanks, no wash or toilet, exhaustion, loneliness and boredom. Two comforts build much more slowly: sleeping in a tent after day 21, and having no leisure place after day 14. **Mood** (0–100) is worked out from strain and shown in the resident's Overview.

**Questions** (`roda.js`, `roda-choices.js`). Anyone with six hours of strain on a subject can raise it. On Sunday the roda asks up to three questions. If no roda is held, they come to the player on Sunday evening instead. Each answer in Neighbours changes something: cooking ahead, buying more food, town shifts, fuller tanks, time to wash, an easier week, a small festa, or a promise to build a home or a leisure place. Most run until the next roda. A promise runs three or four weeks.

**Being ignored.** A question left open, or answered “Not this week”, counts against the village if the problem is still there a week later. After two, someone with 20 hours of strain on a bodily or social need gives a week's notice, with an urgent alert. They stay if the problem eases, and an answer buys one more week. Otherwise they walk to the road and go. Only one person can be on notice, departures are two weeks apart, the last three residents never leave, and nobody leaves over comforts alone. After four weeks they may write asking to come home. `departures.js` clears every record that names them.

**Illness.** About a day of hunger, thirst, no washing or exhaustion can make someone ill. They work at 60% pace until they have had 30 hours of food, water and rest, sooner when resting. At most half the village is ill at once, and nobody dies.

**Applicants** (`newcomer-visit.js`) look around before accepting a bed: a day of food and 3 L of water each with them included, a working toilet, a village mood of 50 or more and nobody on notice. Each also hopes for one thing. Having it means a happier first two weeks.

All thresholds are authored estimates. Check with `node scripts/verify-v02-roda-wellbeing.mjs` and `node scripts/verify-v02-roda-browser.mjs`.

## Assumptions and limits

- Fees, turnout, the helper pace and every goodwill step are authored estimates, not sourced figures. The course fee is in the range of a day workshop with lunch at a Brazilian permaculture site.
- Neighbours appear at the event and vanish after it. They do not walk in, use toilets or water, or have names.
- A mutirão does not change what the residents themselves choose to work on.
- The roda has no votes. Several people can share a problem, and the player decides.
- Strain rates, goodwill terms and venue rates are authored game values.
- Residents break off from a festa or roda only for a pressing bodily need, and return while it lasts. At a festa, each resident gets one chance to eat on arrival. Neighbours eat at 18:00. Only attendees count toward the food shortage penalty. A friends-only festa uses firewood and June corn once the first friend arrives.
- Rain halves the neighbours who come to a festa unless it is held in the community hall or music gazebo, and halves the pace of neighbours at a mutirão. The Neighbours screen estimates the share of a building a mutirão would add on a dry day.
- Guest stays, craft sales and a roadside stall are not modeled.
- In sandbox, events run with unlimited food and no money changes hands.

## Checks

`node scripts/verify-v02-friendships-goodwill.mjs` covers strain, making up, goodwill terms, requests, dreams, venue rates, cards and invitations.

A story playthrough on 2026-11-25 (Cerrado, with savings raised to R$250,000 so every building could be tried) ran these events weekly for over 180 days without an error. It led to the goodwill fade, guests eating from any food in stores, the longer roda, and course participants standing under the classroom roof.

`node scripts/verify-v02-village-life.mjs` plays thirteen days in a village: planning rules, a mutirão, a returned day of work, the Sunday roda, a festa and a taught course, with saves in the middle of each. Story checks cover fees, lunches, attendance after reloading, schedule conflicts and the 12-entry history limit for completed, missed and called-off events.
