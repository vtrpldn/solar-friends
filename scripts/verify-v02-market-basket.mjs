import assert from 'node:assert/strict';
import {village, advance, advanceUntil, HOUR} from './fixtures.mjs';
import {save, restore, restoreWithReason, enableFastNavigation, sellMaterial, supplyRun, tick} from '../web/v02/weekend/simulation.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';
import {bookFavour, ensureCommunity} from '../web/v02/weekend/village-life.js';
import {cancelExport, tradeDay} from '../web/v02/weekend/physical-trade.js';
import {COMMUTE_FARE, dayShiftOffer, requestDayShift} from '../web/v02/weekend/outside-work.js';

function reload(s) {
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  return state;
}
function reject(s,change) {
  const raw=JSON.parse(save(s));
  change(raw);
  assert.equal(restore(JSON.stringify(raw)),null);
}
const work=s=>s.people[0].outsideWork;
function depart(s) {
  assert(requestDayShift(s,s.people[0]));
  advanceUntil(s,()=>work(s),{dt:.5,seconds:60,message:'worker leaves for town'});
}

// A single kg of sweet corn cannot cover a car fare. It travels with
// the worker, earns the quoted price on arrival and never changes wages.
for(const bicycle of [0,1]) {
  let {s}=village({onePurse:true,emergencyFood:false,food:{corn:1},materials:{bicycle}});
  const {pay,travelMinutes}=dayShiftOffer(s,s.people[0]);
  depart(s);
  const {id,cents}=s.trade.orders[0];
  assert.deepEqual(work(s).exports,[id]);
  assert.equal(!!work(s).bicycle,!!bicycle);
  assert.equal(s.trade.orders[0].status,'loaded');
  assert(!s.trip);
  reject(s,x=>work(x).tradeSettled=true);
  reject(s,x=>work(x).exports.push(id));
  reject(s,x=>delete x.trade);
  assert(restore(save({...s,trade:{...s.trade,orders:s.trade.orders.map(o=>({...o,manualDispatch:true}))}})),'Shared-trip preference survives reload');
  reject(s,x=>x.trade.orders[0].surplus='yes');
  reject(s,x=>x.trade.orders[0].holdForPickup=1);
  reject(s,x=>x.trade.orders[0].cancelledDay=0);
  s=reload(s);
  advanceUntil(s,()=>work(s).phase==='away',{dt:.5,seconds:200});
  const arrival=s.time+travelMinutes/120*HOUR;
  advance(s,{dt:.5,seconds:Math.floor(arrival-s.time)-1});
  assert(!s.finances.categories.sales,'sale waits for actual travel');
  s=reload(s);
  advanceUntil(s,()=>work(s).tradeSettled,{dt:.5,seconds:5});
  assert(s.trade.orders[0].settled>=arrival);
  assert.equal(s.finances.categories.sales,cents/100);
  assert(!s.finances.categories.outsideWork,'sales are separate from wages');
  assert.match(s.finances.entries.find(e=>e.category==='sales').description,/corn/i);
  s=reload(s);
  advanceUntil(s,()=>!work(s),{dt:1,seconds:1400});
  assert.equal(s.finances.categories.outsideWork,pay);
  assert.equal(s.finances.categories.commuting||0,bicycle?0:-COMMUTE_FARE);
  assert(!s.finances.categories.transport);
  assert.equal(s.finances.entries.filter(e=>e.category==='sales').length,1);
  assert.equal(reload(s).finances.categories.sales,cents/100);
}

// Isolate dispatch from the planner by constructing exact held reservations.
function reserve(s,id) {
  assert(sellMaterial(s,id,true));
  const o=s.trade.orders.at(-1);
  o.surplus=true;
  return o;
}
{
  const {s}=village({onePurse:true,emergencyFood:false});
  foodPolicy(s).automatic=false;
  const orders={};
  for(const [id,n,expires] of [['cassava',1,2600],['pumpkin',2,2000],['corn',3,1000],['greens',4,500],['beans',1,500]]){
    foodChange(s,id,n,[{n,expires}]);
    orders[id]=reserve(s,id);
  }
  orders.beans.manualDispatch=true;
  orders.beans.holdForPickup=false;
  depart(s);
  // Four kg of greens need 16 L. Corn and pumpkin reach 5 kg together.
  assert.deepEqual(work(s).exports,[orders.corn.id,orders.pumpkin.id]);
  assert(supplyRun(s,'wood'));
  assert.deepEqual(s.trip.exports,[orders.greens.id,orders.beans.id,orders.cassava.id],
    'cars take the remaining orders by expiry with stable ties');
  reload(s);
  reject(s,x=>x.trip.exports.push(orders.corn.id));
  reject(s,x=>work(x).exports.push(x.trip.exports.pop()));
  reject(s,x=>{x.trip.exports.push(...work(x).exports);work(x).exports=[x.trip.exports.shift()];});
}
{
  const {s}=village({onePurse:true,food:{corn:1},emergencyFood:false});
  const o=reserve(s,'corn');
  ensureCommunity(s).farms.acude.owed=1;
  assert(bookFavour(s,s.people[0],'acude'));
  tick(s,.5);
  assert(work(s).favour&&!work(s).exports);
  assert.equal(o.status,'queued');
  assert(cancelExport(s,o.id,foodChange));
  assert.equal(o.cancelledDay,tradeDay(s));
  reject(s,x=>x.trade.orders[0].cancelledDay=-1);
  reload(s);
}
{
  let {s}=village({onePurse:true,food:{corn:[2,[{n:1,expires:45},{n:1,expires:2400}]]},emergencyFood:false});
  foodPolicy(s).automatic=false;
  reserve(s,'corn');
  depart(s);
  advanceUntil(s,()=>work(s).tradeSettled,{dt:.5,seconds:200});
  assert(s.trade.orders[0].returnFood);
  assert.equal(s.trade.orders[0].status,'spoiled');
  assert(!s.finances.categories.sales);
  assert.equal(s.foodStorage.spoiled.corn,1);
  s=reload(s);
  advanceUntil(s,()=>work(s).phase==='inbound',{dt:1,seconds:1400});
  assert.equal(s.materials.corn,0,'surviving stock stays with the commuter');
  advanceUntil(s,()=>!work(s),{dt:1,seconds:200});
  assert.equal(s.materials.corn,1);
  assert.equal(s.foodStorage.lots.corn[0].expires,2400);
  assert(!reload(s).finances.categories.sales);
}
console.log('PASS paid bus and bicycle market baskets, fare, settlement, limits, car sharing, expiry and saves');
