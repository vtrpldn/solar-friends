import assert from 'node:assert/strict';
import {village,advanceUntil} from './fixtures.mjs';
import {MATERIALS,PROCESSES,productionBlocker,queueProduction,storageCapacity,storedMaterials,supplyRun,tick,save,restore} from '../web/v02/weekend/simulation.js';
import {foodPolicy,kitchenPlan} from '../web/v02/weekend/food-policy.js';
import {ensureFoodStorage,foodPortions,foodReserve,foodStorageStep} from '../web/v02/weekend/food-storage.js';
import {pantryForecast} from '../web/v02/weekend/food-planning.js';

// A hand-carried half serving changes what can be eaten immediately,
// but a local delivery does not change the number of portions the village owns.
const {s:eggs}=village({zero:true,food:{eggs:2}});
eggs.people[0].stockRun={picked:true,id:'eggs',n:2,lots:[{n:2,expires:100}]};
assert.equal(foodPortions(eggs),0);
assert.equal(foodReserve(eggs),1);
assert.equal(pantryForecast(eggs).served,1);
eggs.time=100;
foodStorageStep(eggs,PROCESSES,MATERIALS);
assert.equal(foodReserve(eggs),0);

// A mixed-age purchase can lose more than one lot before it gets home.
const {s:truck}=village({zero:true});
truck.delivery={material:'food',foodLots:[{n:2,expires:10},{n:4,expires:20}]};
truck.time=10;
foodStorageStep(truck,PROCESSES,MATERIALS);
assert.equal(truck.delivery.foodSpoiled,true);
assert.deepEqual(truck.delivery.foodLots,[{n:4,expires:20}]);
truck.time=20;
foodStorageStep(truck,PROCESSES,MATERIALS);
foodStorageStep(truck,PROCESSES,MATERIALS);
assert.equal(truck.foodStorage.spoiled.food,6);
assert.equal(truck.delivery.foodLots.length,0);

// Losing part of an incoming load used to reserve all its space while
// counting none of its food, causing both overbuying and rejected orders.
const {s:mixed}=village({seed:0,money:10000,zero:true});
mixed.deliveryOnly=true;
assert(supplyRun(mixed,'food'));
mixed.delivery.foodLots=[{n:4,expires:1},{n:8,expires:10000}];
mixed.deliveryOnly=false;
mixed.foodReserveDays=8/(3*mixed.people.length);
mixed.time=1;
tick(mixed,.1);
assert(!mixed.trip,'eight surviving portions meet the emergency target');
mixed.materials.stone+=storageCapacity(mixed)-storedMaterials(mixed)-20;
assert(supplyRun(mixed,'wood'),'eight portions plus twelve timber pieces fit');
assert(restore(save(mixed)));

// One pot replaces four units with four meals. Scraps belong to the outdoor heap.
const {s,sites:[kitchen]}=village({seed:0,zero:true,food:{food:30},wood:0,buildings:['kitchen'],emergencyFood:false});
const api={blocker:productionBlocker,stored:storedMaterials,capacity:storageCapacity};
s.infrastructure.biogas=20;
const node=s.infrastructure.nodes[kitchen.id];
node.water[0]=node.capacity[0];
s.materials.stone+=storageCapacity(s)-storedMaterials(s);
foodPolicy(s).provisionDays=0;
assert.equal(kitchenPlan(s,kitchen,PROCESSES,api).recipe,'meals');
(s.operations??=[]).push({site:99,recipe:'meals',phase:'return',haulRemaining:{scraps:3,meals:1},done:false});
assert.equal(kitchenPlan(s,kitchen,PROCESSES,api).recipe,undefined,'space reserved for in-flight meals');
s.operations.at(-1).haulRemaining.meals=0;
assert.equal(kitchenPlan(s,kitchen,PROCESSES,api).recipe,'meals');
s.operations.pop();
foodPolicy(s).automatic=false;
assert.equal(queueProduction(s,kitchen.id,'meals'),'');
const op=s.operations.at(-1);
advanceUntil(s,()=>op.done,{seconds:180,message:'cook at storage capacity'});
assert.equal(s.materials.meals,4);
assert.equal(s.materials.scraps,1);
assert.equal(storedMaterials(s),storageCapacity(s));
console.log('PASS partial servings, spoilage across multiple deadlines and working kitchens at full storage');

// The pantry forecast assumes first-expiring food is used, including
// ingredients still at receiving when the kitchen gets a newer batch.
for(const olderAtDock of [true,false]){
 const {s,sites:[kitchen]}=village({zero:true,materials:{food:12},emergencyFood:false,
   buildings:[{key:'camp-kitchen',x:40,z:39}]});
 kitchen.stores={food:6};
 const lots=ensureFoodStorage(s).lots;
 lots.food=[{n:6,expires:900,site:olderAtDock?undefined:kitchen.id},
            {n:6,expires:8000,site:olderAtDock?kitchen.id:undefined}];
 const r=s.people[0];r.needs.hunger=5;
 advanceUntil(s,()=>r.needTask?.kind==='hunger',{seconds:10});
 assert.equal(r.needTask.shelf,olderAtDock?undefined:kitchen.id);
 advanceUntil(s,()=>r.needs.hunger>80,{seconds:200});
 assert.equal(lots.food[0].n,5);
 assert.equal(lots.food[1].n,6);
}
console.log('PASS residents eat the earlier batch across receiving and kitchen shelves');
