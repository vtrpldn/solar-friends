import assert from 'node:assert/strict';
import {village, DAY, advanceUntil} from './fixtures.mjs';
import {restore, save, MATERIALS, supplyRun, tick, enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {foodPortions} from '../web/v02/weekend/food-storage.js';
import {ensureNeeds} from '../web/v02/weekend/resident-needs.js';
import {transportCost} from '../web/v02/weekend/physical-trade.js';
import {upkeep} from '../web/v02/weekend/asset-upkeep.js';
import {requestDayShift} from '../web/v02/weekend/outside-work.js';

function hungry(money=57.59) {
  const {s}=village({money,time:67*DAY+232,materials:{food:0,meals:0,eggs:0,milk:0},grid:false});
  for(const [i,r] of s.people.entries()){
    r.outsideJobEnabled=false;
    r.energy=i===0?67:72;
    Object.assign(ensureNeeds(r),{hunger:0,hydration:i===0?75:72});
  }
  assert.equal(foodPortions(s),0);
  return s;
}
for(const paused of [true,false]){
  const s=hungry();
  s.view={paused,speed:1,position:[56,35,56],target:[36,0,36],zoom:1.15};
  // Paid days are covered by verify-v02-food-money: here everyone has turned one down today.
  for(const r of s.people)r.declinedShift=Math.floor(s.time/DAY);
  if(!paused)tick(s,.1);
  const v=restore(save(s));
  assert(v);
  enableFastNavigation(v);
  assert.equal(MATERIALS.cassava.price+transportCost(v),52.70);
  assert(!supplyRun(v,'cassava'));
  assert.equal(v.money,57.59);
  v.people[0].needs.hunger=25;
  assert(!supplyRun(v,'cassava'));
  v.people[0].needs.hunger=26;
  assert(supplyRun(v,'cassava'));
  assert.equal(v.money,4.89);
  assert(restore(save(v)));
}
const cars=hungry();
cars.people[0].needs.hunger=26;
for(const car of upkeep(cars).vehicles)car.condition=10;
assert(!supplyRun(cars,'cassava'));
upkeep(cars).vehicles[1].condition=11;
cars.people[0].energy=35;
assert(!supplyRun(cars,'cassava'));
cars.people[0].energy=36;
assert(supplyRun(cars,'cassava'));
const delivery=hungry();
delivery.deliveryOnly=true;
assert.equal(MATERIALS.cassava.price+transportCost(delivery),89.60);
assert(!supplyRun(delivery,'cassava'));
delivery.money=89.60;
assert(supplyRun(delivery,'cassava'));
for(const id of ['food','meals']){
  const emergency=hungry(200);
  assert(supplyRun(emergency,id));
}
const half=hungry(67.70);
tick(half,.1);
assert.equal(half.trip?.quantity,6);
assert.equal(half.money,0);
const work=hungry();
assert(requestDayShift(work,work.people[0]));
// Wages belong to whoever earned them, and go to savings only as a loan for food.
advanceUntil(work,()=>work.people[0].purse?.own>0,{seconds:2*DAY,dt:.5,message:'wages'});
advanceUntil(work,()=>work.people.some(r=>r.needs.hunger>25)&&work.finances.categories.household<0,{seconds:DAY,dt:.5,message:'grocery order'});
advanceUntil(work,()=>work.people.every(r=>r.needs.hunger>0),{seconds:DAY,dt:.5,message:'everyone eats'});
assert(restore(save(work)));
