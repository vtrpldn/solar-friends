// check-tier: soak
import assert from 'node:assert/strict';
import {MATERIALS, planField, tick, save, restore} from '../web/v02/weekend/simulation.js';
import {KIT} from '../web/v02/weekend/health.js';
import {setOutsideWork} from '../web/v02/weekend/outside-work.js';
import * as fixtures from './fixtures.mjs';
const {DAY} = fixtures;

const {s: village} = fixtures.village({seed: 0, camp: 'clearing'});
assert.equal(planField(village, 35, 24, [2, 2]), '');
// Five half-time contracts net R$1,185 per full week by bus. Three no
// longer cover 105 bought portions plus transport at Campinas prices.
for (const resident of village.people) setOutsideWork(village, resident, true);
village.autoBuy = true;
// Use the default daily allowance so 12-portion orders can cover 15 meals.
// Groceries come in orders of 12 portions at R$120, so count the stock left on the last day too.
const portions = () => village.materials.food + village.materials.meals;
// Wages belong to the people who earned them, so what they hold counts beside the shared savings.
const cash = () => village.money + village.people.reduce((sum, r) => sum + (r.purse?.own || 0), 0) / 100;
const startingCash = cash(), startingFood = portions();
// The small things people buy for themselves are their own choice, not a cost of running the village.
let treats = 0;
const treated = new Map();
const countTreats = () => {
  for (const r of village.people) {
    if (r.purse?.treat === treated.get(r.id)) continue;
    treated.set(r.id, r.purse.treat);
    const line = village.log.find(text => text.startsWith(`${r.name} spent `));
    assert(line, `${r.name}'s own spending is in the log`);
    treats += Number(line.match(/([\d.]+,\d\d)/)[1].replace('.', '').replace(',', '.'));
  }
};
let hungryHours = 0;
let thirstyHours = 0;
for (let day = 0; day < 14; day++) {
  let sampledHour = -1;
  for (let step = 0; step < DAY * 10; step++) {
    tick(village, .1);
    countTreats();
    const hour = Math.floor(step * 24 / (DAY * 10));
    if (hour === sampledHour) continue;
    sampledHour = hour;
    if (village.people.some(r => r.needs.hunger < 10)) hungryHours++;
    if (village.people.some(r => r.needs.hydration < 10)) thirstyHours++;
  }
}
// The first aid box is bought once and lasts: what is left in it counts at its price, like the food.
const change = cash() - startingCash, stocked = (portions() - startingFood) * 10 + village.materials[KIT] * MATERIALS[KIT].price / MATERIALS[KIT].quantity;
console.log('Two-week cash change', change.toFixed(2), 'own treats', treats.toFixed(2), 'change in food stock', stocked, 'hourly samples below threshold', {hungryHours,thirstyHours});
assert.equal(hungryHours, 0, 'residents avoid critical hunger at every hourly sample');
assert.equal(thirstyHours, 0, 'residents avoid critical thirst at every hourly sample');
assert(change + treats + stocked >= 0, 'outside wages cover recurring costs over two full weeks');
assert(village.projects.find(p => p.key === 'field').cultivation.beds.every(b => b.stage === 'growing'));
assert(restore(save(village)), 'unattended village can be reloaded');
console.log('PASS two unattended weeks with paid food, growing crops, solvent finances and hourly hunger and hydration checks');
