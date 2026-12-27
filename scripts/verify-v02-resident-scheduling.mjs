// Scheduling regressions using the real priority ladder, routes and clock.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,HOUR} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {ensureFoodStorage} from '../web/v02/weekend/food-storage.js';
import {foodPolicy} from '../web/v02/weekend/food-policy.js';
import {pierRow} from '../web/v02/weekend/marine.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {
  tick,PROJECTS,queueProduction,queueWater,requiredLoads,prioritize,buildingOperatingStatus,
  storageCapacity,storedMaterials,save,restoreWithReason,enableFastNavigation,
} from '../web/v02/weekend/simulation.js';

function setup(options) {
  const f=village({seed:2,emergencyFood:false,...options});
  const {s}=f;
  ensureFoodStorage(s);
  delete s.opening;
  // Isolate the orders under test from unrelated wild resource gathering.
  s.naturalLandVersion=s.gatheringLandVersion=s.seedlingLandVersion=1;
  for(const r of s.people){
    for(const k in r.needs)r.needs[k]=96;
    r.energy=90;
  }
  return f;
}

{
  const {s}=setup({seed:17,camp:'shade'});
  applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:32});
  const p=addSite(s,'fishing-pier',{x:30,z:pierRow(30,s.landSeed)});
  syncInfrastructure(s,PROJECTS);
  s.foodReserveDays=0;
  assert.equal(queueProduction(s,p.id,'line_fish'),'');
  advanceUntil(s,()=>s.people.some(r=>r.canoe?.stage==='board'),{seconds:300,message:'boarding the canoe'});
  const crew=s.people.find(r=>r.canoe), order=crew.operation;
  const friend=s.people.find(r=>r!==crew);
  for(const r of s.people)if(r!==crew && r!==friend)r.mind={memories:[],quietUntil:s.time+100};
  crew.needs.social=2;
  friend.needs.social=1;
  tick(s,.1);
  assert.equal(crew.operation,order,'an invitation cannot interrupt boarding');
  tick(s,.1);
  assert(crew.canoe && !crew.needTask);
}

{
  const {s}=setup();
  const [a,b]=s.people;
  Object.assign(a,{x:40,z:24});
  Object.assign(b,{x:41,z:24});
  a.needs.social=b.needs.social=1;
  tick(s,.1);
  assert.equal(a.needTask?.partner,b.id);
  for(const r of [a,b]){
    const target=r.needTask.target;
    assert(Math.hypot(r.x-target.x,r.z-target.z)<5,'nearby friends meet locally');
  }
  advanceUntil(s,()=>a.needHistory?.social===1,{seconds:35,message:'finish a short local chat'});
}
console.log('PASS nearby friends meet locally and a canoe trip stays assigned during invitations');

function sendAwayFromStock(s){
  for(const [i,r] of s.people.entries()){
    r.x=s.stock.x-3-i;
    r.z=s.stock.z+3;
  }
}

{
  const {s,sites:[shop,house]}=setup({buildings:['workshop',{key:'house',built:false}]});
  shop.condition=69;
  sendAwayFromStock(s);
  tick(s,.1);
  const job=s.upkeep.jobs.find(j=>j.target===shop.id);
  const runner=s.people.find(r=>r.id===job.person);
  assert.equal(runner?.action,'collect');
  assert.equal(s.people.filter(r=>r.action==='collect' && !r.job && !r.stockRun && !r.operation).length,1,'one pickup per repair');
  assert(s.people.some(r=>r.job===house.id),'other workers can build');
  const tools=s.materials.tools;
  runner.needs.hunger=4;
  tick(s,.1);
  assert.equal(runner.action,'eat');
  advanceUntil(s,()=>job.partsPaid,{seconds:30,message:'another resident takes over the parts run'});
  assert.notEqual(job.person,runner.id);
  assert.equal(s.materials.tools,tools-1);
}

for(const priority of [false,true]){
  const {s,sites:[far,near]}=setup({buildings:[
    {key:'shed',x:47,z:4,built:false},{key:'shed',x:36,z:-8,built:false}
  ]});
  sendAwayFromStock(s);
  far.delivered=requiredLoads(far)-1;
  near.delivered=requiredLoads(near);
  if(priority)prioritize(s,far.id);
  tick(s,.1);
  assert.equal(s.people[0].job,priority?far.id:near.id,'priority wins, otherwise prefer the closer equal job');
  assert.equal(s.people.filter(r=>r.job===far.id).length,1,'one runner for the final load');
  advanceUntil(s,()=>s.people.some(r=>r.cargo && r.job===far.id),{seconds:20,message:'pick up last load'});
  advance(s,{seconds:2});
  assert.equal(s.people.filter(r=>r.job===far.id).length,1,'incoming materials are already spoken for');
  advanceUntil(s,()=>far.work>0,{seconds:120,message:'assemble after the last delivery'});
}
console.log('PASS one runner per pickup, handoff during a meal, local construction and explicit priorities');

for(const fast of [false,true]){
  const {s,sys,sites:[shop]}=setup({buildings:['workshop'],materials:{planks:2},grid:false});
  s.nextFoodCheck=1e5;
  const frames=s.materials.frames;
  assert.equal(queueProduction(s,shop.id,'frames'),'');
  const op=s.operations[0];
  function second(){
    for(let i=0;i<10;i++)tick(s,.1,fast ? (i===0?1:0) : .1);
  }
  for(let t=0;t<80;t++)second();
  assert.equal(op.work,0,'an idle node cannot power the first tick for free');
  assert.equal(sys.nodes[shop.id].demand,0,'waiting machines draw no daytime power');
  assert.equal(buildingOperatingStatus(s,shop).reason,'Waiting for power');
  assert(!s.people.some(r=>r.operation===op.id));
  sys.grid.enabled=true;
  for(let t=0;t<120 && op.work<2;t++)second();
  const progress=op.work;
  assert(progress>0 && op.inputsDelivered);
  sys.grid.enabled=false;
  for(let t=0;t<40;t++)second();
  assert.equal(op.work,progress);
  assert(!s.people.some(r=>r.operation===op.id),'an outage releases the worker');
  sys.grid.enabled=true;
  for(let t=0;t<180 && !op.done;t++)second();
  assert(op.done);
  assert.equal(s.materials.planks,0);
  assert.equal(s.materials.frames,frames+1);
}
{
  const {s,sites:[shop]}=setup({buildings:['workshop'],materials:{planks:2}});
  s.nextFoodCheck=1e5;
  assert.equal(queueProduction(s,shop.id,'frames'),'');
  s.wood+=storageCapacity(s)-storedMaterials(s);
  const op=s.operations[0];
  advance(s,{seconds:100});
  assert.equal(op.status,'Storage full');
  assert.equal(op.work,0);
  assert(!s.people.some(r=>r.operation===op.id));
  s.wood-=5;
  advanceUntil(s,()=>op.done,{seconds:180,message:'resume with room for output'});
}
console.log('PASS interrupted production pauses and resumes after outages and full stores');

{
  const {s}=setup({time:11*HOUR,buildings:['solar-dryer','seed-house'],materials:{food:8,meals:0,pumpkin:5}});
  foodPolicy(s).automatic=false; // Keep uncookable pumpkin out of automatic surplus sales.
  s.people[0].needs.hunger=4;
  tick(s,.1);
  assert.equal(s.people[0].action,'eat');
  assert.equal(s.materials.food,8,'do not reserve dinner for drying');
  assert.equal(s.materials.pumpkin,5,'the seed house respects the cooking reserve');
  assert(!s.operations?.some(op=>op.recipe==='dry_produce' || op.recipe==='save_pumpkin'));
}

{
  const {s,sites:[plot,kitchen]}=setup({time:11*HOUR,buildings:['quintal','camp-kitchen'],
    materials:{food:0,meals:0,cowpea_seed:2,greens:8,logs:2}});
  const hungry=s.people[0];
  hungry.needs.hunger=4;
  tick(s,.1);
  const plants=s.operations.find(op=>op.site===plot.id);
  const cook=s.operations.find(op=>op.site===kitchen.id);
  assert(plants && cook);
  assert(s.people.some(r=>r.operation===cook.id));
  assert(!s.people.some(r=>r.operation===plants.id),'a long growing cycle cannot feed anyone tonight');
  advanceUntil(s,()=>hungry.needs.hunger>50,{seconds:240,message:'cook and eat after dusk'});
  assert.equal(plants.work,0);
}

{
  const {s,sites:[garden],sys}=setup({time:11*HOUR,buildings:['garden']});
  sys.nodes[0].water[0]=0;
  s.people[0].needs.hydration=4;
  assert.equal(queueWater(s,-1,garden.id),'');
  assert.equal(queueWater(s,-1,0),'');
  tick(s,.1);
  const [irrigation,drinking]=s.operations;
  assert(s.people.some(r=>r.operation===drinking.id));
  assert(!s.people.some(r=>r.operation===irrigation.id),'thirst does not start an irrigation shift');
  advanceUntil(s,()=>drinking.done,{seconds:220,message:'deliver drinking water after dark'});
  assert(!irrigation.done);
}
console.log('PASS after dark, preserve dinner and meet immediate hunger and thirst');

{
  const {s,sites:[shop]}=setup({buildings:['workshop']});
  shop.condition=69;
  s.nextFoodCheck=1e5;
  advanceUntil(s,()=>s.upkeep?.jobs[0]?.work>5,{seconds:120,message:'start repair'});
  const progress=s.upkeep.jobs[0].work,spent=s.upkeep.used;
  s.time=11*HOUR;
  advance(s,{seconds:10});
  assert.equal(s.upkeep.jobs[0].work,progress,'no overtime for routine maintenance');
  const {state:loaded,reason}=restoreWithReason(save(s));
  assert(loaded,reason);
  assert.equal(loaded.upkeep.used,spent);
  enableFastNavigation(loaded);
  loaded.time=23*HOUR;
  advanceUntil(loaded,()=>loaded.upkeep.jobs[0]?.work>progress,{seconds:120,message:'resume morning repairs'});
  assert.equal(loaded.upkeep.used,0,'no second charge for supplies paid the previous day');
}
console.log('PASS routine repairs pause at dusk and resume after a save without buying parts twice');
