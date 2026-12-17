import assert from 'node:assert/strict';
import {village,advanceUntil,DAY} from './fixtures.mjs';
import {enableFastNavigation,MATERIALS,PROJECTS,PROCESSES,save,restoreWithReason,planMaterials,queueProduction,requiredLoads,plan,placementError} from '../web/v02/weekend/simulation.js';
import {industryStock,localProcesses} from '../web/v02/library/local-industry.js';
import {createBrazilianFacility} from '../web/v02/library/brazilian-models.js';
import {INDUSTRY} from '../web/v02/library/industry-defs.js';
import {recipeBalance} from '../web/v02/weekend/production-accounting.js';
import {productionLoad} from '../web/v02/weekend/production-hauling.js';
import {biologicalStep} from '../web/v02/weekend/biological-production.js';
import {regionalDesign,forecastBill} from '../web/v02/weekend/production-plan.js';

function reload(s){
 const {state,reason}=restoreWithReason(save(s));
 assert(state,reason);
 enableFastNavigation(state);return state;
}
for(const id of Object.keys(INDUSTRY)){
 for(let stage=0;stage<3;stage++)assert(createBrazilianFacility(id,stage).children.length);
 assert(PROJECTS[id]);
}
for(const id of Object.keys(industryStock)){
 assert(MATERIALS[id]);
 assert.equal(productionLoad({[id]:1})[id],1,id);
}
for(const [id,r] of Object.entries(localProcesses)){
 assert(PROJECTS[r.kind]);
 assert(recipeBalance(id,r).lossKg>=0,id);
}
const {s,sites:[yard]}=village({buildings:['adobe-yard'],materials:{wet_adobe:6}});
s.industry={key:'home-family',design:regionalDesign('caatinga'),active:false,route:'local',orders:{sun_adobe:{target:6,season:'Summer',mode:'stock'}}};
const bill=planMaterials(s,'home-family');
assert(bill.adobe_bricks&&!bill.walls);
const f=forecastBill(s,bill,PROJECTS,PROCESSES);
assert(f.steps.sun_adobe&&f.steps.mould&&f.steps.fibres&&f.water>0);
advanceUntil(s,()=>s.operations?.some(o=>o.phase==='growing'),{seconds:500,dt:.25,message:'load adobe'});
const mid=reload(s),op=mid.operations.find(o=>o.site===yard.id);
const remaining=op.growthRemaining;
mid.weather.rainMmPerHour=1;
biologicalStep(mid,10);
assert.equal(op.growthRemaining,remaining);
mid.weather.rainMmPerHour=0;
biologicalStep(mid,DAY*5);
advanceUntil(mid,()=>mid.materials.adobe_bricks===6,{seconds:500,dt:.25,message:'deliver adobe'});
reload(mid);
const {s:t,sites:[bench],sys}=village({buildings:['earthworks'],materials:{sifted:6,fibre:2}});
sys.nodes[bench.id].water[0]=20;
assert.equal(queueProduction(t,bench.id,'mould'),'');
advanceUntil(t,()=>t.operations.some(o=>o.recipe==="mould"&&o.waterPaid),{seconds:250,dt:.25,message:"pay for process water"});
advanceUntil(t,()=>t.materials.wet_adobe===6,{seconds:500,dt:.25,message:'mould and haul'});
assert(t.productionAccounting.batches.mould===1);
reload(t);
const {s:u}=village({sandbox:true});
u.industry={key:'home-family',design:regionalDesign('cerrado'),active:false,route:'buy',orders:{}};
let placed=false;
for(let x=10;x<50&&!placed;x++)for(let z=10;z<50;z++)if(!placementError(u,'home-family',x,z)){
 assert.equal(plan(u,'home-family',x,z),'');placed=true;break;
}
assert(placed);
const house=u.projects.at(-1);
assert(house.billOfMaterials.rammed);
assert.equal(house.delivered,requiredLoads(house));
reload(u);
console.log('Local industry, water, drying, hauling, plans and saves passed.');
