import assert from 'node:assert/strict';
import {village,HOUR,DAY,advanceUntil} from './fixtures.mjs';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';
import {cancelExport} from '../web/v02/weekend/physical-trade.js';
import {attend} from '../web/v02/weekend/village-life.js';
import {purchaseCategory} from '../web/v02/weekend/supplier-stock.js';
import {CROPS} from '../web/v02/weekend/crops.js';
import {save,restoreWithReason,sellMaterial,queueProduction,supplyRun,MATERIALS,groceryBlocker} from '../web/v02/weekend/simulation.js';
import {batchOrigin,batchGroups,foodChange,freshLots,eatMeal,foodStorageStep} from '../web/v02/weekend/food-storage.js';
import {observeAppetite,validDining,awayMeal,saleOfFood} from '../web/v02/weekend/meal-evidence.js';
import {mealReport} from '../web/v02/weekend/meal-report.js';
import {journal,observeDay} from '../web/v02/weekend/village-progress.js';

// A restock can wait for a fed driver. A genuine food shortage cannot.
for(const stock of [1,0]){
 const {s}=village({materials:{food:stock,meals:0},emergencyFood:false});
 for(const r of s.people)r.needs.hunger=31;
 if(stock){
  assert.match(groceryBlocker(s,MATERIALS.food),/meal before leaving/);
  assert(!supplyRun(s,'food'));
  s.people[0].needs.hunger=70;
 }
 assert(supplyRun(s,'food'));
 if(stock)assert.equal(s.trip.person,s.people[0].id);
}
// Buying crops is food spending. Buying seed for next season is not.
{
 for(const crop of Object.keys(CROPS)){
  assert.equal(purchaseCategory(crop),'household');
  assert.equal(purchaseCategory(crop+'_seed'),'purchases');
 }
 const {s}=village();
 s.deliveryOnly=true;
 assert(supplyRun(s,'greens'));
 assert.deepEqual(s.delivery.foodLots[0].origin,{bought:1});
 assert.equal(s.fieldNotes.foodBought,100*MATERIALS.greens.price,'food expense excludes freight');
}
// Returning to a shared table must not count a second resident serving.
{
 const {s}=village({zero:true});
 const r=s.people[0];
 r.needs={hunger:20,bladder:80,bowels:70};
 s.community={events:[{id:1,kind:'festa',phase:'running',here:1,host:s.people[1].id}]};
 foodChange(s,'meals',2,freshLots(s,'meals',2,null,{grown:1}));
 assert(attend(s,r,1,1));
 assert(attend(s,r,1,1));
 assert.equal(s.dining.by[r.id].served,1);
 assert.equal(s.materials.meals,1);
 assert.deepEqual(s.diet,{grown:1});
}
// A real kitchen job reserves two lots. Restore during the job and follow
// those lots all the way to the plate. Cancelling a sale preserves the source.
{
 const {s,sys,sites:[k]}=village({buildings:['kitchen'],emergencyFood:false,materials:{food:0,meals:0}});
 sys.biogas=5;
 sys.nodes[k.id].water[0]=sys.nodes[k.id].capacity[0];
 foodPolicy(s).automatic=false;
 foodChange(s,'greens',4,[...freshLots(s,'greens',1,null,{bought:1}),...freshLots(s,'greens',3,null,{grown:1})]);
 assert.equal(queueProduction(s,k.id,'cook_greens'),'');
 const check=restoreWithReason(save(s));
 assert(check.state,check.reason);
 const cooked=check.state;
 advanceUntil(cooked,()=>cooked.materials.meals>0,{seconds:1000,dt:1,message:'complete mixed-origin batch'});
 assert.equal(cooked.diet,undefined);
 assert(eatMeal(cooked,null,false,cooked.people[0]));
 assert.deepEqual(cooked.diet,{bought:.25,grown:.75});
 assert.deepEqual(cooked.dining.groups,{vegetables:1});
 foodChange(cooked,'food',12,freshLots(cooked,'food',12,null,{bought:1}));
 assert(sellMaterial(cooked,'food'));
 assert(cancelExport(cooked,cooked.trade.orders.at(-1).id,foodChange));
 assert.deepEqual(cooked.foodStorage.lots.food[0].origin,{bought:1});
 assert.deepEqual(cooked.dining.sold,{});
}
{
 const {s}=village({zero:true});
 foodChange(s,'meals',10,[...freshLots(s,'meals',4,null,{grown:1}),...freshLots(s,'meals',6,null,{bought:1})]);
 for(let i=0;i<10;i++)assert(eatMeal(s,null,false,s.people[i%5]));
 assert.deepEqual(s.diet,{grown:4,bought:6});
 assert.equal(mealReport({fieldNotes:{days:[{day:0,complete:true,diet:s.diet}]}},1).share,.4);
 assert.equal(mealReport({fieldNotes:{days:[{day:0,complete:true,diet:{grown:4,unknown:6}}]}},1).share,null);
}
const {s}=village({zero:true});
const r=s.people[0];
const op={recipe:'mixed',foodInput:{
 greens:freshLots(s,'greens',4,null,{grown:1}),
 beans:freshLots(s,'beans',6,null,{bought:1})
}};
assert.deepEqual(batchOrigin(op),{grown:.4,bought:.6});
assert.deepEqual(batchGroups(op),{vegetables:.4,pulses:.6});
assert.equal(batchOrigin({recipe:'legacy'}),undefined);
assert.deepEqual(batchOrigin({recipe:'gather-wild-fruit'}),{gathered:1});
const meals=freshLots(s,'meals',5,null,batchOrigin(op),batchGroups(op));
foodChange(s,'meals',5,meals);
assert(eatMeal(s,null,false,r));
assert(eatMeal(s,null,false,false));
assert(eatMeal(s,null,false,'donation'));
awayMeal(s,r);
saleOfFood(s,'greens',4);
assert.deepEqual(s.diet,{grown:.4,bought:.6});
assert.deepEqual(s.dining.groups,{vegetables:.4,pulses:.6});
assert.equal(s.dining.donated,1);
assert.equal(s.dining.guests,1);
assert.equal(s.dining.by[r.id].served,1);
assert.equal(s.dining.by[r.id].away,1);
assert.equal(s.dining.sold.greens,4);
assert(validDining(s.dining));
assert(!validDining({...s.dining,missed:2}));
const check=restoreWithReason(save(s));
assert(check.state,check.reason);
assert.deepEqual(check.state.dining,s.dining);
const bad=JSON.parse(save(s));
bad.foodStorage.lots.meals[0].groups={fruit:2};
assert(!restoreWithReason(JSON.stringify(bad)).state);

journal(s);
s.time=5*HOUR;
r.needs={...r.needs,hunger:10};
observeAppetite(s,r,.1);
s.time+=.1;
observeAppetite(s,r,.1);
assert.equal(s.dining.missed,1);
s.time=11*HOUR;
r.needTask={kind:'hunger'};
observeAppetite(s,r,1);
assert.equal(s.dining.missed,1);
assert.equal(s.dining.by[r.id].fetching,1);
s.time=15*HOUR;
observeDay(s);
assert.equal(mealReport(s,1).share,null,'incomplete first day');
s.time+=DAY;
assert(eatMeal(s,null,false,r));
s.fieldNotes.foodBought=450;
observeDay(s);
assert.equal(s.fieldNotes.foodBought,undefined);
assert.equal(mealReport(s,1).share,.4);
assert.equal(mealReport(s,1).cents,450);
assert.equal(mealReport(s,7).share,null);
s.time+=DAY;
observeDay(s);
assert.equal(mealReport(s,1).share,null,'no servings means no percentage');
s.fieldNotes.days.splice(1,1);
assert.equal(mealReport(s,2).rows.length,1);

for(const left of [0,1]){
 const {s}=village({zero:true,time:DAY});
 const recipe={input:{greens:4},kind:'kitchen',output:{meals:4}};
 const op={id:5,recipe:'cook',phase:'pickup',foodInput:{greens:[{n:4-left,expires:DAY}]}};
 if(left)op.foodInput.greens.push({n:left,expires:DAY+30});
 s.operations=[op];
 const r=s.people[0];
 r.operation=op.id;
 foodStorageStep(s,{cook:recipe});
 assert.equal(s.dining.spoiled.greens,4-left);
 assert.equal(op.returnItems.greens,left);
 assert.equal(!!op.done,!left);
 assert.equal(r.operation,left?op.id:null);
}
console.log('PASS real portions, guest and donation exclusions, servings by food group, missed sittings, expiry and daily evidence');
