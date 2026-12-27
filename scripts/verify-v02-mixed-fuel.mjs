import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {PROJECTS,PROCESSES,queueProduction,materialCount,storageCapacity,storedMaterials} from '../web/v02/weekend/simulation.js';
import {forecastBill,designBill,regionalDesign} from '../web/v02/weekend/production-plan.js';
import {runWorkshops} from '../web/v02/weekend/workshop-planner.js';

// One tile load needs 14 fuel. One offcut batch and six stalk batches
// supply exactly that amount, without harvesting or splitting bamboo.
const design=regionalDesign('mata-atlantica'),key='home-cottage';
const bill=designBill(PROJECTS[key],design);
const {s}=village({buildings:['drying-rack','kiln','weaving','warehouse','warehouse'],materials:{
 ...bill,tiles:bill.tiles-8,blanks:8,offcuts:5,stalks:48,fuel:0,bamboo:0,
}});
s.industry={key,design,orders:{},route:'hybrid',active:true};
const forecast=()=>forecastBill(s,bill,PROJECTS,PROCESSES);
const initial=forecast();
const actual={};
while(s.industry.active){
 runWorkshops(s,PROJECTS,PROCESSES,{count:materialCount,room:storageCapacity(s)-storedMaterials(s),
  queue:(s,site,recipe,load)=>queueProduction(s,site,recipe,undefined,load)});
 if(!s.industry.active)break;
 const op=s.operations.find(o=>!o.done);
 assert.ok(op,'a batch can start');
 actual[op.recipe]=(actual[op.recipe]||0)+(op.load||1);
 assert.ok(Object.values(actual).reduce((a,b)=>a+b,0)<=8);
 // Fast-forward processing and hauling, crediting the catalog yield once.
 for(const [id,n] of Object.entries(PROCESSES[op.recipe].output))s.materials[id]+=n*(op.load||1);
 op.done=true;
}
assert.deepEqual(actual,{biomass:1,briquettes:6,tile_load:1});
assert.deepEqual(initial.steps,actual);
assert.deepEqual(initial.missing,{});
