import assert from 'node:assert/strict';
import {PROJECTS,PROCESSES,MATERIALS,queueProduction,save,restore} from '../web/v02/weekend/simulation.js';
import {coolStoredFood,coolingStatus,COLD_STORAGE} from '../web/v02/weekend/cold-storage.js';
import {foodChange,ensureFoodStorage,foodStorageStep,freshLots,deliverToStore} from '../web/v02/weekend/food-storage.js';
import {syncInfrastructure,infrastructureStep} from '../web/v02/weekend/infrastructure.js';
import {putAway} from '../web/v02/weekend/stores.js';
import {village as fixtureVillage,advance,advanceUntil} from './fixtures.mjs';
const state=()=>({time:0,projects:[{id:1,stores:{food:60}}],materials:{food:60,meals:0,eggs:0,milk:0,scraps:0},infrastructure:{nodes:{1:{id:1,coldStorage:true,enabled:true,power:1}}}});
const s=state();ensureFoodStorage(s);s.time=100;coolStoredFood(s,100);
assert.equal(s.foodStorage.lots.food.filter(l=>l.chilled).reduce((n,l)=>n+l.n,0),40,'capacity caps actual stock');
assert.equal(s.foodStorage.lots.food.filter(l=>l.chilled)[0].expires,9675);
assert.equal(s.foodStorage.lots.food.filter(l=>!l.chilled)[0].expires,9600,'excess stays warm');
s.infrastructure.nodes[1].power=0;const before=s.foodStorage.lots.food.map(l=>l.expires);s.time+=100;coolStoredFood(s,100);assert.deepEqual(s.foodStorage.lots.food.map(l=>l.expires),before,'outage does not add life');
s.infrastructure.nodes[1].power=1;s.infrastructure.nodes[1].coolingEnabled=false;assert.equal(coolingStatus(s).capacity,0);
const expired=state();ensureFoodStorage(expired);expired.time=9700;coolStoredFood(expired,10);foodStorageStep(expired,PROCESSES);assert.equal(expired.materials.food,0,'cooling cannot revive expired food');
const dry=state();dry.materials.food=0;dry.projects[0].stores={meals:12};foodChange(dry,'meals',12,freshLots(dry,'meals',12,PROCESSES.preserve_meals).map(l=>({...l,site:1})));dry.time=10;coolStoredFood(dry,10);assert.equal(dry.foodStorage.lots.meals[0].expires,90*3200,'provisions do not consume cooling capacity');
let village=fixtureVillage().s;village.rainSeen=village.rainResolved=true;
const site={id:village.nextId++,key:'kitchen',x:village.stock.x+3,z:village.stock.z+3,rotation:0,work:PROJECTS.kitchen.work,delivered:0};village.projects.push(site);
// Diagnostic fixture supplies, followed by normal resident installation work.
village.materials.cooling=1;village.materials.electrical=1;village.materials.hardware=1;
assert.equal(queueProduction(village,site.id,'cold_storage'),'');assert.equal(village.materials.cooling,0);
advance(village,{seconds:1600,until:()=>site.coldStorage});
assert(site.coldStorage,'resident completes installation without a powered kitchen');
assert(queueProduction(village,site.id,'cold_storage').includes('already'));
assert(restore(save(village)),'upgrade and lots persist');
const sys=syncInfrastructure(village,PROJECTS);sys.grid.enabled=true;
// Isolate power demand with an explicit completed connection to the camp.
sys.links.push({id:sys.nextLink++,kind:'power',from:0,to:site.id,work:30,required:30});
const spentBefore=sys.grid.spent;village.time=0;infrastructureStep(village,PROJECTS,.1);const node=sys.nodes[site.id];
assert(Math.abs(node.demand-COLD_STORAGE.kw)<1e-8,'daytime refrigeration has real demand');
assert(node.power>.99,'grid supplies connected cooler');assert(sys.grid.spent>spentBefore,'imported cooling energy is metered as a cost');
site.coolingEnabled=false;infrastructureStep(village,PROJECTS,.1);assert.equal(node.demand,0,'turning off cooling removes demand in daylight');
const bad=JSON.parse(save(village));bad.projects.find(p=>p.id===site.id).coldStorage='yes';assert.equal(restore(JSON.stringify(bad)),null);
console.log('PASS capacity, outages, no resurrection, preservation exclusion, installation, duplicate prevention, saves and billed power demand');

// A fridge can protect only the batches carried into that particular kitchen.
{
 const {s,sites:[kitchen,house],sys}=fixtureVillage({buildings:['kitchen','house'],zero:true});
 Object.assign(sys.nodes[kitchen.id],{coldStorage:true,power:1});
 foodChange(s,'milk',4);
 putAway(house,PROJECTS,'milk',4);
 deliverToStore(s,kitchen,PROJECTS,'milk',4);
 s.time=100;coolStoredFood(s,100);
 const lots=s.foodStorage.lots.milk;
 assert.deepEqual(lots.map(l=>[l.site,l.n,l.expires,l.chilled]),[[house.id,4,3200,false],[kitchen.id,4,3275,true]]);
 const picked=foodChange(s,'milk',-2,undefined,'shelf pickup',{preferred:kitchen.id});
 assert.deepEqual(picked,[{n:2,expires:3275}],'the actual batch leaves the fridge with no cooling in transit');
 assert.equal(kitchen.stores.milk,2);
 assert.equal(house.stores.milk,4);
 s.time=3200;foodStorageStep(s,PROCESSES);
 assert(!house.stores.milk,'spoilage removes the expired stock from the right building');
 assert.equal(kitchen.stores.milk,2);assert.equal(s.materials.milk,2);
}
{
 const {s,sites:[kitchen,house]}=fixtureVillage({buildings:['kitchen','house'],zero:true,emergencyFood:false});
 kitchen.coldStorage=true;s.foodReserveDays=0;
 deliverToStore(s,house,PROJECTS,'milk',4);
 const carrying=()=>s.people.find(r=>r.stockRun?.picked&&r.stockRun.id==='milk')?.stockRun;
 advanceUntil(s,carrying,{seconds:150,message:'collect milk for cold storage'});
 const job=carrying();
 assert.deepEqual([job.from,job.to,job.lots[0].expires],[house.id,kitchen.id,3200]);
 assert.equal(coolingStatus(s).occupied,0);
 const resumed=restore(save(s));assert(resumed);
 advanceUntil(resumed,()=>resumed.foodStorage.lots.milk.some(l=>l.chilled),{seconds:150,message:'put away milk'});
 assert.equal(resumed.projects.find(p=>p.id===kitchen.id).stores.milk,4);
 assert.equal(coolingStatus(resumed).occupied,8);
 assert(restore(save(resumed)));
}
{
 const {s,sites,sys}=fixtureVillage({buildings:['kitchen','kitchen'],zero:true});
 for(const p of sites)Object.assign(sys.nodes[p.id],{coldStorage:true,power:1});
 deliverToStore(s,sites[0],PROJECTS,'food',48);
 s.time=100;coolStoredFood(s,100);
 assert.equal(coolingStatus(s).occupied,80,'an empty second kitchen cannot cool overflow at the first');
}
console.log('PASS location-specific cooling, collection, handoff, spoilage, reload and independent fridge capacity');
