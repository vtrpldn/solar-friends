import assert from 'node:assert/strict';
import {village,advance,advanceUntil} from './fixtures.mjs';
import {PROJECTS,save,restore,enableFastNavigation,queueSanitation,maintainWater} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';

// Two source toilets feed a processor. The source valves stay shut through
// a mid-service reload, then open after the collector has left.
for (const kind of ['biodigester','banana_treatment']) {
  const {s,sys,sites:[first,processor,second]}=village({buildings:['eco_toilet',kind,'eco_toilet']});
  const a=sys.nodes[first.id],b=sys.nodes[second.id];
  a.water[3]=b.water[3]=16;
  sys.account.waterReceived+=32;
  a.maintainSanitation=b.maintainSanitation=false;
  autoConnectUtilities(s,PROJECTS);
  for(const l of sys.links)if(l.kind==='sewage')l.enabled=false;
  maintainWater(s);
  assert(!s.operations?.some(o=>o.water?.service));
  assert.equal(queueSanitation(s,a.id),'');
  a.maintainSanitation=true;
  advanceUntil(s,()=>s.operations.some(o=>o.water?.service&&o.work>0),{seconds:150,dt:1});
  assert.equal(sys.nodes[processor.id].maintainSanitation,undefined);
  // Existing villages saved the old automatic default on the processor.
  sys.nodes[processor.id].maintainSanitation=true;
  const loaded=restore(save(s));
  assert(loaded);
  enableFastNavigation(loaded);
  const net=autoConnectUtilities(loaded,PROJECTS);
  const job=loaded.operations.find(o=>o.site===a.id&&o.water?.service);
  assert(job.work>0);
  assert(queueSanitation(loaded,a.id));
  advanceUntil(loaded,()=>job.done,{seconds:150,dt:1});
  assert.equal(net.account.wasteRemoved,16);
  net.nodes[a.id].maintainSanitation=false;
  net.nodes[a.id].water[3]=16;
  net.account.waterReceived+=16;
  for(const l of net.links)if(l.kind==='sewage'&&[a.id,b.id].includes(l.from))l.enabled=true;
  advance(loaded,{seconds:1600,dt:1});
  assert(!loaded.operations.some(o=>o.site===processor.id && o.water?.service));
  assert.equal(net.account.wasteRemoved,16,'only the requested collection removed waste');
  assert(net.account.waterLost>=32-1e-8,'both toilet loads were treated on site');
  if(kind==='biodigester'){
    const {digesting}=net.nodes[processor.id];
    assert(net.biogas>0&&digesting>20,'gas comes off over weeks');
    assert(net.biogas<digesting*.005*.1,'most of the gas is still to come');
  }
  assert(restore(save(loaded)));
}
