import assert from 'node:assert/strict';
import {village,addSite,advanceUntil,DAY} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {PROJECTS,PROCESSES,MATERIALS,storageCapacity,storedMaterials,queueProduction,removeProject,cancelProject,releaseCraft,save,restoreWithReason,enableFastNavigation,tick} from '../web/v02/weekend/simulation.js';
import {foodStorageStep} from '../web/v02/weekend/food-storage.js';
import {TIDE_PERIOD} from '../web/v02/weekend/coast-layout.js';
import {pierRow,fishStock} from '../web/v02/weekend/marine.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';

let {s}=village({seed:17,camp:'shade',emergencyFood:false,grid:false});
applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:32});
ensureNaturalLand(s,PROJECTS);
const [line,net]=[30,42].map(x=>addSite(s,'fishing-pier',{x,z:pierRow(x,s.landSeed)}).id);
autoConnectUtilities(s,PROJECTS);
s.foodReserveDays=0;
const job=site=>s.operations.find(o=>o.site===site);
function reload(){
  const before=fishStock(s);
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  s=state;
  enableFastNavigation(s);
  assert.deepEqual(fishStock(s),before);
}
const start=Math.acos(1-2*.76)*TIDE_PERIOD/(2*Math.PI);
s.time=start-1;
const {capacity}=fishStock(s);
s.fishery={kg:capacity-.001,at:s.time-10};
assert.equal(fishStock(s).stock,capacity,'recovery caps at the shared inlet capacity');
s.fishery={kg:0,at:s.time};
assert.match(queueProduction(s,line,'line_fish'),/recover/);
s.fishery.kg=6.99;
assert.equal(queueProduction(s,net,'tide_net'),'');
assert.match(queueProduction(s,line,'line_fish'),/recover/);
assert(cancelProject(s,net));
assert(removeProject(s,net,'demolish'));
assert(releaseCraft(s,job(net).id));
assert.equal(fishStock(s).reserved,5);
s.fishery.kg=7;
assert.equal(queueProduction(s,line,'line_fish'),'');
assert.equal(fishStock(s).available,0);
reload();
let stalled;
let caught=0,delivered=0,both=false;
for(let i=0;i<1800 && delivered<7;i++){
  const prev=fishStock(s), food=s.materials.food, time=s.time;
  const active=[line,net].filter(id=>!job(id).done);
  const fishing=active.filter(id=>job(id).phase!=='return');
  tick(s,.5);
  const landed=fishing.filter(id=>job(id).phase==='return').reduce((n,id)=>n+(id===line?2:5),0);
  const stored=active.filter(id=>job(id).done);
  caught+=landed;
  const now=fishStock(s);
  assert(Math.abs(now.stock-(Math.min(prev.capacity,prev.stock+prev.daily*(s.time-time)/DAY)-landed))<1e-8);
  assert.equal(now.reserved,7-caught);
  if(!both && s.people.filter(r=>r.canoe&&!r.canoe.leisure).length===2){both=true;reload();}
  if(landed)reload();
  if(!stalled && job(line).haulRemaining && !job(line).done)stalled=save(s);
  if(stored.length){
    const kg=stored.reduce((n,id)=>n+(id===line?2:5),0);
    assert.equal(s.materials.food-food,kg);
    for(const id of stored)assert(s.log.some(t=>t.startsWith((id===line?'Line fishing':'High-tide net')+': supplies delivered')));
    delivered+=kg;
  }
}
assert(both);
assert.equal(caught,7);
assert.equal(delivered,7);
reload();

// Fork the walk home. Fill the stores before arrival and let the catch expire.
s=restoreWithReason(stalled).state;
enableFastNavigation(s);
s.materials.stone+=storageCapacity(s)-storedMaterials(s);
advanceUntil(s,()=>job(line).status.startsWith('Storage full'),{seconds:120,dt:.5,message:'blocked catch'});
const expires=job(line).foodOutput.food[0].expires;
s.time=expires;
foodStorageStep(s,PROCESSES,MATERIALS);
assert.equal(job(line).returnItems.food,0);
const before=s.materials.food;
advanceUntil(s,()=>job(line).done,{seconds:240,dt:.5,message:'expired catch'});
assert.equal(s.materials.food,before);
assert(!s.log.some(t=>t.startsWith('Line fishing: supplies delivered')));
assert(s.log.some(t=>/^Line fishing: .*spoiled before delivery/.test(t)));
