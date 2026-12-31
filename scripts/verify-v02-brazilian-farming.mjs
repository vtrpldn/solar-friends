import {BASKET} from '../web/v02/weekend/diet.js';
import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {queueProduction,productionBlocker,save,restoreWithReason,enableFastNavigation,PROCESSES,
  residentWorkPlan,buildingOperatingStatus} from '../web/v02/weekend/simulation.js';
import {biologicalStep} from '../web/v02/weekend/biological-production.js';
import {foodStorageStep} from '../web/v02/weekend/food-storage.js';
import {materialReconciliation} from '../web/v02/weekend/material-ledger.js';
import {dryingEta} from '../web/v02/weekend/solar-drying.js';

function resume(s,id){
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  const op=state.operations.find(o=>o.id===id);
  return {s:state,op,site:state.projects.find(p=>p.id===op.site)};
}
function invalid(s,id,edit){
  const bad=JSON.parse(save(s)),op=bad.operations.find(o=>o.id===id);
  edit(op,bad.projects.find(p=>p.id===op.site));
  assert.match(restoreWithReason(JSON.stringify(bad)).reason,/Biology/);
}
function awaitPhase(s,op,phase){
  advanceUntil(s,()=>phase==='done'?op.done:op.phase===phase,{seconds:600,message:op.recipe+' '+phase});
}
function freeWorker(s,op){
  assert(!s.people.some(r=>r.operation===op.id),'a resident must not wait out passive production');
}
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} should equal ${b}`);

for(const [recipe,input,hours] of [['dry_produce','food',10],['dry_corn','corn',10]]){
  let {s,sites:[site]}=village({seed:2,buildings:['solar-dryer'],grid:false,food:{corn:6}});
  const before=s.materials[input],meals=s.materials.meals;
  assert.equal(residentWorkPlan(s,site).recipe,undefined,'the player chooses what to preserve');
  assert.equal(queueProduction(s,site.id,recipe),'');
  let op=s.operations.at(-1);
  assert.equal(s.materials[input],before-6);
  assert.equal(op.foodInput[input].reduce((sum,l)=>sum+l.n,0),6);
  assert(queueProduction(s,site.id,recipe),'loaded trays cannot be filled twice');
  awaitPhase(s,op,'growing');
  freeWorker(s,op);
  close(op.growthRemaining,hours*HOUR);
  assert.match(buildingOperatingStatus(s,site).state,/drying/i);
  const eta=dryingEta(s,op);
  assert(Number.isFinite(eta)&&eta>s.time+hours*HOUR);
  invalid(s,op.id,o=>o.growthRemaining=hours*HOUR+1);
  invalid(s,op.id,o=>o.mulched=true);
  invalid(s,op.id,(_,p)=>p.collectPrunings=true);

  // Compare identical loaded trays for ten seconds under controlled weather.
  for(const [hour,rain,cloud,rate] of [[23,0,0,0],[12,1,0,0],[12,0,.8,.4],[12,0,0,1]]){
    const sample=resume(s,op.id);
    sample.s.time=(hour-9)*HOUR;
    sample.s.weather={...s.weather,rainMmPerHour:rain,cloudCover:cloud};
    biologicalStep(sample.s,10);
    close(op.growthRemaining-sample.op.growthRemaining,10*rate);
    freeWorker(sample.s,sample.op);
  }
  const spoiled=resume(s,op.id);
  spoiled.op.foodInput[input][0].expires=spoiled.s.time;
  foodStorageStep(spoiled.s,PROCESSES);
  assert.equal(spoiled.op.phase,'return');
  assert.equal(spoiled.s.materials.scraps,6);
  assert.equal(spoiled.s.materials.meals,meals);
  assert.equal(spoiled.op.returnItems[input],0,'expired tray contents cannot become provisions');

  // Skip only the passive wait. Residents finish and carry the actual batch.
  op.growthRemaining=.01;
  ({s,op,site}=resume(s,op.id));
  awaitPhase(s,op,'process');
  assert.equal(op.growthRemaining,0);
  assert.equal(s.materials.meals,meals);
  awaitPhase(s,op,'return');
  const expires=s.time+90*DAY;
  // Corn stays a staple. Groceries hold the documented mix that sets their price.
  const groups={groups:input==='corn'?{staples:1}:BASKET};
  assert.deepEqual(op.foodOutput.meals,[{n:4,preserved:true,expires,...groups}]);
  assert.equal(s.materials.meals,meals,'unloaded trays are still in transit');
  ({s,op}=resume(s,op.id));
  awaitPhase(s,op,'done');
  assert.equal(s.materials[input],before-6);
  assert.equal(s.materials.meals,meals+4);
  // The dry food packed for the move can share the same shelf bucket.
  assert.equal(s.foodStorage.lots.meals.filter(l=>l.preserved&&l.expires<=expires).reduce((n,l)=>n+l.n,0),s.materials.meals);
  assert.equal(s.materials.scraps,1);
  assert.equal(s.productionAccounting.batches[recipe],1);
  assert.deepEqual(materialReconciliation(s),{});
  resume(s,op.id);
}

for(const collect of [false,true]){
  let {s,sites:[site]}=village({seed:2,buildings:['quintal'],materials:{cowpea_seed:1}});
  if(collect)site.collectPrunings=true;
  const before=s.materials.food;
  // A completed plot starts itself as soon as one packet becomes available.
  advanceUntil(s,()=>s.operations?.some(o=>o.recipe==='quintal_harvest'),{seconds:60});
  let op=s.operations.find(o=>o.recipe==='quintal_harvest');
  assert.deepEqual(op.input,{cowpea_seed:1});
  assert.equal(s.materials.cowpea_seed,0);
  awaitPhase(s,op,'growing');
  freeWorker(s,op);
  assert.equal(op.mulched,!collect);
  assert.equal(op.growthRemaining,70*DAY);
  invalid(s,op.id,o=>o.mulched=1);
  invalid(s,op.id,o=>delete o.mulched);
  invalid(s,op.id,(_,p)=>p.collectPrunings='yes');
  site.collectPrunings=!collect;
  ({s,op,site}=resume(s,op.id));
  assert.equal(op.mulched,!collect,'a changed pruning policy applies next cycle');
  assert.equal(site.collectPrunings,!collect);

  // No irrigation or rain. Convert the moisture drop back into litres over 100 m².
  site.irrigationPolicy='rainfed';
  site.soilMoisture=.75;
  s.weather.rainMmPerHour=0;
  biologicalStep(s,DAY);
  close((.75-site.soilMoisture)*100*16,collect?80:60);
  const remaining=op.growthRemaining;
  site.soilMoisture=.05;
  biologicalStep(s,HOUR);
  assert.equal(op.growthRemaining,remaining,'dry soil suspends growth');
  site.soilMoisture=.75;
  biologicalStep(s,HOUR);
  assert(op.growthRemaining<remaining,'growth resumes with water');
  op.growthRemaining=.01;
  awaitPhase(s,op,'process');
  close(site.soilFertility,collect ? .9 : 1);
  awaitPhase(s,op,'return');
  assert.deepEqual(op.harvestOutput,{food:8,cowpea:8,...(collect?{scraps:4}:{})});
  ({s,op,site}=resume(s,op.id));
  awaitPhase(s,op,'done');
  assert.equal(s.materials.food,before+8);
  assert.equal(s.materials.cowpea,8);
  assert.equal(s.materials.scraps,collect?4:0);
  assert.deepEqual(materialReconciliation(s),{});
  assert.match(productionBlocker(s,site.id,'quintal_harvest'),/cowpea_seed/);
  advance(s,{seconds:20});
  assert(!s.operations.some(o=>!o.done&&o.recipe==='quintal_harvest'),'wait for the next packet');
  resume(s,op.id);
}
console.log('PASS solar drying, weather, spoilage, stored provisions, quintal harvest, mulching and saves');
