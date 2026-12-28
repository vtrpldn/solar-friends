import assert from 'node:assert/strict';
import {BIOLOGY} from '../web/v02/weekend/biological-production.js';
import {village,advanceUntil,DAY} from './fixtures.mjs';
import {PROJECTS,PROCESSES,storageCapacity,storedMaterials,inboundStock,configureBed,queueBedJob,
  queueProduction,residentWorkPlan,save,restoreWithReason} from '../web/v02/weekend/simulation.js';
import {SEED_CROPS,exchangeSeeds,seedVisit} from '../web/v02/weekend/seed-house.js';
import {communityVisitors} from '../web/v02/weekend/village-life.js';
import {seedReturn,farmOf} from '../web/v02/weekend/neighbours.js';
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
  // The morning call, brought forward: the overnight wait is played in full below.
  const called=()=>{for(const v of s.community.visits.splice(0))seedVisit(s,v,PROJECTS,()=>{});};
  assert(exchange(garden,'borrow'));
  assert(exchange(house,'borrow','cassava'));
  assert(exchange(house,'return'));
  assert.equal(exchange(house,'borrow'),'');
  // Nothing appears at the counter: the seed bank's keeper walks the packets over next morning.
  assert.equal(s.materials.beans_seed,0);assert.match(exchange(house,'return'),/not arrived/);
  assert.equal(exchange(other,'borrow','corn'),'');
  assert.equal(s.community.visits.length,2);
  reload(s);
  called();
  assert.equal(house.stores.beans_seed,2);assert.equal(s.materials.corn_seed,2);
  assert.deepEqual(reload(s).seedLoans,{beans:{due:3},corn:{due:3}});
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
  assert.equal(seedReturn(s),3,'strangers give one packet more');
  assert.equal(exchange(house,'return'),'');
  assert.equal(s.materials.beans_seed,1,'set aside at once');assert.match(exchange(house,'borrow'),/set aside/);
  called();assert(!s.seedLoans.beans);
  assert.deepEqual(reload(s).seedLoans,{corn:{due:3}});
  assert.equal(seedReturn(s),2,'a loan given back earns even terms');
  assert.match(farmOf(s,'acude').log[0].text,/gave back/);
  assert.equal(exchange(other,'borrow'),'');assert.equal(s.seedLoans.beans.due,2);
  called();
  assert.equal(s.materials.beans_seed,3);
  assert.deepEqual(materialReconciliation(s),{});
  for(const loans of [{beans:3},{beans:{due:4}},{coffee:{due:3}},[],null]){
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

{
  // Overnight: Cida sets out from Açude in time to reach the seed house at 07:30.
  const {s,sites:[house]}=village({buildings:['seed-house']});
  assert.equal(exchangeSeeds(s,house,'corn','borrow',api),'');
  const due=s.seedLoans.corn.at;assert(due>s.time&&due-s.time<=DAY+1);assert.equal(communityVisitors(s,PROJECTS).length,0);
  advanceUntil(s,()=>s.time>=due-60,{seconds:DAY+10,dt:.5,message:'the morning of the visit'});
  const [cida]=communityVisitors(s,PROJECTS);assert.equal(cida.name,'Cida');assert(cida.arrive>0&&cida.arrive<=61);assert.equal(s.materials.corn_seed,0);
  reload(s);
  advanceUntil(s,()=>!s.seedLoans.corn.at,{seconds:200,dt:.5,message:'seeds arrive'});
  assert.equal(s.materials.corn_seed,2);assert.equal(communityVisitors(s,PROJECTS).length,1,'she stays a while');
  advanceUntil(s,()=>!s.community.visits.length,{seconds:400,dt:.5,message:'she leaves'});
}

console.log('PASS seed saving, food reserves, storage, borrowing, planting, repayment and saves');
