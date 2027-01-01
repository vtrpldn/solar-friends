import assert from 'node:assert/strict';
import {BASKET, BEST_SCORE, DIET, DIET_GROUPS, HELPING, ILL_AFTER_LACK, NARROW, POOR, REBUILD, ROAD_FOOD, TIRED_AFTER, TOWN_PLATE,
  appetite, dietLine, dietOf, dietStep, eatingBetter, fullnessOf, noteMeal, plateOf, validDiet, villageDiet} from '../web/v02/weekend/diet.js';
import {CROPS} from '../web/v02/weekend/crops.js';
import {PROCESSES, PROJECTS, restore, save} from '../web/v02/weekend/simulation.js';
import {eatMeal, foodChange, freshLots, platesAt, shelfMeal} from '../web/v02/weekend/food-storage.js';
import {batchGroups} from '../web/v02/weekend/meal-evidence.js';
import {kitchenPlan} from '../web/v02/weekend/food-policy.js';
import {TOPICS, mood, strainOf, wellbeingStep, workPace} from '../web/v02/weekend/wellbeing.js';
import {holdRoda} from '../web/v02/weekend/roda.js';
import {choicesFor} from '../web/v02/weekend/roda-choices.js';
import {villageShortages} from '../web/v02/weekend/build-order.js';
import {setFoodPlan} from '../web/v02/weekend/community-actions.js';
import {ensureShares, purseOf} from '../web/v02/weekend/resident-money.js';
import {DAY, HOUR, advanceUntil, village} from './fixtures.mjs';

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} should be ${b}`);
const quiet = {say() {}, note() {}};
/** Live `days` on these plates without the rest of the simulation; bodies otherwise well. */
function live(s, days, plates) {
  for (let i = 0; i < days * 24; i++) {
    s.time += HOUR;
    for (const r of s.people) {
      Object.assign(r.needs, {hunger: 80, hydration: 80, hygiene: 80, bladder: 80, bowels: 80, social: 80, fun: 80}); r.energy = 80;
      if (i % 8 === 0) for (const plate of plates) noteMeal(s, r, plate);
    }
    wellbeingStep(s, PROJECTS, quiet);
  }
}
const fresh = () => {const {s} = village({materials: {meals: 200}}); return s;};

// The figures add up, and every crop has a place on the plate.
for (const mix of [BASKET, TOWN_PLATE, ROAD_FOOD]) near(Object.values(mix).reduce((a, b) => a + b), 1);
for (const [id, c] of Object.entries(CROPS)) assert.ok(DIET[c.group], id);
assert.equal(BEST_SCORE, 105);

// Scores follow the Food Consumption Score: a group counts once a day however much was eaten.
{
  const s = fresh(), r = s.people[0];
  live(s, 2, [{staples: 1}]);
  assert.equal(dietOf(r).known, false, 'two days say nothing yet');
  live(s, 7, [{staples: 1}, {pulses: 1}]);
  near(dietOf(r).score, 35); assert.ok(dietOf(r).narrow && !dietOf(r).poor);
  live(s, 7, [{staples: 1}, {pulses: 1}, {vegetables: 1}]);
  near(dietOf(r).score, 42); assert.equal(dietOf(r).wrong, false);
  assert.deepEqual(dietOf(r).missing, ['fruit', 'protein', 'dairy']);
  live(s, 8, [{staples: 1 - HELPING / 4, vegetables: HELPING / 4}]);
  assert.equal(dietOf(r).days.vegetables, 0, 'a sprinkle is not a helping');
  live(s, 8, [BASKET]);
  near(dietOf(r).score, BEST_SCORE);
  assert.equal(villageDiet(s).wrong, 0);
}
// Good staples and protein are still not enough without anything fresh.
{
  const s = fresh();
  live(s, 7, [{staples: 1}, {eggs: 1}, {dairy: 1}]);
  const d = dietOf(s.people[0]);
  assert.ok(d.score > NARROW && d.wrong && !d.fresh);
}
// One crop: the mood sours within a week, people tire after a month, fall ill after two, and mend.
{
  const s = fresh(), r = s.people[0], well = fresh();
  live(s, 14, [{staples: 1}]); live(well, 14, [BASKET]);
  assert.ok(dietOf(r).score <= POOR && strainOf(r, 'diet') >= 6);
  assert.ok(mood(s, r) < mood(well, well.people[0]));
  assert.match(dietLine(r), /little or no beans, vegetables/);
  assert.equal(workPace(s, r), 1);
  live(s, TIRED_AFTER, [{staples: 1}]);
  assert.equal(workPace(s, r), .95);
  live(s, ILL_AFTER_LACK - TIRED_AFTER, [{staples: 1}]);
  const ill = s.people.filter(p => p.wellbeing.ill?.cause === 'diet');
  assert.ok(ill.length && ill.length <= Math.floor(s.people.length / 2), 'some fall ill, never everyone at once');
  assert.ok(restore(save(s)), 'an ill village reloads');
  const care = ill[0].wellbeing.ill.care;
  live(s, 3, [{staples: 1}]);
  assert.ok(ill[0].wellbeing.ill.care <= care, 'more of the same does not cure it');
  live(s, 15, [BASKET]);
  assert.ok(!ill[0].wellbeing.ill && eatingBetter(ill[0]), 'about two weeks of proper meals does');
  assert.ok(ill[0].diet.lack <= Math.max(0, TIRED_AFTER - REBUILD * 3));
  assert.equal(strainOf(r, 'diet'), 0);
}
// Hunger is its own problem: nobody complains of variety with an empty plate.
{
  const s = fresh();
  live(s, 10, []);
  assert.equal(dietOf(s.people[0]).known, false); assert.equal(strainOf(s.people[0], 'diet'), 0);
}
// Vegetables alone fill less; a balanced plate fills as before.
assert.equal(fullnessOf(BASKET), 90); assert.equal(fullnessOf({staples: .5, vegetables: .5}), 90);
near(fullnessOf({vegetables: 1}), 72); near(fullnessOf({fruit: 1}), 80); assert.equal(fullnessOf(true), 90);

// Cooked batches carry what went in, groceries included; a crop is always itself.
{
  const op = {recipe: 'meals', foodInput: {food: [{n: 4}]}};
  for (const [k, v] of Object.entries(batchGroups(op, 'meals'))) near(v, BASKET[k]);
  assert.equal(batchGroups({recipe: 'quintal_harvest'}, 'cowpea'), undefined);
  assert.deepEqual(batchGroups({recipe: 'quintal_harvest'}, 'food'), {fruit: 1});
}
// At the shelf: something different when there is time, the oldest food when there is not.
{
  const s = village({zero: true}).s, r = s.people[0], lot = (n, days, groups) => ({n, expires: s.time + days * DAY, groups});
  foodChange(s, 'meals', 8, [lot(4, 2, {staples: 1}), lot(4, 2.2, {vegetables: 1})]);
  live(s, 1, [{staples: 1}]);
  s.foodStorage.lots.meals.forEach(l => {l.expires += DAY;});
  assert.deepEqual(shelfMeal(s, 0, r).lot.groups, {vegetables: 1});
  assert.ok(appetite(r, {vegetables: 1}) > appetite(r, {staples: 1}));
  assert.ok(eatMeal(s, null, true, r));
  assert.equal(s.foodStorage.lots.meals.find(l => l.groups.vegetables).n, 3);
  assert.equal(r.diet.today.groups.vegetables, 1);
  s.foodStorage.lots.meals.find(l => l.groups.staples).expires = s.time + 2 * HOUR;
  assert.deepEqual(platesAt(s, 0, r)[0].lot.groups, {staples: 1}, 'food about to spoil goes first');
}
// Cooks change the pot, unless a crop has only hours left.
{
  const {s, sites: [kitchen]} = village({buildings: ['camp-kitchen'], zero: true, materials: {logs: 10}});
  foodChange(s, 'cassava', 12, freshLots(s, 'cassava', 12)); foodChange(s, 'pumpkin', 12, freshLots(s, 'pumpkin', 12));
  foodChange(s, 'eggs', 100);
  const api = {blocker: () => '', capacity: () => 1e4, stored: () => 0}, plan = () => kitchenPlan(s, kitchen, PROCESSES, api, 'camp-kitchen').recipe;
  live(s, .5, []);
  foodChange(s, 'meals', 4, [{n: 4, expires: s.time + DAY, groups: {staples: 1}}]);
  assert.equal(plan(), 'camp_cook_pumpkin', 'cassava is already on the table');
  s.foodStorage.lots.cassava[0].expires = s.time + .8 * DAY;
  assert.equal(plan(), 'camp_cook_cassava', 'but it is cooked before it spoils');
}
// The roda, the building order and the Food setting.
{
  const {s} = village({materials: {meals: 200}, buildings: ['camp-kitchen']}), c = s.community ??= {version: 2, roda: true, nextId: 1, events: [], history: []};
  live(s, 14, [{staples: 1}]);
  assert.ok(TOPICS.includes('diet'));
  holdRoda(s, c, s.people, quiet);
  const item = c.agenda.find(i => i.topic === 'diet');
  assert.ok(item, 'someone raises it');
  assert.deepEqual(choicesFor(s, item, PROJECTS).map(v => v.id), ['topup', 'promise_diet', 'leave']);
  assert.equal(villageShortages(s, PROJECTS, {free: 100, capacity: 100}).diet.level, 1);
  delete s.commons;
  assert.equal(setFoodPlan(s, 'mixedShopping', true), ''); assert.equal(s.mixedShopping, true);
}
// With full shelves of one crop, mixed groceries are bought only when asked for.
for (const wanted of [false, true]) {
  const {s} = village({money: 5000, materials: {food: 0, meals: 0}});
  delete s.foodStorage; live(s, 7, [{staples: 1}]);
  foodChange(s, 'meals', 60, [{n: 60, expires: s.time + 60 * DAY, preserved: true, groups: {staples: 1}}]);
  Object.assign(s, {mixedShopping: wanted, nextFoodCheck: 0});
  const trip = () => [s.trip, s.secondTrip, s.delivery].find(t => t?.material === 'food');
  if (wanted) {advanceUntil(s, trip, {seconds: DAY, message: 'a mixed order'}); assert.equal(trip().quantity, 6);}
  else assert.throws(() => advanceUntil(s, trip, {seconds: DAY / 2}));
}
// Friends lend their own money when food is short, never for a more varied table.
for (const empty of [true, false]) {
  const {s} = village({money: 5, materials: {food: 0, meals: 0}});
  delete s.foodStorage; live(s, 7, [{staples: 1}]);
  ensureShares(s);
  for (const r of s.people) purseOf(r).own = 50_000;
  if (!empty) foodChange(s, 'meals', 60, [{n: 60, expires: s.time + 60 * DAY, preserved: true, groups: {staples: 1}}]);
  Object.assign(s, {mixedShopping: true, nextFoodCheck: 0});
  const lent = () => s.shares.loans.length > 0;
  if (empty) advanceUntil(s, lent, {seconds: DAY / 4, message: 'a loan for food'});
  else assert.throws(() => advanceUntil(s, lent, {seconds: DAY / 2}));
}
// Saves keep the record and refuse a broken one.
{
  const s = fresh();
  live(s, 5, [BASKET]);
  const copy = restore(save(s));
  assert.deepEqual(copy.people.map(r => r.diet), s.people.map(r => r.diet));
  s.people[0].diet.week[0].sweets = 1; assert.equal(validDiet(s), false); assert.equal(restore(save(s)), null);
}
// Sandbox has none of it.
{
  const {s} = village({sandbox: true});
  noteMeal(s, s.people[0], BASKET); assert.equal(s.people[0].diet, undefined);
}
console.log(`PASS diet: ${DIET_GROUPS.length} food groups, mood, tiredness, illness and recovery, choosing plates and pots, groceries and saves`);
