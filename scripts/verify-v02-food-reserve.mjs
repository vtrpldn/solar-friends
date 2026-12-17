import {STARTING_CAPITAL} from '../web/v02/weekend/economy-reference.js';
import assert from 'node:assert/strict';
import {transportCost,foodPurchaseLimit} from '../web/v02/weekend/physical-trade.js';
import {tick,save,restore,MATERIALS} from '../web/v02/weekend/simulation.js';
import {village,advance} from './fixtures.mjs';
const fresh=()=>village({materials:{food:10,meals:0}}).s;
const s=fresh();tick(s,.1);assert(s.trip,'replenish before anyone is starving');assert(s.people.every(r=>r.needs.hunger>25));assert(s.money<STARTING_CAPITAL.modest);assert(restore(save(s)));
const capped=fresh();capped.foodPurchaseBudget=10;tick(capped,.1);assert.equal(capped.trip,null);assert.equal(capped.money,STARTING_CAPITAL.modest);
const off=fresh();off.foodReserveDays=0;tick(off,.1);assert.equal(off.trip,null);
const invalid=JSON.parse(save(s));invalid.foodReserveDays=Infinity;assert.equal(restore(JSON.stringify(invalid)),null);
console.log('PASS preventive food reserve, daily purchase cap, zero target and save validation');

const stocked=fresh();stocked.deliveryOnly=true;stocked.foodReserveDays=7;
stocked.foodPurchaseBudget=2*(MATERIALS.food.price+transportCost(stocked));
advance(stocked,{seconds:1800});
assert(stocked.suppliers.food.units>=24,'high demand permits a second delivery within the configured daily budget');
assert(stocked.foodPurchases.spent<=stocked.foodPurchaseBudget,'deliveries include freight in the daily cap');
assert.deepEqual(restore(save(stocked)).foodPurchases,stocked.foodPurchases);

for(const town of ['nearby','drive','remote'])for(const deliveryOnly of [false,true]){
 const v=fresh();v.worldSettings={town};v.deliveryOnly=deliveryOnly;
 const limit=foodPurchaseLimit(v,MATERIALS.food),order=MATERIALS.food.price+transportCost(v);
 assert(limit>=order*2&&limit<order*2+10,'default covers two orders including travel');
 v.foodPurchaseBudget=0;assert.equal(foodPurchaseLimit(v,MATERIALS.food),0);
}
for(const days of [3,7]){
 const {s}=village({zero:true,food:{food:105},money:1000,emergencyFood:true});
 s.foodReserveDays=days;s.deliveryOnly=true;
 advance(s,{seconds:1});
 assert.equal(s.materials.food,45,'only three days of ingredients can be eaten before expiry');
 assert(!s.delivery,'no useful servings in another delivery');
 assert(!s.foodPurchases);
}
console.log('PASS long reserve targets do not rebuy perishable surplus');
