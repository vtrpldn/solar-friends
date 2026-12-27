import assert from 'node:assert/strict';
import {village,DAY,advance} from './fixtures.mjs';
import {farmSurplus} from '../web/v02/weekend/farm-surplus.js';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';
import {PROJECTS,PROCESSES,save,restoreWithReason} from '../web/v02/weekend/simulation.js';

const forecast=s=>farmSurplus(s,PROJECTS,PROCESSES);
const batch=(n,days)=>[n,[{n,expires:days*DAY}]];

{
  // Three kilos of beans cannot make the four-kilo recipe. Wait for the
  // rest of the row, but don't let the last few kilos sit until they spoil.
  const {s}=village({zero:true,buildings:['kitchen'],food:{beans:batch(15,2)}});
  assert.deepEqual(forecast(s),{});
  s.time=DAY;
  assert.deepEqual(forecast(s),{beans:3});
  foodChange(s,'beans',1);
  assert.deepEqual(forecast(s),{});
  foodPolicy(s).freshDays=0;
  assert.deepEqual(forecast(s),{beans:16});
  foodPolicy(s).automatic=false;
  assert.deepEqual(forecast(s),{});
}

{
  const {s}=village({buildings:['kitchen'],food:{beans:batch(36,.5)}});
  // The opening pantry holds 20 meals. A target of 15 cannot fit another
  // four-portion batch before the 36 kg expire, even with steady eating.
  assert.deepEqual(forecast(s),{beans:36});
  assert.equal(s.materials.meals,20);
  assert.equal(s.materials.food,12);
  const stocked=village({zero:true,food:{food:105}}).s;
  stocked.foodReserveDays=7;
  assert.deepEqual(forecast(stocked),{food:60});
}

{
  const {s,sites:[stove]}=village({zero:true,buildings:['camp-kitchen'],food:{greens:batch(8,.9)}});
  assert.deepEqual(forecast(s),{greens:8});
  s.materials.logs=1;
  assert.deepEqual(forecast(s),{greens:4});
  s.infrastructure.nodes[stove.id].enabled=false;
  assert.deepEqual(forecast(s),{greens:8});
}

{
  const {s}=village({zero:true,buildings:['kitchen','seed-house'],food:{cassava:batch(22,2),beans:20}});
  foodPolicy(s).freshDays=0;
  // Two batches of farinha, and seed for two runs plus the seed house's
  // cooking reserve. Repeated checks leave both stocks untouched.
  assert.deepEqual(forecast(s),{cassava:6,beans:12});
  assert.deepEqual(forecast(s),{cassava:6,beans:12});
  s.materials.beans_seed=8;
  foodPolicy(s).provisionDays=0;
  assert.deepEqual(forecast(s),{cassava:22,beans:20});
}

{
  const {s}=village({food:{corn:3}});
  s.operations=[{farm:{crop:'corn',action:'harvest'}}];
  assert.deepEqual(forecast(s),{});
  s.operations[0].done=true;
  assert.deepEqual(forecast(s),{corn:3});
  assert.deepEqual(forecast(village({sandbox:true}).s),{});
}
{
  const {s}=village({food:{eggs:batch(6,.4),milk:batch(3,.4)}});
  assert.deepEqual(forecast(s),{eggs:2,milk:1},'leave a full serving of each at home');
  const lean=village({zero:true,food:{eggs:batch(6,.4),milk:batch(3,.4)}}).s;
  assert.deepEqual(forecast(lean),{},'keep livestock output when food is short');
}

// Eating the oldest servings first frees kitchen capacity for all three
// batches over two days. With only one day to expiry, the smaller fresh
// target takes a single batch after lunch and the rest goes to market.
for(const [shelfDays,freshDays,batches] of [[1,1,1],[1,2,3],[2,1,3],[2,2,3]]){
  const {s}=village({seed:0,camp:'clearing',buildings:['kitchen'],emergencyFood:false,food:{beans:batch(15,shelfDays)}});
  foodPolicy(s).freshDays=freshDays;
  advance(s,{seconds:2*DAY+200,dt:1});
  const sold=s.trade.orders.filter(o=>o.material==='beans'&&o.surplus&&o.status==='sold');
  assert.equal(sold.reduce((n,o)=>n+o.quantity,0),15-4*batches);
  assert.equal(s.productionAccounting.batches.cook_beans,batches);
  assert.equal(s.foodStorage.spoiled.beans||0,0);
  assert.equal(s.materials.beans,0);
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
}
console.log('PASS surplus respects edible reserves, whole batches, kitchen fuel and targets, seed saving, harvests and automation');
