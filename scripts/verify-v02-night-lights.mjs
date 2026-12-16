import assert from 'node:assert/strict';
import {village,HOUR} from './fixtures.mjs';
import {PROJECTS} from '../web/v02/weekend/simulation.js';
import {sunlightAt} from '../web/v02/weekend/sunlight.js';
import {infrastructureStep, POWER_LOAD, PORCH_KW, switchBuilding} from '../web/v02/weekend/infrastructure.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {createAsset,compactModel,disposeModel} from '../web/v02/library/catalog.js';
import {prepareHouseLighting} from '../web/v02/weekend/house-lighting.js';

const kinds=new Set();
for(const [key,def] of Object.entries(PROJECTS)){
  if(!POWER_LOAD[def.kind] || def.kind==='water-pump')continue;
  const root=compactModel(createAsset(def.asset));
  const lights=prepareHouseLighting(root);
  assert(lights.spill && lights.panes.length,key+' has a physical source');
  kinds.add(def.kind);
  disposeModel(root);
}
assert(kinds.has('community-hall') && kinds.has('reading-room'));

const {s,sites:[home]}=village({buildings:['house','streetlight','community-hall','reading-room']});
const sys=autoConnectUtilities(s,PROJECTS);
const nodes=Object.values(sys.nodes).filter(n=>n.id>0);
const hour=h=>{
  s.time=(h+24-9)*HOUR;
  infrastructureStep(s,PROJECTS,.1,sys);
  return sunlightAt(s.time).lamps;
};
for(const h of [7,9,12,16,17]){
  assert.equal(hour(h),0);
  assert(nodes.every(n=>!n.demand),'lights off in daylight');
}
const twilight=hour(17.75);
assert(twilight>0 && twilight<1);
assert(Math.abs(hour(6.25)-twilight)<1e-10);
assert.equal(hour(22),1);
assert(nodes.every(n=>n.power && n.demand===POWER_LOAD[n.kind]),'meter all illuminated building types');
sys.grid.enabled=false;
hour(23);
assert(nodes.every(n=>!n.power),'no free light during a blackout');
sys.grid.enabled=true;
for(const r of s.people.slice(0,2))r.home=home.id;
const sleep=r=>Object.assign(r,{restSite:home.id,tentPhase:'inside',sleepUntil:s.time+1000});
sleep(s.people[0]);
hour(23);
assert.equal(sys.nodes[home.id].demand,POWER_LOAD.home);
sleep(s.people[1]);
hour(23);
assert.equal(sys.nodes[home.id].demand,PORCH_KW);
switchBuilding(sys,home.id);
hour(23);
assert.equal(sys.nodes[home.id].demand,0);
assert.equal(sys.nodes[home.id].power,0);
console.log('PASS nighttime fixtures, twilight, community power, outages and sleeping households');
