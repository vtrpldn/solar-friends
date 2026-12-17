import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {MATERIALS, PROCESSES, supplyRun} from '../web/v02/weekend/simulation.js';
import {FOOD_SERVINGS} from '../web/v02/weekend/food-storage.js';
import {buyerQuote} from '../web/v02/weekend/local-market.js';
import {physicalQuantity} from '../web/v02/weekend/material-measures.js';
import {transportCost} from '../web/v02/weekend/physical-trade.js';

// Retail per physical unit from docs/economy-food.md. A dozen is one pack,
// while each egg counts separately in the pantry and in the buyer's quote.
const produce = {greens:9, beans:16, corn:6, cassava:4.5, sweet_potato:5.5, pumpkin:5, cowpea:10};
const packs = {
  food:[12,'kg',10], meals:[12,'units',16], eggs:[12,'units',1], milk:[6,'L',12],
  honey:[4,'kg',58], coffee:[10,'kg',55], fodder:[12,'kg',3.5],
  ...Object.fromEntries(Object.entries(produce).map(([id,price]) => [id,[10,'kg',price]])),
};
for (const [id,[amount,unit,price]] of Object.entries(packs)) {
  const item = MATERIALS[id];
  assert.deepEqual(physicalQuantity(id,item.quantity), {amount,unit}, id);
  assert.equal(item.price, amount * price, id);
  const {s} = village({zero:true, money:1000, fast:false});
  const expected = Math.round((s.money - amount * price - transportCost(s)) * 100);
  assert(supplyRun(s,id), id + ' available in town');
  assert.equal(s.suppliers[id].units, item.quantity, id + ' one supplier pack');
  assert.equal(Math.round(s.money * 100), expected, id + ' plus one round trip');
  assert(buyerQuote(id,item).cents < amount * price * 100, id + ' cannot turn a profit on immediate resale');
}

const cost = (id,n) => MATERIALS[id].price * n / MATERIALS[id].quantity;
const serving = id => cost(id,FOOD_SERVINGS[id]);
const month = 30 * 3 * serving('food');
assert(month >= 879.15 && month <= 977.81, 'staples cost within the October–November Campinas basket range');
assert.equal(serving('eggs'), 4);
assert.equal(serving('milk'), 24);
assert(serving('meals') > serving('food'));
for (const id of Object.keys(produce)) {
  const {input,output} = PROCESSES['cook_' + id];
  assert.equal(cost(id,input[id]) / output.meals, produce[id], id + ' cost per cooked serving before water and work');
}
assert(cost('cassava',PROCESSES.cook_cassava.input.cassava) < cost('food',PROCESSES.meals.input.food));
assert(cost('corn',PROCESSES.corn_feed.input.corn) > cost('fodder',PROCESSES.corn_feed.output.fodder));
// A coffee harvest crosses the café's first price tier. Selling the last
// four kilograms tomorrow brings in R$22 more before transport.
const coffee = (sold,quantity) => buyerQuote('coffee',MATERIALS.coffee,sold,quantity).cents;
const remainder = PROCESSES.coffee.output.coffee - 20;
assert.equal(coffee(0,10) + coffee(10,10) + coffee(20,remainder), 63800);
assert.equal(coffee(0,remainder) - coffee(20,remainder), 2200);
const cafe = buyerQuote('meals',MATERIALS.meals,0,PROCESSES.meals.output.meals).cents / 100;
assert(cafe < cost('food',PROCESSES.meals.input.food), 'bought ingredients cannot be cooked for a guaranteed café profit');
assert.equal(cost('food',PROCESSES.line_fish.output.food),20);
assert.equal(cost('food',PROCESSES.tide_net.output.food),50);
console.log('PASS Campinas food packs, pickup charges, resale discounts, monthly basket and recipe costs');
