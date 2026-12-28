import assert from 'node:assert/strict';
import {createWeekend,chooseCamp,PROJECTS,PROCESSES,tick,queueProduction,productionBlocker,save,restore,enableFastNavigation,materialCount,plan,removeProject,footprint} from '../web/v02/weekend/simulation.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {GATHERING} from '../web/v02/weekend/gathering.js';
import {registerWorld,DEFAULT_SETTINGS} from '../web/v02/weekend/world-settings.js';
import {village,advance} from './fixtures.mjs';
import {FOOD_SERVINGS} from '../web/v02/weekend/food-storage.js';
for(const biome of ['mata-atlantica','cerrado','caatinga']){
 for(const seed of [42,123,918]){
  const s=createWeekend(seed);s.worldSettings={...DEFAULT_SETTINGS,biome};registerWorld(seed,s.worldSettings);chooseCamp(s,'entrance');ensureNaturalLand(s,PROJECTS);
  const patches=s.projects.filter(p=>GATHERING[p.key]);assert(patches.length>=6);
  for(const [key,d]of Object.entries(GATHERING))assert.equal(patches.some(p=>p.key===key),!d.tidal && d.biomes.includes(biome),`${biome}: ${key}`);
  const ids=s.projects.map(p=>p.id);ensureNaturalLand(s,PROJECTS);assert.deepEqual(s.projects.map(p=>p.id),ids,'generation is idempotent');
  assert(restore(save(s)),'generated patches persist');assert(plan(s,'wild-fruit',10,10),'wild patches cannot be built');assert(removeProject(s,patches[0].id,'demolish'),'natural patches cannot be demolished');
 }
}
// Upgrade an established layout without moving or replacing any existing object.
const {s:old}=village({fast:false});ensureNaturalLand(old,PROJECTS);old.projects=old.projects.filter(p=>!GATHERING[p.key]);delete old.gatheringLandVersion;
const originals=JSON.stringify(old.projects);ensureNaturalLand(old,PROJECTS);assert.equal(JSON.stringify(old.projects.filter(p=>!GATHERING[p.key])),originals);assert(old.projects.some(p=>GATHERING[p.key]));
// Complete each job through the ordinary simulation, including multi-load hauling.
for(const [key,d] of Object.entries(GATHERING)){
 if(d.tidal)continue; // verify-v02-tides uses real shoreline beds and their tides.
 let {s}=village({emergencyFood:false});s.naturalLandVersion=s.gatheringLandVersion=1;s.rainSeen=s.rainResolved=true;
 let p={id:s.nextId++,key,x:s.stock.x+4,z:s.stock.z+4,work:1,delivered:0,natural:true};s.projects.push(p);
 // Seedlings only come up beside a standing tree.
 if(d.grove)s.projects.push({id:s.nextId++,key:'wild-jequitiba',x:p.x+1,z:p.z,work:1,delivered:0,natural:true});
 const recipe=`gather-${key}`,resource=Object.keys(d.output)[0],before=materialCount(s,resource);assert.equal(queueProduction(s,p.id,recipe),'');assert(productionBlocker(s,p.id,recipe),'duplicate job prevented');
 let carried=false,reloaded=false;
 for(let i=0;i<20000&&!s.operations[0].done;i++){tick(s,.1);if(s.people.some(r=>r.cargo)){carried=true;if(!reloaded){s=restore(save(s));assert(s,'mid-haul save valid');enableFastNavigation(s);reloaded=true;}}}
 p=s.projects.find(site=>site.id===p.id);assert(s.operations[0].done,`${key} job completes`);assert(carried,`${key} physically carried`);assert.equal(materialCount(s,resource),before+d.output[resource]);assert(restore(save(s)));
 if(d.renew){assert(productionBlocker(s,p.id,recipe).includes('Recovering'));s.time=p.readyAt;assert.equal(productionBlocker(s,p.id,recipe),'');}
 else{p.extracted=d.gatherLimit;assert(productionBlocker(s,p.id,recipe).includes('gathered out'));}
}
console.log('PASS three-biome generation, additive old-save migration, finite gathering, regrowth cooldown, resident labor, physical hauling, duplicate prevention and save/load');

// Additive gathering migration must respect rotated and expanded saved fields.
for(const rotation of [0,1,2,3]){
 const {s}=village({fast:false});ensureNaturalLand(s,PROJECTS);
 const anchor=s.projects.find(p=>GATHERING[p.key]);s.projects=s.projects.filter(p=>!GATHERING[p.key]);delete s.gatheringLandVersion;
 const field={id:s.nextId++,key:'field',x:anchor.x-4,z:anchor.z-4,fieldSize:[8,12],rotation,work:1};s.projects.push(field);
 ensureNaturalLand(s,PROJECTS);const [w,d]=footprint(field);
 for(const p of s.projects.filter(p=>GATHERING[p.key])){const [pw,pd]=footprint(p);assert(!(p.x<field.x+w&&p.x+pw>field.x&&p.z<field.z+d&&p.z+pd>field.z),'new gathering patches cannot overlap a saved field');}
}
console.log('PASS gathering migration preserves expanded and rotated field footprints');
const invalid=JSON.parse(save(old));const patch=invalid.projects.find(p=>GATHERING[p.key]);patch.extracted=-1;assert.equal(restore(JSON.stringify(invalid)),null);
patch.extracted=0;patch.readyAt=Infinity;assert.equal(restore(JSON.stringify(invalid)),null);
console.log('PASS actual mid-haul reload continuation and invalid gathering state rejection');
{
 // Wild food keeps for days and grows back over months: residents fetch what the plan is short
 // of, from the nearest patches, instead of emptying every patch while the kitchen waits.
 const {s}=village({emergencyFood:false,zero:true});
 const shellfish=Object.entries(GATHERING).filter(([,d])=>Object.keys(d.output).some(id=>FOOD_SERVINGS[id])).map(([key])=>key);
 for(let i=0;i<12;i++)s.projects.push({id:s.nextId++,key:shellfish.find(key=>!GATHERING[key].tidal),x:s.stock.x+3+i%4*3,z:s.stock.z+4+Math.floor(i/4)*3,work:1,delivered:0,natural:true});
 const picking=()=>s.operations?.filter(o=>!o.done&&PROCESSES[o.recipe].gathering)||[];
 const days=s.people.length*3*2;
 advance(s,{seconds:120});
 const load=picking().reduce((n,o)=>n+Object.entries(PROCESSES[o.recipe].output).reduce((m,[id,kg])=>m+(FOOD_SERVINGS[id]?kg/FOOD_SERVINGS[id]:0),0),0);
 assert(picking().length>0,'a hungry village picks wild food');
 assert(picking().length<12&&load<=days*2,`no more than the plan needs: ${picking().length} trips, ${load} portions`);
}
