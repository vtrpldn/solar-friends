import assert from 'node:assert/strict';
import {village,advanceUntil,DAY} from './fixtures.mjs';
import {PROCESSES,holdInGround,productionBlocker,storageCapacity,storedMaterials,restore,save} from '../web/v02/weekend/simulation.js';
import {foodPolicy,kitchenPlan} from '../web/v02/weekend/food-policy.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';
import {recipeBalance} from '../web/v02/weekend/production-accounting.js';

const api={blocker:productionBlocker,capacity:storageCapacity,stored:storedMaterials};
function setup(){
  const {s,sites:[kitchen],sys}=village({zero:true,emergencyFood:false,food:{greens:6,meals:15},buildings:['kitchen']});
  sys.nodes[kitchen.id].water[0]=sys.nodes[kitchen.id].capacity[0];
  sys.biogas=5;
  const policy=foodPolicy(s);
  return {s,policy,plan:()=>kitchenPlan(s,kitchen,PROCESSES,api).recipe};
}
{
  const {s,policy,plan}=setup();
  const bed={crop:'greens',ripeAt:s.time};
  assert(holdInGround(s,bed));
  assert(!holdInGround(s,{...bed,ripeAt:s.time-DAY}),'lift even when full after one day');
  policy.provisionDays=0;
  assert(!holdInGround(s,bed));
  assert.equal(plan(),undefined);
  policy.provisionDays=2;
  policy.automatic=false;
  assert(!holdInGround(s,bed));
  assert.equal(plan(),undefined);
  policy.automatic=true;
  foodChange(s,'greens',-1);
  assert(!holdInGround(s,bed),'no drying batch left');
  foodChange(s,'greens',1);
  foodChange(s,'meals',-10);
  assert(!holdInGround(s,bed),'bring in the crop while short of food');
  assert.equal(plan(),'cook_greens','cook a more efficient fresh batch first');
}
{
  const {s,plan}=setup();
  assert.equal(plan(),'preserve_greens');
  assert.deepEqual(recipeBalance('preserve_greens',PROCESSES.preserve_greens),
    {inputKg:8,outputKg:6,lossKg:2,sink:'Drying moisture losses'});
  advanceUntil(s,()=>s.operations?.some(o=>o.recipe==='preserve_greens'&&o.phase==='return'),
    {seconds:1000,message:'a resident dries a batch'});
  assert.equal(s.materials.greens,0);
  const op=s.operations.find(o=>o.recipe==='preserve_greens');
  const lot=op.foodOutput.meals[0];
  assert(lot.preserved);
  assert.equal(lot.n,4);
  assert(Math.abs(lot.expires-s.time-90*DAY)<1e-6);
  const loaded=restore(save(s));
  assert(loaded);
  advanceUntil(loaded,()=>loaded.foodStorage.lots.meals.some(l=>l.preserved&&l.expires===lot.expires),
    {seconds:300,message:'deliver provisions after reloading without resetting expiry'});
  assert.equal(loaded.productionAccounting.batches.preserve_greens,1);
}
console.log('PASS staggered greens, fresh meals first, drying costs, expiry and delivery after reload');
