# Health and care

People who eat, drink and sleep well used to be safe from everything. `health.js` adds what happens to them too: accidents at work, and colds. Illness from unmet needs stays in `wellbeing.js` ([village life](village-life.md)). Nobody dies, nothing stops the game to ask a question, and Sandbox has none of this.

## Accidents

Each resident has a stretch of hands-on work ahead of them before something goes wrong. Its length is settled by the land's seed, about 3,000 hours on average, so a reload changes nothing. Risky hours use it up faster:

| Working while | Uses it up | Based on |
| --- | --- | --- |
| New to the work (under 20 hours of it) | 3 times as fast | [Three times the injury risk in the first month of a job](https://www.iwh.on.ca/node/3171) |
| Learning it (20 to 160 hours) | 1.5 | Estimate, between the two |
| Worn out (energy under 35) | 1.9 | [Short sleep 1.9, fatigue 1.4](https://pmc.ncbi.nlm.nih.gov/articles/PMC6617405/) |
| Past eight hours of work | 1.25 at nine hours, 2 at twelve | [Risk at twelve hours is about twice that at eight](https://pubmed.ncbi.nlm.nih.gov/21290083/) |
| Out in the rain | 1.5 | Estimate |
| Already hurt | 1.5 | Estimate |

The average is set between two counts of farm injuries. In the United States, [7 in 100 operators a year](https://pubmed.ncbi.nlm.nih.gov/33131463/), mostly ones that cost working time. In Nepal, [69% of farmers in a year, most more than once](https://pmc.ncbi.nlm.nih.gov/articles/PMC5080695/), 80% of them cuts, with 64% taking time off. Beginners in the game are hurt once or twice a year and practised people about every other year.

## Getting better

Hours count towards healing only while the person is fed, has water and is not exhausted. An hour in bed counts as an hour and a half, except for a back: [staying active is at least as good as bed rest](https://pubmed.ncbi.nlm.nih.gov/20556780/).

| What | Care hours | In bed | Pace at first | Based on |
| --- | --- | --- | --- | --- |
| Cut | 130, about 5 days | none | 90% | Estimate |
| Deep cut (one cut in five) | 330, about 12 days | 2 days | 60% | Estimate. In the Nepal study people took 11 days off on average |
| Sprained ankle | 400, about 2 weeks | 3 days | 55%, and slow on foot | [Back to sport after 23 to 40 days](https://www.ncbi.nlm.nih.gov/books/NBK563007/), ordinary work sooner |
| Strained back | 260, about 11 days | 1 day | 65%, slow with a load | Estimate |
| Cold | 150, 5 to 6 days | 1 day | 80%, 90% with tea | [Two to four a year for adults, five to seven days](https://pmc.ncbi.nlm.nih.gov/articles/PMC7152197/) |
| Infected cut | 130 more, once treated | until a day after treatment | 60% | Estimate |

Pace comes back bit by bit. The days in bed, the share of deep cuts and the paces are estimates. **Rest first** or **Light work** is one choice for the whole village, on the Residents page. When there is less than a portion each and under R$ 120 in savings, the price of a grocery order, people with a cold or an illness get up anyway, because a day's pay is how the village eats.

## Cuts

A cut has to be washed (a litre of water) and covered, and the dressing changed every second day. After a day and a half it shows whether it has gone bad: 4% of covered cuts, 8% of cuts only washed, 20% of cuts left alone, half as much again when the person is dirty. [Studies find 3 to 4%](https://www.aafp.org/pubs/afp/issues/2015/0115/p86.html) for cuts closed in a clinic; the other two figures are estimates.

A deep cut needs stitches. The same review finds closing a wound is safe for up to 18 hours, so after that it is left to heal slowly.

**Dressings** cost R$ 74 for six, the price of [a 12-piece kit](https://br.my-best.com/22498). The village adds them to a drive to town already being made when half its stock is gone, and drives for them only when someone is bleeding and the box is empty. Keep none, 6 or 12 on the Residents page.

## The health post

Stitches and infected cuts are treated in town. Care in Brazil's public health system is free, and so is [the SAMU ambulance, day and night](https://www.gov.br/saude/pt-br/composicao/saes/samu-192). By day they take the bus, and the village pays the R$ 12 fare. At night, or with no money for the fare, the ambulance comes. The visit takes two hours, an estimate built around [a wait of about half an hour](https://www.scielosp.org/article/rsp/2017.v51suppl2/20s/) for medicines alone. The ambulance takes half an hour to come, also an estimate.

## Colds

A cold comes from a day among people in town: 0.24% an hour from May to August and about 0.1% in other months. Two days later it shows, and for three days it can pass to others: 6% a night to someone in the same bedroom, 1.2% to everyone else. After one, 60 days go by before the next. These are estimates, kept low because [a household study](https://pmc.ncbi.nlm.nih.gov/articles/PMC6059387/) found children spread rhinovirus and could not show adults doing so. A village whose people rarely go to town has fewer colds than the two to four of an ordinary adult.

## Looking after each other

While someone is in bed, the closest friend who is free goes over about twice a day. They fetch a dressing, take a plate from a shelf and sit for twenty minutes. Everything used comes from the village's stores, and the carer's time is time not spent on something else. People at odds leave it to others when they can. Being looked in on halves the mood lost to being unwell. Someone who can still get about changes their own dressing and makes their own tea.

- **Care room.** Two beds and a medicine cabinet. People who are ill or hurt sleep there, away from shared bedrooms, so colds pass on less.
- **Herb bed.** Guaco, a climber whose syrup the public health system hands out for coughs, [in 45 towns of Rio Grande do Sul](https://lume.ufrgs.br/handle/10183/277019) for example. The same study found very few clinical trials, so in the game it makes the days easier and does not shorten the cold. Commercial plantings are first cut [12](https://livrariaepamig.com.br/wp-content/uploads/2023/02/ct-349.pdf) to [15 months](https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/1026827/1/COT15004.pdf) after planting. Picking a few leaves for tea starts after 180 good growing days, an estimate.

## Left simple

No broken bones, no long-term conditions, no medicines besides dressings and tea, no first aid course, no visits from the community health worker, and nobody goes along to the health post. Visitors and guests are never ill or hurt.

Check with `node scripts/verify-v02-health.mjs`.
