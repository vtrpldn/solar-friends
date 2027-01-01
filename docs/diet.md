# What people eat

A portion used to be a portion. `diet.js` now remembers what was on the plate, so a village that lives on one crop pays for it and one that grows several kinds of food does not. Nothing is given for eating well: a full mix only avoids the costs below.

## Food groups

| Group | Weight | In the village |
| --- | --- | --- |
| Staples | 2 | Sweet corn, cassava, sweet potato |
| Beans | 3 | Bush beans, cowpeas |
| Vegetables | 1 | Greens, radishes, pumpkin |
| Fruit | 1 | Orchard, bananas, quintal, wild fruit |
| Eggs, fish and meat | 4 | Hens, fishing, shellfish |
| Milk | 4 | Goats |

The weights, the seven-day recall and the limits come from the World Food Programme's [Food Consumption Score](https://monitoringhandbook.manuals.wfp.org/wfp-indicator-compendium/docs/1-food-consumption-score): 21 or less is poor, 35 or less is borderline (called narrow in the game). Oil and sugar are left out of the score, which is why the lower pair of limits is used. A day counts for a group from 0.08 of a portion, a helping of about 80 g.

**Groceries** hold the mix behind their price, the [DIEESE basic basket](https://pagliacci.dieese.org.br/metodologia/metodologiaCestaBasica2016.pdf) for the south-east by weight: 32% staples and potatoes, 18% tomatoes, 15% bananas, 14% milk, 12% meat, 9% beans (coffee, sugar and fats left out; 90 bananas taken as 7.5 kg). A village living on groceries therefore eats well and pays for it. Prepared meals from town and the lunch of people working there are a plate of rice, beans, meat and salad. The dry food friends arrive with has no vegetables.

## What a narrow diet does

The diet is wrong when the score is 35 or less, or fruit or vegetables were eaten on two days a week or fewer. Nothing is judged before three full days.

- **Mood.** A slow strain like living in a tent: about five days until someone raises it at the roda, up to 12 points of mood. People interested in food or growing mind sooner. Nobody leaves over it alone. In [military ration studies](https://www.nationalacademies.org/read/5002/chapter/12) of 3 days to 5 weeks, liking and eating of repeated foods fell over time.
- **Tiredness, then illness.** Days with a poor score, or without enough fruit and vegetables, add up. From 30 they cost 5% of working pace; at 60 the person falls ill. A good day takes off four. Vitamin C deficiency is the best documented case: [weeks to months until weakness, one to two weeks to recover](https://www.msdmanuals.com/professional/nutritional-disorders/vitamin-deficiency-dependency-and-toxicity/vitamin-c-deficiency). Recovery takes 300 hours of care, less with rest, counted only while meals include fruit or vegetables and two other groups.
- **Hunger.** Up to half a plate of vegetables and fruit is a full meal. Beyond that it holds less energy: a plate of only vegetables fills to 72 instead of 90, so hunger returns about two and a half hours sooner. The 72 and 80 (fruit) are authored.

## What people do about it

- **At the shelf** residents weigh the walk against the plate: food in its last 16 hours counts more as time runs out, and so does a group they have not had today or lately. Before, everyone went to whichever shelf spoiled first, which often sent the whole village to one house.
- **Cooks** first use what spoils within a day, then the crop that brings something the table lacks.
- **Own plots** are sown with what their owner has been missing, if there is seed.
- **At the roda** they ask for something different. The answers are mixed groceries (half an order when meals get narrow, even with full shelves, once savings can pay for it; friends lend their own money only when food is short) or a promise to grow what is missing within 90 days.
- **Building order:** when half the residents are tired of the food, hens, goats, fishing and fruit count as missing basics.

## Left simple

Every helping counts the same whatever the crop: cassava and sweet potato hold some vitamin C, and orange crops vitamin A. Two crops of one group do not count as more variety. Visitors' and guests' diets are not followed. Sandbox has no diet.

Check with `node scripts/verify-v02-diet.mjs`.
