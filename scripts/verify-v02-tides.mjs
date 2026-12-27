import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {PROJECTS,route,placementError,campPlacementError,buildingOperatingStatus,queueProduction,
  productionBlocker,materialCount,save,restoreWithReason,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {coastAt,tideAt,shoreZ} from '../web/v02/weekend/coast-layout.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {terraform} from '../web/v02/weekend/terraform.js';

let {s}=village({seed:17,camp:'shade',emergencyFood:false});
applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean'});
ensureNaturalLand(s,PROJECTS);
autoConnectUtilities(s,PROJECTS);

const x=32, coast=32+Math.ceil(shoreZ(0,s.landSeed)/2);
assert(coastAt(x,coast,0,s.landSeed));
assert.equal(route(s,s.stock,{x,z:coast+3}),null,'the sea is not a walking route');
assert.match(campPlacementError(s,x,coast),/beach|tide/i);
for(const key of ['road','bridge','water-pump'])assert.match(placementError(s,key,x,coast),/ocean|beach/i);
assert.match(placementError(s,'field',x,coast-8,null,1,{fieldSize:[8,2]}),/beach/i,'rotated field reaches sand');
assert(!terraform(s,0,(coast+3-32)*2,'raise',4),'no raising the seabed');

const site=s.projects.filter(p=>p.key==='wild-shellfish')
  .sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0].id;
const bed=()=>s.projects.find(p=>p.id===site);
const job=()=>s.operations.find(o=>o.site===site);
const worker=()=>s.people.find(r=>r.operation===job().id);
const reload=()=>{
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  s=state;
  enableFastNavigation(s);
};

// Jump between tidal windows. Residents must still walk, work and carry every load.
const recipe='gather-wild-shellfish';
s.time=6.2*HOUR;
assert.equal(tideAt(s.time).phase,'High tide');
assert.equal(queueProduction(s,site,recipe),'');
assert(productionBlocker(s,site,recipe),'duplicate work blocked');
advance(s,{seconds:10});
assert.equal(buildingOperatingStatus(s,bed()).state,'Queued for low tide');
assert.equal(job().work,0);
assert(!worker(),'a flooded bed holds no worker');

s.time=23*HOUR;
assert(tideAt(s.time).low);
advanceUntil(s,()=>job().work>=10,{seconds:3*HOUR,message:'resident starts gathering on the exposed bed'});
assert.equal(worker().action,'produce');
assert(!coastAt(worker().x,worker().z,1,s.landSeed),'working from dry sand');
const partial=job().work;
s.time=26.8*HOUR+1;
advance(s,{seconds:2});
assert(!tideAt(s.time).low && !worker(),'incoming tide releases the resident');
reload();
assert.equal(job().work,partial,'unfinished work survives the tide and reload');

s.time=48*HOUR;
advanceUntil(s,()=>job().phase==='return',{seconds:3*HOUR,message:'resume shellfish gathering'});
assert(tideAt(s.time).low);
assert.equal(bed().readyAt,s.time+180*DAY);
// Fruit foragers can also deliver while this worker walks. Follow this
// particular lot from harvest to storage and check its delivery tick.
const [{expires,n}]=job().foodOutput.food;
assert.equal(n,4);
const stocked=()=>s.foodStorage.lots.food.find(lot=>lot.expires===expires);
let before=materialCount(s,'food');
s.time=55.8*HOUR;
advance(s,{seconds:1});
assert.equal(tideAt(s.time).phase,'High tide');
assert(worker()?.cargo,'resident carries the catch away at high tide');
assert.equal(materialCount(s,'food'),before,'nothing in storage until delivery');
reload();
assert(!stocked());
advanceUntil(s,()=>{
  if(job().done)return true;
  before=materialCount(s,'food');
},{seconds:2*HOUR,message:'carry shellfish back to stores'});
assert.equal(stocked()?.n,4);
assert(s.log.some(t=>t.startsWith('Gather shellfish: supplies delivered')));
assert.equal(s.fishery,undefined,'the shellfish bed does not draw down pier fish');
assert.equal(materialCount(s,'food'),before+4);
assert.match(productionBlocker(s,site,recipe),/recovering/i);
s.time=bed().readyAt-1;
assert.match(productionBlocker(s,site,recipe),/recovering/i);
s.time=bed().readyAt;
assert.equal(productionBlocker(s,site,recipe),'');
console.log('PASS tide-gated work, interruption, high tide delivery, reload, bed recovery and beach protection');
