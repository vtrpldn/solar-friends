import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,HOUR,DAY} from './fixtures.mjs';
import {
 PROJECTS,PROCESSES,automaticSales,save,restore,assignHome,moveProject,planField,resizeField,
 queueBedJob,pausePlanting,configureBed,removeProject,storageCapacity,storedMaterials,
 productionBlocker,prepareCamp,arrangeGear,packGear,queueProduction,footprint,route,
 cancelProject,plan,applicants,welcomeHomes
} from '../web/v02/weekend/simulation.js';
import {protectedStock} from '../web/v02/weekend/economy-policies.js';
import {pantryForecast} from '../web/v02/weekend/food-planning.js';
import {foodChange,deliverToStore,eatMeal} from '../web/v02/weekend/food-storage.js';
import {stockJob} from '../web/v02/weekend/stores.js';
import {coolStoredFood} from '../web/v02/weekend/cold-storage.js';
import {kitchenPlan} from '../web/v02/weekend/food-policy.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {syncInfrastructure,infrastructureStep,useWater} from '../web/v02/weekend/infrastructure.js';
import {drinkingLitres} from '../web/v02/weekend/basic-needs.js';
import {villageAlerts} from '../web/v02/weekend/village-alerts.js';
import {survey} from '../web/v02/weekend/ecology.js';
import {netTripPossible} from '../web/v02/weekend/canoe.js';
import {netOpen,pierRow} from '../web/v02/weekend/marine.js';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {planError} from '../web/v02/weekend/village-life.js';
const base={seed:0,zero:true,wood:0,emergencyFood:false};
const api={blocker:productionBlocker,capacity:storageCapacity,stored:storedMaterials};
const site=key=>({key,x:40,z:39});
{
 const {s,sites:[k]}=village({...base,buildings:[site('kitchen')]});
 s.craftOrders=[{recipe:'craft_watering-can',left:1}];
 assert(protectedStock(s,'plumbing',PROCESSES)>=1);
 k.replenish={recipe:'meals',target:12};
 foodChange(s,'meals',48,[{n:12,expires:DAY},{n:36,preserved:true,expires:DAY*10}]);
 s.economyPolicies.sales.meals={enabled:true,above:0,keep:0,daily:0};
 automaticSales(s);
 assert(s.trade.orders.length);
 assert(s.trade.orders.every(o=>o.foodLots.every(l=>l.preserved)));
}
{
 const {s}=village({...base,materials:{meals:20}});
 s.operations=[{phase:'return',recipe:'meals',foodOutput:{meals:[{n:4,expires:DAY*2}]}}];
 assert.equal(pantryForecast(s,1.5).shortfall,0);
 s.operations[0].phase='process';
 assert.equal(pantryForecast(s,1.5).shortfall,3);
}
{
 const {s,sites:[k]}=village({...base,buildings:[site('camp-kitchen')],materials:{logs:1,corn:2,cowpea:2}});
 const next=kitchenPlan(s,k,PROCESSES,api,'camp-kitchen');
 assert(next.recipe,next.reason);
 assert.equal(PROCESSES[next.recipe].input.corn,2);
}
{
 const {s,sites:[a,b],sys}=village({...base,buildings:['kitchen','kitchen']});
 for(const k of [a,b])Object.assign(sys.nodes[k.id],{coldStorage:true,power:1});
 deliverToStore(s,a,PROJECTS,'food',60);
 coolStoredFood(s,1);
 const job=stockJob(s,PROJECTS,s.people[0],()=>0);
 assert.equal(job?.from,a.id);assert.equal(job.to,b.id);
 assert(job.n>0&&job.n<=20);
}
{
 const {s,sites:[p]}=village({...base,buildings:[site('coffee')]});
 p.soilFertility=.69;advance(s,{seconds:.1});
 assert(s.upkeep.jobs.some(j=>j.compost===36));
 assert(restore(save(s)));
}
{
 const {s,sites:[p]}=village({...base,buildings:[site('home-lane')]});
 assert.equal(assignHome(s,'iara',p.id),'');
 assert.match(removeProject(s,p.id,'salvage'),/storage/);
 assert.equal(moveProject(s,p.id,50,50,0),'');
 assert.equal(restore(save(s)).people[0].home,p.id);
}
{
 const {s}=village({...base,camp:'clearing',money:1000});
 assert.equal(planField(s,35,24,[2,2],0,{crops:['corn','cowpea'],rotation:'alternate',irrigation:false,autoBuy:true}),'');
 const p=s.projects.at(-1),b=p.cultivation.beds[0];
 b.stage='prepared';
 assert.equal(queueBedJob(s,p.id,0,'plant'),'');
 pausePlanting(s,p,b);
 assert(b.plantingPaused);
 assert.equal(configureBed(s,p.id,0,{crop:'beans'}),'');
 assert.equal(resizeField(s,p.id,[3,3]),'');
 assert(p.cultivation.beds.every(b=>!b.irrigation&&b.crop!=='greens'));
 assert(p.cultivation.beds.at(-1).rotation);
}
{
 const {s,sites:[k,full,empty],sys}=village({...base,buildings:[site('kitchen'),{key:'water',x:30,z:39},{key:'water',x:44,z:39}]});
 sys.nodes[full.id].water[0]=300;sys.nodes[empty.id].water[0]=0;
 autoConnectUtilities(s,PROJECTS);
 for(let i=0;i<100;i++)infrastructureStep(s,PROJECTS,1,sys);
 assert(sys.nodes[k.id].water[0]>0);
}
{
 const {s,sites:[reed,crop],sys}=village({...base,buildings:[site('wetland'),{key:'garden',x:45,z:39}]});
 sys.nodes[0].water[0]=0;sys.nodes[reed.id].water[2]=20;
 infrastructureStep(s,PROJECTS,60,sys);
 assert.equal(drinkingLitres(s),0);
 assert(useWater(s,crop.id,1,true));
 assert(sys.nodes[reed.id].water[0]<3);
}
{
 const {s,sites:[k],sys}=village({...base,grid:false,materials:{food:23},buildings:[site('kitchen')]});
 sys.nodes[k.id].water[0]=6;
 assert.equal(queueProduction(s,k.id,'meals'),'');
 advance(s,{seconds:60});
 assert(villageAlerts(s).some(a=>a.id==='power'));
}
{
 const {s}=village(base);
 const bridge=addSite(s,'bridge',{x:9,z:19});
 const house=addSite(s,'home-lane',{x:4,z:39});
 assert.match(removeProject(s,bridge.id,'demolish'),/crossing/);
 s.projects=s.projects.filter(p=>p!==bridge);
 assert(!route(s,s.stock,{x:5.5,z:44},true));
 assert.equal(welcomeHomes(s,applicants(s)[0]).length,0);
 assert(assignHome(s,'iara',house.id));
 deliverToStore(s,house,PROJECTS,'meals',4);
 assert(!eatMeal(s,null,true));
 assert.equal(house.stores.meals,4);
}
{
 const {s}=village({...base,seed:42,camp:false,materials:{meals:1}});
 prepareCamp(s);arrangeGear(s);
 advanceUntil(s,()=>!s.unpack,{seconds:300});
 const tank=addSite(s,'water',{x:42,z:38});
 const sys=syncInfrastructure(s,PROJECTS);
 sys.nodes[tank.id].water[0]=10;
 const jug=s.gear.findIndex(g=>g.id==='water');
 const before=sys.nodes[0].water[0];
 assert.equal(packGear(s,jug),'');
 assert.equal(sys.nodes[0].capacity[0],0);
 assert.equal(sys.nodes[tank.id].water[0],10+before);
 s.time=3*HOUR;
 for(const r of s.people)r.needs.hunger=12;
 let peak=0;
 // Stop before wild fruit deliveries add more servings.
 for(let i=0;i<40;i++){
  advance(s,{seconds:1});
  peak=Math.max(peak,s.people.filter(r=>r.needTask?.plated).length);
 }
 assert.equal(peak,1);
 assert.equal(s.people.filter(r=>r.lastMealAt).length,1);
}
{
 const {s,sites:[a,b]}=village({...base,materials:{meals:45},buildings:[site('goat_pasture'),{key:'goat-pasture-empty',x:35,z:39}]});
 a.animalHealth=10;
 assert.equal(removeProject(s,a.id,'demolish'),'');
 advanceUntil(s,()=>s.materials.goats===2,{seconds:2*3200,message:'the fence comes down and the goats are led away'});
 assert.equal(queueProduction(s,b.id,'milk'),'');
 assert(b.animalHealth<=10);
}
{
 const {s}=village({seed:42});
 const hive=addSite(s,'apiary',{x:40,z:39});
 const orchard=addSite(s,'orchard',{x:45,z:39});
 survey(s,PROJECTS,footprint,s.stock);
 assert(hive.forage>0&&orchard.hiveSupport>0);
}
{
 const {s}=village({seed:17});
 applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:32});
 const p=addSite(s,'fishing-pier',{x:16,z:pierRow(16,s.landSeed)});
 s.time=1090;
 assert(netOpen(s.time)&&!netTripPossible(s,p));
 s.time=900;
 assert(netTripPossible(s,p));
}
{
 const {s}=village({...base,money:500000});
 s.deliveryOnly=true;
 assert.equal(plan(s,'home-lane',40,39),'');
 const p=s.projects.at(-1);
 advanceUntil(s,()=>!p.pendingMaterials,{seconds:14000,dt:.5});
 assert.match(cancelProject(s,p.id),/storage/);
 assert(storedMaterials(s)<=storageCapacity(s));
 p.work=PROJECTS[p.key].work*.98;
 assert(planError(s,'mutirao',{site:p.id,day:5,guests:2},PROJECTS));
}
console.log('PASS village systems regression scenarios');
