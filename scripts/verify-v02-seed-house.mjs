import assert from 'node:assert/strict';
import {BIOLOGY} from '../web/v02/weekend/biological-production.js';
import {village,advanceUntil,DAY} from './fixtures.mjs';
import {PROJECTS,PROCESSES,storageCapacity,storedMaterials,inboundStock,configureBed,queueBedJob,
  queueProduction,residentWorkPlan,save,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {SEED_CROPS,exchangeSeeds} from '../web/v02/weekend/seed-house.js';
import {seedId} from '../web/v02/weekend/crops.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';
import {materialReconciliation} from '../web/v02/weekend/material-ledger.js';
import {recipeBalance} from '../web/v02/weekend/production-accounting.js';

const api={projects:PROJECTS,capacity:storageCapacity,stored:storedMaterials,inbound:inboundStock};
function reload(s){
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  return state;
}

for(const crop of SEED_CROPS){
  const id='save_'+crop,recipe=PROCESSES[id],packets=seedId(crop);
  const {s,sites:[house]}=village({buildings:['seed-house'],food:recipe.input});
  assert.equal(recipe.kind,'seed-house');
  assert(recipeBalance(id,recipe).lossKg>0);
  assert.equal(residentWorkPlan(s,house).recipe,undefined,'keep a cooking batch before auto-saving');
  foodChange(s,crop,4);
  assert.equal(residentWorkPlan(s,house).recipe,id,'surplus unlocked for seed saving');
  foodChange(s,crop,-4);
  assert.equal(queueProduction(s,house.id,id),'');
  const op=s.operations.at(-1);
  assert.equal(s.materials[crop],0);
  assert.equal(op.foodInput[crop][0].n,recipe.input[crop]);
  for(const phase of ['process','growing','return']){
    advanceUntil(s,()=>op.phase===phase,{seconds:BIOLOGY[id].days*DAY+300,dt:phase==='return'?.5:.1,message:id+' '+phase});
    if(phase==='growing')assert(op.growthRemaining>(BIOLOGY[id].days-.1)*DAY,'the seed still has to dry');
    assert.equal(s.materials[packets],0,'packets are unavailable until delivered');
    reload(s);
  }
  advanceUntil(s,()=>op.done,{seconds:300,message:id+' delivery'});
  assert.equal(s.materials[packets],4);
  assert(s.materials.scraps>=1); // meals eaten while the seed dries leave some too
  assert.equal(s.productionAccounting.batches[id],1);
  if(crop==='pumpkin')assert(s.materialLedger.entries.some(e=>e.id==='food'&&e.quantity===3));
  else assert.equal(house.stores[packets],4);
  assert.deepEqual(materialReconciliation(s),{});
  reload(s);
}

{
  const {s,sites:[house,other,garden]}=village({buildings:['seed-house','seed-house','garden']});
  const exchange=(p,action,crop='beans')=>exchangeSeeds(s,p,crop,action,api);
  assert(exchange(garden,'borrow'));
  assert(exchange(house,'borrow','cassava'));
  assert(exchange(house,'return'));
  assert.equal(exchange(house,'borrow'),'');
  assert.equal(house.stores.beans_seed,2);
  assert.equal(exchange(other,'borrow','corn'),'');
  assert.deepEqual(reload(s).seedLoans,{beans:3,corn:3});
  assert(exchange(other,'borrow'),'all seed houses share the debt');
  assert(exchange(other,'return'),'two packets cannot repay three');
  assert.equal(configureBed(s,garden.id,0,{crop:'beans'}),'');
  garden.cultivation.beds[0].stage='prepared';
  s.autoBuy=false;
  assert.equal(queueBedJob(s,garden.id,0,'plant'),'');
  assert.equal(s.materials.beans_seed,0);
  assert.deepEqual(s.operations.at(-1).pickups,[house.id],'planting collects borrowed packets at the house');
  assert(exchange(other,'borrow'),'using borrowed packets does not erase the debt');
  foodChange(s,'beans',2);
  assert.equal(queueProduction(s,other.id,'save_beans'),'');
  const op=s.operations.at(-1);
  advanceUntil(s,()=>op.done,{seconds:6*DAY,dt:.5,message:'save seeds from beans'});
  assert.equal(exchange(house,'return'),'');
  assert.equal(s.materials.beans_seed,1);
  assert.deepEqual(reload(s).seedLoans,{corn:3});
  assert.equal(exchange(other,'borrow'),'');
  assert.equal(s.materials.beans_seed,3);
  assert.deepEqual(materialReconciliation(s),{});
  for(const loans of [{beans:0},{beans:4},{coffee:3},[],null]){
    s.seedLoans=loans;
    assert.match(restoreWithReason(save(s)).reason,/Seed loans/);
  }
}

{
  const {s,sites:[p]}=village({buildings:['seed-house']});
  const borrow=()=>exchangeSeeds(s,p,'pumpkin','borrow',api);
  p.removal={};
  assert(borrow());
  delete p.removal;
  foodChange(s,'wood',storageCapacity(s)-storedMaterials(s)-1);
  assert(borrow(),'borrowing needs room for both packets');
  assert.equal(s.materials.pumpkin_seed,0);
  assert.equal(s.seedLoans,undefined);
  const sandbox=village({sandbox:true,buildings:['seed-house']});
  assert(exchangeSeeds(sandbox.s,sandbox.sites[0],'beans','borrow',api));
}

console.log('PASS seed saving, food reserves, storage, borrowing, planting, repayment and saves');
