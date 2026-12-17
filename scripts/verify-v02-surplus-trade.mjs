import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY} from './fixtures.mjs';
import {save,restoreWithReason,enableFastNavigation,tick,sellFoodSurplus,supplyRun,MATERIALS} from '../web/v02/weekend/simulation.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';
import {economyPolicies} from '../web/v02/weekend/economy-policies.js';
import {transportCost,pendingExports,cancelExport} from '../web/v02/weekend/physical-trade.js';
import {buyerQuote} from '../web/v02/weekend/local-market.js';

function reload(s){
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  return state;
}
const total=(s,id,status)=>s.trade.orders.filter(o=>o.material===id&&o.status===status)
  .reduce((sum,o)=>sum+o.quantity,0);

// Waiting another 40 seconds for a second load would lose both sales.
// The second driver has to leave before the evening cutoff.
for(const time of [0,1180]){
  let {s}=village({time,emergencyFood:false,food:{greens:[2,[{n:2,expires:time+100}]]}});
  const start=s.money,fare=transportCost(s);
  tick(s,.5);
  assert.equal(s.trip.phase,'boarding');
  assert.equal(s.money,start-fare,'no payment at the farm gate');
  assert.equal(total(s,'greens','loaded'),2);
  s=reload(s);
  advanceUntil(s,()=>s.trip?.tradeSettled,{seconds:100,dt:.5});
  assert.equal(total(s,'greens','sold'),2);
  assert.equal(s.finances.categories.sales,12.5);
  assert(s.finances.entries.some(e=>e.category==='sales' && /leafy greens/i.test(e.description)));
  s=reload(s);
  advance(s,{seconds:80,dt:.5});
  assert(!s.trip);
  assert(!s.foodStorage.spoiled.greens);
  assert.equal(s.money,start-fare+12.5);
}

// An expiring lot cannot spoil an otherwise marketable box of greens.
{
  const {s}=village({emergencyFood:false,food:{greens:[8,[{n:2,expires:20},{n:6,expires:340}]]}});
  sellFoodSurplus(s);
  assert.deepEqual(s.foodStorage.lots.greens.map(l=>[l.n,l.expires]),[[2,20]]);
  advance(s,{seconds:250,dt:.5});
  assert.equal(s.foodStorage.spoiled.greens,2);
  assert.equal(total(s,'greens','sold'),6);
  reload(s);
}

// A small load waits to travel for free, even when a harvest is finished.
{
  const {s}=village({emergencyFood:false,food:{corn:1}});
  advance(s,{seconds:120,dt:.5});
  assert(!s.trip && !s.finances.categories.transport);
  assert(pendingExports(s)[0].holdForPickup);
  assert(supplyRun(s,'wood'));
  assert.equal(total(s,'corn','loaded'),1);
  advanceUntil(s,()=>total(s,'corn','sold')===1,{seconds:300,dt:.5});
  assert.equal(s.finances.categories.transport,-transportCost(s));
  assert.equal(s.finances.categories.sales,2);
}

// Cash only covers fuel. Once in town, buy a useful pack if permitted,
// paying the supplier once and keeping the original return journey.
for(const cap of [0,60,120]){
  let {s}=village({zero:true,food:{beans:10},emergencyFood:true,money:7.70});
  s.foodPurchaseBudget=cap;
  advanceUntil(s,()=>s.trip?.phase==='away',{seconds:130,dt:.5});
  assert.equal(s.money,0);
  assert.equal(s.trip.saleOnly,true);
  assert(!s.foodPurchases);
  const driver=s.trip.person;
  s=reload(s);
  advanceUntil(s,()=>s.trip?.tradeSettled,{seconds:150,dt:.5});
  assert.equal(s.trip.person,driver);
  assert.equal(s.trip.saleOnly,cap===0);
  assert.equal(s.foodPurchases?.spent||0,cap);
  assert.equal(s.money,(buyerQuote('beans',MATERIALS.beans).cents-cap*100)/100);
  if(cap){
    assert.equal(s.trip.material,'food');
    assert.equal(s.trip.foodLots[0].n,cap/10);
  }
  s=reload(s);
  advanceUntil(s,()=>!s.trip,{seconds:300,dt:.5});
  assert.equal(s.finances.categories.transport,-transportCost(s));
  assert.equal(s.finances.categories.sales,123.1);
  assert.equal(s.suppliers?.food?.units||0,cap/10);
  assert(!s.secondTrip);
  reload(s);
}

{
  const {s}=village({food:{beans:15},emergencyFood:false});
  const rule=economyPolicies(s).sales.beans={enabled:true,keep:14,above:14,daily:1};
  tick(s,.5);
  assert.equal(s.materials.beans,14);
  foodChange(s,'beans',4);
  sellFoodSurplus(s);
  assert.equal(total(s,'beans','queued'),1);
  assert.equal(rule.sold,1);
  const order=pendingExports(s)[0];
  order.manualDispatch=true;
  order.holdForPickup=true;
  advance(s,{seconds:55,dt:.5});
  assert(!s.trip && order.holdForPickup);
  assert(cancelExport(s,order.id,foodChange));
  // Turning the explicit sales rule off must not let the food planner
  // immediately undo a player's cancellation.
  rule.enabled=false;
  const restored=reload(s);
  sellFoodSurplus(restored);
  assert.equal(restored.materials.beans,19);
  assert(!pendingExports(restored).length);
  restored.time+=DAY;
  sellFoodSurplus(restored);
  assert.equal(total(restored,'beans','queued'),19);
}

{
  // Fill the buyer's last partial pack, but never exceed daily demand.
  const {s}=village({food:{greens:77},emergencyFood:false});
  sellFoodSurplus(s);
  foodChange(s,'greens',10);
  sellFoodSurplus(s);
  assert.equal(total(s,'greens','queued'),80);
  assert.equal(s.materials.greens,7);
  sellFoodSurplus(s);
  assert.equal(s.materials.greens,7);
}
console.log('PASS market deadlines, mixed freshness, shared freight, grocery exchange, sale limits, cancellations and reload');
