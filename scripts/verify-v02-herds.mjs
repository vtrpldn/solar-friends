import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY} from './fixtures.mjs';
import {PROJECTS,PROCESSES,MATERIALS,save,restoreWithReason,enableFastNavigation,addAnimals,removeAnimals} from '../web/v02/weekend/simulation.js';
import {animalStep,animalAvailable,collectable,ensureAnimalCare,headCount,rationFor,raisingDays,raisingStage,goatsInMilk,daysToKids,MILK_YEAR} from '../web/v02/weekend/animal-care.js';
import {hatchChicks,hatchError,herdStep,setRanging,cancelGrowth,fruitInRange,CLUTCH,raiseKids} from '../web/v02/weekend/herds.js';
import {queueAnimalCare,serviceParts} from '../web/v02/weekend/asset-upkeep.js';
import {removalYield} from '../web/v02/weekend/building-lifecycle.js';
import {inventoryOwnership} from '../web/v02/weekend/economy-inventory.js';
import {farmAlerts} from '../web/v02/weekend/farm-alerts.js';

const close=(a,b,why)=>assert(Math.abs(a-b)<1e-8,`${why}: ${a} should equal ${b}`);
const reload=s=>{
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  return state;
};
function pen(kind,materials={}){
  const {s,sites:[p],sys}=village({buildings:[kind],emergencyFood:false,materials});
  const a=ensureAnimalCare(s,p,kind);
  return {s,p,a,node:sys.nodes[p.id]};
}

for(const [kind,id,n,product] of [['coop','hens',3,'eggs'],['goat_pasture','goats',2,'milk']]){
  const {s,p,a,node}=pen(kind,{[id]:n,fodder:24});
  const small=rationFor(p,kind);
  assert.equal(addAnimals(s,p),'');
  assert.equal(s.materials[id],0,'the animals leave the stores');
  assert.equal(headCount(p,kind),2*n);
  assert.match(addAnimals(s,p),/full/);
  const big=rationFor(p,kind);
  for(const key of ['fodder','water','dailyOutput','batch','manurePerDay'])close(big[key],2*small[key],key);
  assert.equal(inventoryOwnership(s,PROJECTS,PROCESSES,MATERIALS).rows[id].installed,2*n);
  assert.equal(removalYield(p,PROJECTS,PROCESSES,'salvage').recovered[id],2*n,'every animal is recovered');

  // Residents bring the larger ration and it feeds the herd for the usual time.
  node.water[0]=node.capacity[0];
  assert.equal(queueAnimalCare(s,p,kind),'');
  assert.equal(serviceParts(s.upkeep.jobs.at(-1)).fodder,big.fodder);
  advanceUntil(s,()=>a.feed>0,{seconds:600,message:'feed the full pen'});
  assert(a.feed>big.fodder*.99&&a.water>big.water*.99);
  const loaded=reload(s);
  assert.equal(headCount(loaded.projects.find(q=>q.id===p.id),kind),2*n);
  const made=a.produced,start=s.time;
  while(s.time<start+small.days*DAY-1e-6){s.time+=DAY/24;animalStep(s,p,kind,DAY/24);}
  assert(a.produced-made>small.batch*1.8,product+' doubles with the herd');

  assert.equal(removeAnimals(s,p),'');
  assert.equal(s.materials[id],n);
  assert.match(removeAnimals(s,p),/at least/);
  reload(s);
}

// Goats moved out keep their condition when they come back.
{
  const {s,p}=pen('goat_pasture',{goats:2});
  addAnimals(s,p);
  p.animalHealth=60;
  removeAnimals(s,p);
  assert.equal(s.displacedGoats.length,1);
  p.animalHealth=100;
  addAnimals(s,p);
  assert.equal(p.animalHealth,80);
}

// Without stock the pen orders animals once and they move in on arrival.
{
  const {s,p,a}=pen('coop');
  s.deliveryOnly=true;
  const money=s.money;
  assert.equal(addAnimals(s,p),'');
  assert(a.joining&&s.delivery?.material==='hens'&&s.money<money);
  assert.match(addAnimals(s,p),/order/);
  const waiting=reload(s),coop=waiting.projects.find(q=>q.id===p.id);
  advanceUntil(waiting,()=>headCount(coop,'coop')===6,{seconds:DAY,message:'hens arrive'});
  assert.equal(coop.animalCare.joining,undefined);
  assert.equal(waiting.materials.hens,0);
  assert.equal(cancelGrowth(p),'');
  assert.match(cancelGrowth(p),/Nothing/);
  const poor=pen('coop');
  poor.s.money=10;
  assert.match(addAnimals(poor.s,poor.p),/Needs R\$/);
  assert.equal(poor.a.joining,undefined);
}

// A clutch is six eggs left in the nest; neglect delays the chicks.
{
  const {s,p,a}=pen('coop');
  const api={count:()=>0,change:()=>assert.fail('no stock moves'),say:()=>{}};
  p.animalHealth=50;
  assert.match(hatchError(s,p),/health/);
  p.animalHealth=100;
  assert.equal(hatchChicks(s,p),'');
  function day(fed=true){
    if(fed){a.feed=2;a.water=4;}else a.feed=a.water=0;
    s.time+=DAY;
    animalStep(s,p,'coop',DAY);
    herdStep(s,PROJECTS,DAY,[p],api);
  }
  day();
  assert.equal(animalAvailable(p),2);
  assert.equal(collectable(p),0,'residents leave the clutch alone');
  for(let i=0;i<3;i++)day();
  assert.equal(animalAvailable(p),0);
  const whole=raisingDays('coop');
  assert.equal(a.brood.left,whole);
  assert.equal(raisingStage(p,'coop'),'unborn');
  assert.equal(a.collected,0,'the clutch never reached the stores');
  close(rationFor(p,'coop').dailyOutput,4/3,'one hen in three is sitting');
  day(false);
  assert(a.brood.left>whole-1);
  reload(s);
  for(let i=0;i<30;i++)day();
  assert.equal(raisingStage(p,'coop'),'nursing');
  close(rationFor(p,'coop').feedPerDay,.5,'chicks eat too');
  for(let i=0;i<60;i++)day();
  assert.equal(raisingStage(p,'coop'),'growing');
  close(rationFor(p,'coop').dailyOutput,2,'their mother lays again');
  assert(a.brood.left>50,'pullets take five months to lay');
  for(let i=0;i<whole&&a.brood;i++)day();
  assert.equal(headCount(p,'coop'),6);
  reload(s);
}
// Each goat gives milk for ten months a year. Kids grow for over a year.
{
  const {s,p,a}=pen('goat_pasture');
  const api={count:()=>0,change:()=>{},say:()=>{}};
  const low=rationFor(p,'goat_pasture').dailyOutput;
  let dry=0,milk=0;
  const day=()=>{a.feed=6;a.water=32;s.time+=DAY;animalStep(s,p,'goat_pasture',DAY);herdStep(s,PROJECTS,DAY,[p],api);};
  for(let i=0;i<MILK_YEAR;i++){
    if(goatsInMilk(a)<2)dry++;
    milk+=rationFor(p,'goat_pasture').dailyOutput;
    day();
  }
  assert(Math.abs(dry-120)<=2,'two rests of two months, got '+dry);
  assert(Math.abs(milk-2*2*305)<=6);
  assert.equal(low,4);
  assert.equal(raiseKids(s,p),'');
  const wait=daysToKids(a);
  close(a.brood.left,wait+raisingDays('goat_pasture'),'wait for the birth, then raise them');
  assert(raiseKids(s,p));
  reload(s);
  let days=0;
  while(a.brood&&days<800){day();days++;}
  assert(days>=395&&days<=395+184,'kids took '+days);
  assert.equal(headCount(p,'goat_pasture'),4);
  reload(s);
}
// The real village saves the clutch without outside help.
{
  const {s,p}=pen('coop',{fodder:12});
  hatchChicks(s,p);
  advanceUntil(s,()=>p.animalCare.brood,{seconds:6*DAY,message:'residents leave eight eggs for the hen'});
  assert.equal(s.materials.eggs||0,0);
}

// Ranging trades eggs and manure for feed and fertile fruit plantings.
{
  const {s,sites:[p,near,far]}=village({buildings:['coop',{key:'orchard',x:40,z:30},{key:'orchard',x:60,z:60}]});
  Object.assign(p,{x:36,z:30});
  const a=ensureAnimalCare(s,p,'coop'),base=rationFor(p,'coop');
  assert.equal(setRanging(s,p,true),'');
  const free=rationFor(p,'coop');
  assert(free.feedPerDay<base.feedPerDay&&free.dailyOutput<base.dailyOutput&&free.manurePerDay<base.manurePerDay);
  assert.deepEqual(fruitInRange(s,p,PROJECTS),[near]);
  near.soilFertility=far.soilFertility=.5;
  a.feed=1;a.water=2;
  const api={say:()=>{}};
  const twin=structuredClone(s);
  herdStep(s,PROJECTS,10,s.projects,api);
  for(let i=0;i<100;i++)herdStep(twin,PROJECTS,.1,twin.projects,api);
  assert(near.soilFertility>.5);
  assert.equal(far.soilFertility,.5);
  close(twin.projects.find(q=>q.id===near.id).soilFertility,near.soilFertility,'same soil at both step sizes');
  reload(s);
  assert.equal(setRanging(s,p,false),'');
  assert.deepEqual(rationFor(p,'coop'),base);
}

// Alerts ask for the ration the larger herd needs.
{
  const {s,p,node}=pen('goat_pasture',{goats:2,fodder:4});
  addAnimals(s,p);
  node.water[0]=40;
  assert.match(farmAlerts(s)[0].detail,/6 kg of fodder/);
}
for(const change of [{herd:3},{joining:'yes'},{brood:{left:-1}},{brood:{left:5},herd:2},{ranging:false}]){
  const {s,p}=pen('coop');
  Object.assign(p.animalCare,change);
  assert.equal(restoreWithReason(save(s)).reason,'animal care',JSON.stringify(change));
}
{
  const {s,sites:[p]}=village({sandbox:true,buildings:['coop']});
  assert.match(addAnimals(s,p),/unlimited/);
}
console.log('PASS larger herds, orders, moving out, clutches, ranging hens, alerts and saves');
