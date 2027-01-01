# How long things take people

One game second is 27 seconds of village time, so an hour is 133.3 s and a day 3,200 s. These are the times that govern residents, where they live in the code and what they are based on. Friendships set their own pace.

## Measured day

Five residents, two of them on half shifts in town, over five days in Paraty: 7.1–7.2 hours of village work for those at home, or about 8.5 hours of village work and town shift with the commute, 8.2–8.4 hours of sleep, no naps, 3 meals, 4–5 trips to pee, one bowel movement, 4–5 drinks of half a litre and 1–2 washes.

## Sourced

| What | In the game | Based on |
| --- | --- | --- |
| Breakfast and supper | 20 min each | With lunch, 67–80 min a day at the table. Countries average from [1 h 2 min in the United States to 2 h 13 min in France](https://www.statista.com/chart/amp/13226/where-people-spend-the-most-time-eating-drinking) |
| Lunch | 27–40 min, longer at a good table | As above. The [CLT, article 71](https://blog.grancursosonline.com.br/art-71-clt/) gives at least an hour's break, walk and rest included |
| Working day | New work stops after 8 hours, or 10 while the camp is raised. Fetching, walking and a town shift count | The ordinary Brazilian day of 8 hours, and the 2 hours of overtime the CLT allows |
| Peeing | 4–5 times a day | [About seven a day on average, from four to ten](https://health.clevelandclinic.org/how-often-should-you-pee) |
| Bowel movements | About one a day | [Three a day to three a week](https://pubmed.ncbi.nlm.nih.gov/20205503/) |
| A wash | 6 min | [3 min for the body, 5 with hair](https://www.folhape.com.br/noticias/quanto-tempo-deve-durar-o-banho-veja-o-que-e-suficiente/513617/). [68% of Brazilians average two a day](https://www.kantar.com/brazil/Inspiration/Consumo/2022-habitos-de-banho-dos-brasileiros) |
| Skill levels | 20, 160, 1,000, 4,000 and 8,000 hours of practice | [SENAI courses for bricklayers and carpenters take 160 hours](https://escola.mpms.mp.br/extras/arquivos/portifolio-de-cursos---escola-senai-da-construcao.pdf). A [carpenter's apprenticeship is 8,000 hours on the job](https://www.mass.gov/info-details/carpenter-apprenticeship). The steps at 20, 1,000 and 4,000 are estimates |
| Illness after too little rest | 200 care hours, about a week | [A cold lasts 7–10 days](https://www.upmc.com/healthbeat/respiratory-illness/how-long-does-a-cold-last). [Sleeping under six hours for a week makes one about four times likelier](https://www.ucsf.edu/news/2015/08/131411/short-sleepers-are-four-times-more-likely-catch-cold) |
| Illness after poor hygiene | 64 care hours, 2–3 days | [Food poisoning usually passes in 12–48 hours](https://health.clevelandclinic.org/food-poisoning-how-long-it-lasts-what-to-do-when-youve-eaten-something-bad), with a day to get strength back |
| Notice to leave | 30 days | [Lei do Inquilinato, article 6](https://juridico.ai/leis/lei-do-inquilinato/art-6/) |
| Newcomers move in | 30 days after saying yes | The same notice, on the home they leave |

An hour asleep or resting counts as an hour and a half of care, and an hour without food, water or energy sets recovery back.

## Estimates

- **Tiredness.** A waking day with eight hours of building leaves someone at about a third of their energy, and a night of 7.5–9 hours restores it. Someone exhausted naps for one or two hours.
- **Work experience.** The general bonus of up to 15% takes 2,000 hours, a year of full-time work.
- **Falling ill.** A day of real hunger, 14 hours of real thirst, three days without a wash or toilet, or two days of exhaustion. Hunger illness takes about two days to clear and thirst about a day and a half. After an illness, 45 days pass before another.
- **Leaving.** Without food or water, two unanswered rodas and a week's notice. For anything else, four rodas and 30 days. One departure every 30 days at most, and no letter back for about twelve weeks.
- **Comforts.** Tents start to grate after 60 days and a place without leisure after 30. A promised home is given 90 days and a leisure place 30.
- **A day to oneself.** An hour of work adds one to a resident's weariness and an hour of leisure takes away 2.5. Full days with quiet evenings add about three a day. Around 30 (`time-off.js`, a little more or less by temperament) they take a day for themselves, usually every week or two, and it ends once they feel restored. At most a third of the village rests at once, and nobody does while drinking water or food has run out.
- **A chat** lasts 8 minutes, a break for fun 20.

## Known gaps

- There is no weekend. People take a day off when they need one, not on a fixed day.
- Residents fall ill only from unmet needs. The ordinary one or two colds a year are not modelled.
- Toilet trips are at the low end of normal, because sleepers do not get up for a drink or a pee unless it is urgent.
- Adults sleep 7.5–9 hours. A baby in the bed makes it less restful, but nobody has insomnia or a late night after a festa. Children's hours, school and care are in [families](families.md).
- Newcomers appear by the village stores with nothing to carry. The move itself is not shown.

Old saves keep the skill levels and work bonus each resident had earned, converted once to the new hours (`practiceVersion`).
