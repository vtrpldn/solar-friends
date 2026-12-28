# Weekend guests

People from town can stay the night in a home or canvas tent that nobody lives in. `guest-stays.js` owns the rules, `guestApi()` in `simulation.js` tells it what guests can reach, `village-life-ui.js` draws **Neighbours → Weekend guests**, and `visitors.js` draws the people. Guests are never in `s.people`: they do not work, vote or count as residents.

## Opening a place

The player picks a finished home or canvas tent and which meals to serve: all, breakfast only or none. While it is open, residents cannot live or sleep there, applicants are not offered its beds, and housing figures leave it out. It cannot be moved or removed. A resident makes up the beds first, about 1.5 hours for a home and half an hour for a tent, and again after every stay.

Closing takes effect at once if nobody has booked. Otherwise the booked guests still come, and the place returns to the residents when they leave.

## Booking

One morning between Monday and Thursday, each open place either is or is not booked for the coming weekend. The chance is 11%, plus up to 50% for reviews. A village without reviews counts as three stars, so a new one is booked about one weekend in three. The first few real reviews are blended with that. Each further open place gets 75% of the chance of the one before.

## The stay

| When | What |
| --- | --- |
| Friday 17:00 | Walk in from the road and unpack |
| 19:00 | Supper, then the evening at a festa, a fire circle or another gathering place |
| 22:00–07:00 | Asleep indoors |
| Saturday | Toilet, wash, breakfast, an outing, lunch, rest, a second outing, wash, supper, evening |
| Sunday 14:00 | Pay, write a review and walk out |

Guests walk the same paths as residents. They use the toilet in their home or the nearest one with room, wash where a resident could, and drink half a litre with each meal and outing from the nearest tank. All of it comes out of village water and goes into village tanks.

Residents eat first. A guest gets a plate only if the stores then still hold one for every resident. Guests who were not promised a meal eat what they brought.

If the beds are not made, guests wait outside until 21:00 on Friday and then go home. They pay nothing. From midday on Friday an alert says that beds are missing.

## Money and reviews

Each guest pays R$ 70 a night in a home or R$ 40 in a tent, and for each meal actually served: R$ 15 for breakfast, R$ 30 for lunch or supper. In 12-week runs of a lone two-bed home on three maps, this came to R$ 120–240 a week before the cost of the food.

A review starts at five stars. It loses one for each of these: a wait of more than an hour for the beds, promised meals that never came (two if more than two each), no drinking water, no toilet, nowhere to wash, fewer than two places worth seeing, and residents whose mood is below 40. Going home unpaid is one star. The last ten reviews count.

## Asking to join

About a third of parties include someone from the wider cast. If they give four or five stars and the village mood is at least 50, they write in six cases out of ten. Their letter joins the others under **Invitations** for four weeks. They then look around, are agreed on at a meeting where the village has an agreement, and move in 30 days later like any other applicant.

## Assumptions and limits

- Prices, odds and star rules are authored estimates. For comparison, the community [Kilombo Tenondé in Bahia](https://new.kilombotenonde.net/booking-es.html) lists camping at R$ 60 a day and a two-person room at R$ 110 a day, both with food (undated page, read 2026-12-28).
- Guests come only at weekends, stay two nights and never cancel.
- Bed linen uses no water or soap, and guests do not fill the seats that residents use.
- Sandbox guests come and go but pay nothing.

Check with `node scripts/verify-v02-guest-stays.mjs` and `node scripts/verify-v02-guest-stays-browser.mjs`.
