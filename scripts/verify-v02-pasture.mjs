import assert from 'node:assert/strict';
import {village,advanceUntil,DAY} from './fixtures.mjs';
import {save,restore,enableFastNavigation,PROJECTS,PROCESSES,MATERIALS,materialCount} from '../web/v02/weekend/simulation.js';
import {animalStep,ensureAnimalCare,setGrazing,pastureStatus,PASTURE_CAPACITY,MANURE_CAPACITY} from '../web/v02/weekend/animal-care.js';
import {upkeepStep,serviceParts,performUpkeep,animalCareError,queueAnimalCare} from '../web/v02/weekend/asset-upkeep.js';
import {inventoryOwnership} from '../web/v02/weekend/economy-inventory.js';
import {workNeed} from '../web/v02/weekend/autonomous-work.js';

const goats='goat_pasture';
function pen(fodder=3,water=16){
 const {s,sites:[p],sys}=village({buildings:[goats],materials:{fodder}});
 const node=sys.nodes[p.id];
 node.water[0]=water;
 return {s,p,node,a:ensureAnimalCare(s,p,goats)};
}
const careJob=s=>s.upkeep.jobs.find(j=>j.care&&!j.done);
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} should equal ${b}`);

// Changing the plan before pickup reprices the job. Once picked up, that
// exact ration is reserved even if the player rests the paddock and reloads.
{
 const {s,p,a}=pen(2);
 assert.equal(pastureStatus(s,p).grazing,false);
 assert.equal(queueAnimalCare(s,p,goats),'');
 assert.equal(serviceParts(careJob(s)).fodder,3);
 assert.match(queueAnimalCare(s,p,goats),/already/);
 assert.equal(setGrazing(s,p,true),'');
 assert.equal(serviceParts(careJob(s)).fodder,2);
 advanceUntil(s,()=>careJob(s)?.partsPaid,{seconds:300,message:'resident picks up two kilograms'});
 assert.equal(s.materials.fodder,0);
 assert.equal(inventoryOwnership(s,PROJECTS,PROCESSES,MATERIALS).rows.fodder.processing,2);
 assert.equal(a.grassKg,PASTURE_CAPACITY);
 assert.equal(setGrazing(s,p,false),'');
 assert.equal(pastureStatus(s,p).fodderKg,2);
 const loaded=restore(save(s));
 assert(loaded);
 enableFastNavigation(loaded);
 const site=loaded.projects.find(q=>q.id===p.id);
 assert.equal(serviceParts(careJob(loaded)).fodder,2);
 advanceUntil(loaded,()=>site.animalCare.feed>0,{seconds:300,message:'resident completes grazing ration'});
 assert(loaded.upkeep.jobs.some(j=>j.care&&j.done&&j.waterPaid));
 assert.equal(site.animalCare.grassKg,PASTURE_CAPACITY-1);
 assert.equal(site.animalCare.feed,3);
 assert.equal(site.animalCare.water,16);
 assert.equal(pastureStatus(loaded,site).fodderKg,3);
 assert(restore(save(loaded)));
}

// A player may request a second ration in advance. Empty and unfinished
// buildings, duplicate jobs, sandbox and full troughs cannot take orders.
{
 const {s,p,a}=pen();
 a.feed=3;a.water=16;
 upkeepStep(s,PROJECTS,0);
 assert(!careJob(s));
 assert.equal(queueAnimalCare(s,p,goats),'');
 advanceUntil(s,()=>a.feed>3,{seconds:300,message:'early stored-feed refill'});
 assert(a.feed<=6&&a.water>16&&a.water<=32);
 assert.equal(a.grassKg,PASTURE_CAPACITY);
 assert.match(animalCareError(s,p,goats),/room/);
 assert(restore(save(s)));
 for(const options of [{buildings:['goat-pasture-empty']},{buildings:[{key:goats,built:false}]},{buildings:[goats],sandbox:true}]){
  const {s,sites:[p]}=village(options);
  assert(queueAnimalCare(s,p,goats));
  assert(setGrazing(s,p,true));
 }
}

// With too little grass, residents automatically give the full dry ration.
{
 const {s,p,a}=pen();
 a.grassKg=.1;
 setGrazing(s,p,true);
 advanceUntil(s,()=>a.feed>0,{seconds:300,message:'full ration on depleted grass'});
 assert.equal(a.feed,3);
 assert.equal(s.materials.fodder,0);
 assert(a.grassKg>=.1);
 assert(restore(save(s)));
}

// No grass-only rations and no feed or grass spent before water is available.
{
 const {s,p,a,node}=pen(1,0);
 assert.equal(setGrazing(s,p,true),'');
 a.grassKg=.98;
 upkeepStep(s,PROJECTS,0);
 assert.equal(serviceParts(careJob(s)).fodder,3);
 const attempt=()=>performUpkeep(s,s.people[0],1,()=>assert.fail('walking for missing supplies'),null,MATERIALS);
 assert.equal(attempt(),false);
 assert.match(careJob(s).status,/drinking water/);
 s.time+=DAY/2;
 upkeepStep(s,PROJECTS,DAY/2);
 const grown=a.grassKg;
 assert(grown>=1&&grown<1.05);
 assert.equal(serviceParts(careJob(s)).fodder,2);
 node.water[0]=16;
 assert.equal(attempt(),false);
 assert.match(careJob(s).status,/fodder/);
 assert.equal(a.grassKg,grown);
 assert.equal(a.manureKg,0);
 assert.equal(s.materials.fodder,1);
 assert.equal(node.water[0],16);
}

// A reserve of two rations counts only whole kilograms of usable grass.
{
 const {s,p,a}=pen(4);
 const need=()=>workNeed(s,{input:{},output:{fodder:1}},PROCESSES,PROJECTS,materialCount,2);
 assert(need()<1&&need()!==null);
 setGrazing(s,p,true);
 assert.equal(need(),null);
 a.grassKg=1.9;
 assert.equal(need(),4/5);
 queueAnimalCare(s,p,goats);
 careJob(s).partsPaid=true;
 assert.equal(need(),4/6);
}

// Rain-fed growth and manure are deterministic across normal and batched
// ticks. Resting, dry, hot-season and cool-season paddocks differ.
{
 function day(dt,grazing,moisture,rain,time=0){
  const {s,p,a}=pen();
  setGrazing(s,p,grazing);
  p.soilMoisture=moisture;
  a.feed=3;a.water=16;a.grassKg=.8;
  s.time=time;s.weather={rainMmPerHour:rain};
  for(let i=0;i<DAY/dt;i++){s.time+=dt;animalStep(s,p,goats,dt);}
  assert.equal(a.manureKg,1);
  return a.grassKg;
 }
 const grazed=day(1,true,.75,0);
 close(grazed,.865);
 close(day(.1,true,.75,0),grazed);
 close(day(1,false,.75,0)-.8,2*(grazed-.8));
 assert(day(1,true,.75,0,230*DAY)<grazed);
 assert.equal(day(1,true,0,0),.8);
 assert(day(1,true,0,.5)>.8);
 close(day(1,true,0,.5),day(.1,true,0,.5));
}

for(const [kind,feed,water,produced]of [[goats,3,8,.5],['coop',1,1/3,.1]]){
 const {s,sites:[p]}=village({buildings:[kind]});
 const a=ensureAnimalCare(s,p,kind),scraps=s.materials.scraps;
 a.feed=feed;a.water=water;
 s.time+=DAY;animalStep(s,p,kind,DAY);
 close(a.manureKg,produced);
 s.time+=DAY;animalStep(s,p,kind,DAY);
 close(a.manureKg,produced);
 a.feed=feed;a.water=water;a.manureKg=MANURE_CAPACITY-.01;
 s.time+=DAY;animalStep(s,p,kind,DAY);
 assert.equal(a.manureKg,MANURE_CAPACITY);
 assert.equal(s.materials.scraps,scraps);
}

{
 const {s,p}=pen();
 setGrazing(s,p,true);
 queueAnimalCare(s,p,goats);
 const serialized=save(s);
 assert(restore(serialized));
 for(const invalid of [{manureKg:-1},{manureKg:13},{grassKg:0},{grassKg:5},{grazing:'true'}]){
  const data=JSON.parse(serialized);
  Object.assign(data.projects.find(q=>q.id===p.id).animalCare,invalid);
  assert.equal(restore(JSON.stringify(data)),null);
 }
 s.upkeep.jobs.push({...careJob(s)});
 assert.equal(restore(save(s)),null);
}
console.log('PASS pasture recovery, manual refills, full ration accounting, resident care, manure and save validation');
