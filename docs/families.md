# Families and ageing

People in the village have an age, a birthday and sometimes a family. Time passes for them as it does for crops and weather: a village day is a day, and a year has 365 of them. Nobody ages faster so that a game shows more of it. In an ordinary game you see birthdays, a pregnancy and a small child growing; in a very long one, children who start to work and friends who retire.

Code: `weekend/family.js` (what an age means), `weekend/care.js` (what the village does about it), `weekend/family-ui.js` (the words on each person's page), `residents/kin.js` (ages, relatives, names). Check: `node scripts/verify-v02-families.mjs [part]`.

## What an age means

| Age | Eats, of an adult's plate | Sleeps | Days |
| --- | --- | --- | --- |
| under 6 months | milk only | 11 h and naps in arms | Carried by whoever looks after them |
| to 15 months | a quarter | 11 h | Carried |
| to 3 years | half | 11 h | Plays beside an adult who does nothing else |
| 3 to 5 | half | 10.5–11 h | Plays; the adult can do indoor work meanwhile. School from 4 |
| 6 to 9 | three quarters | 9.5 h | School in the morning, free play after |
| 10 to 15 | a whole one | 9.5 h | The same. No work |
| 16 to 17 | a whole one | as an adult | School in the morning, can help in the village after it. No paid work in town |
| 18 to 64 | a whole one | as an adult | All work |
| 65 to 74 | a whole one | as an adult | Up to 6 hours of village work, a little slower. No town shifts. State pension |
| 75 to 79 | a whole one | as an adult | Up to 4 hours of light work: cooking, crafts, sorting |
| 80 and over | a whole one | as an adult | No work. Needs a hand twice a day |

Small children sleep in a parent's bed and need one of their own from 6, when a home has it free.

Where the numbers come from:

- **Plates** follow daily energy needs in the FAO's [human energy requirements](https://www.fao.org/4/y5686e/y5686e06.htm): about 900 kcal at 1–2 years, 1,300 at 4–5, 1,500 at 6–7, 1,900 at 9–10 and 2,400 at 12–13, beside roughly 2,500 for a working adult. They are rounded to quarters.
- **School** is compulsory from 4 to 17 in Brazil, with at least 800 hours over 200 days and four hours a day, and the state provides the transport ([Lei 9.394](https://planalto.gov.br/ccivil_03/Leis/L9394.htm)). The bus times (06:50 out, 12:10 back) and the holidays (mid December to the end of January, two weeks in July) are estimates for a rural school.
- **Pension.** R$ 1,621 a month, one minimum wage, [paid from 65](https://www.gazetasp.com.br/economia/nunca-pagou-o-inss/) also to those who never contributed. It goes to the person's own purse on the first of the month, as wages do. The means test is left out.
- **Working hours and pace after 65, walking pace, and the age of 80 for needing help** are estimates. People differ much more than this.

## Looking after someone

- **Small children (under 6)** always have an adult. Every quarter of an hour the village looks at who is free, awake, well and at home. Parents and grandparents come first, then whoever has done least of it lately. A turn lasts about four hours and counts as part of that person's working day, so a village with a baby builds and farms less.
- A parent can tick **Ask the family first**. Others then step in only when nobody in the family can.
- The last adult who could stay with a child does not go to town to work or shop.
- For scale, American adults in homes with a child under 6 give [2.3 hours a day to looking after them as a main activity](https://www.bls.gov/opub/ted/2026/time-spent-providing-primary-care-to-household-children-in-2025.htm), and are around them for many more.
- **From 80** someone helps with getting up and washing, 45 minutes in the morning and 45 in the evening (an estimate). When nobody comes, the person is less clean and less content, and their page says so.
- A baby in the bed makes that night's sleep about 15% less restful (an estimate).

## Who comes with whom

Some people who write to the village have a child, a grandchild or an old parent. Their letter says so, and they ask for that many free beds in one home and food for all of them. They arrive together. Someone from your starting group settles first: their relative follows two weeks after they have a home with room.

When a person leaves for good, their partner, their children and their old parents go along.

## Couples and children

1. Two single adults who have been each other's closest friend for 30 days, and have spent about 200 hours together, become a couple. Parents, children and people more than 12 years apart do not.
2. After 90 days in the same home a couple may have a child, if both are reasonably content and the stores hold three days of food. Their pages say what they still wait for.
3. Each month the chance is 20% up to 34, 12% up to 39 and 5% up to 44. Studies of couples who try put it [near this](https://pubmed.ncbi.nlm.nih.gov/14704244/) and falling with age; the steps are rounded.
4. Pregnancy takes 266 days. The village hears after twelve weeks. The last three months are for light work and the last four weeks for none.
5. The birth is at the maternity ward in town. The mother is away for two days, and then on leave for [120 days](https://www.serasa.com.br/blog/licenca-maternidade/).

Nothing asks you to decide any of this. It follows from who shares a home and how life in the village is going.

## Left out

- Nobody dies of old age, and there is no miscarriage or difficult birth.
- Same-sex couples form like any other, but do not adopt.
- Parental leave is for the mother only. Fathers share the minding.
- Children do not fall ill, and do not do chores.
- School has no costs, homework or exams.
