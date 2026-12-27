import assert from 'node:assert/strict';
import {village,advanceUntil} from './fixtures.mjs';
import {PROJECTS,save,restore,enableFastNavigation,queueSanitation} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';

for (const connected of [false,true]) {
  const {s,sys,sites:[toilet,treatment]}=village({buildings:['eco_toilet','banana_treatment']});
  const n=sys.nodes[toilet.id];
  const load=8;
  n.water[3]=load;
  sys.account.waterReceived+=load;
  autoConnectUtilities(s,PROJECTS);
  const pipe=()=>sys.links.find(l=>l.kind==='sewage' && l.from===n.id);
  pipe().enabled=false;
  assert.equal(queueSanitation(s,n.id),'');
  const job=s.operations.find(o=>o.site===n.id && o.water?.service);
  assert(job);
  advanceUntil(s,()=>job.work>0,{seconds:150,dt:1});
  pipe().enabled=connected; // the drain opens while the collector is at work
  const loaded=restore(save(s));
  assert(loaded);
  enableFastNavigation(loaded);
  const resumed=loaded.operations.find(o=>o.id===job.id);
  assert(queueSanitation(loaded,n.id));
  advanceUntil(loaded,()=>resumed.done,{seconds:120,dt:1});
  const messages=loaded.log.filter(line=>line.includes('serviced the sealed waste tanks'));
  const {wasteRemoved=0,waterLost}=loaded.infrastructure.account;
  const nodes=loaded.infrastructure.nodes;
  assert.equal(nodes[n.id].water[3],0);
  assert.equal(wasteRemoved,connected ? 0 : load);
  assert(Math.abs(wasteRemoved+waterLost+nodes[treatment.id].water[3]-load)<1e-8);
  if(connected)assert(resumed.work<45,'release the collector as soon as treatment drains both tanks');
  assert(!loaded.people.some(r=>r.operation===job.id));
  assert(restore(save(loaded)));
  assert.equal(messages.length,Number(wasteRemoved>0));
}
