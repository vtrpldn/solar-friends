import assert from 'node:assert/strict';
import {village,HOUR} from './fixtures.mjs';
import {PROJECTS,save,restore} from '../web/v02/weekend/simulation.js';
import {weatherAt} from '../web/v02/weekend/weather.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {infrastructureStep,useWater} from '../web/v02/weekend/infrastructure.js';

const {s,sys,sites:[far,near,coop]}=village({buildings:['water','well','coop']});
s.weather={...weatherAt(s),rainMmPerHour:0};
const [a,b,c]=[far,near,coop].map(p=>sys.nodes[p.id]);
sys.nodes[0].water[0]=100;
a.water[0]=b.water[0]=50;
sys.account.waterReceived=200;
const route=(state,id)=>autoConnectUtilities(state,PROJECTS).links.find(l=>l.kind==='fresh' && l.to===id);
const step=state=>{
  infrastructureStep(state,PROJECTS,HOUR,autoConnectUtilities(state,PROJECTS));
  const {nodes,account}=state.infrastructure;
  assert.equal([0,a.id,b.id,c.id].reduce((sum,id)=>sum+nodes[id].water[0],account.waterUsed),account.waterReceived);
};
route(s,a.id).enabled=false; // Isolate the two stores.
step(s);
assert.equal(c.water[0],0,'both stores are protected');
a.water[0]+=12;
sys.account.waterReceived+=12;
const loaded=restore(save(s));
assert(loaded);
for(const state of [s,loaded]){
  step(state);
  const nodes=state.infrastructure.nodes;
  assert.deepEqual([a,b,c].map(n=>nodes[n.id].water[0]),[56,50,6]);
  assert.equal(route(state,c.id).from,a.id);
  assert.equal(route(state,a.id).enabled,false);
}

// Closing the surplus pipe is deliberate. Do not draw protected stock instead.
assert(useWater(s,c.id,6));
route(s,c.id).enabled=false;
const disconnected=restore(save(s));
assert(disconnected);
step(disconnected);
assert.equal(disconnected.infrastructure.nodes[c.id].water[0],0);
route(disconnected,c.id).enabled=true;
step(disconnected);
assert.deepEqual([a,b,c].map(n=>disconnected.infrastructure.nodes[n.id].water[0]),[50,50,6]);
assert(useWater(disconnected,c.id,6));
step(disconnected);
assert.equal(disconnected.infrastructure.nodes[c.id].water[0],0);
disconnected.infrastructure.nodes[b.id].maintainFresh=false;
step(disconnected);
assert.deepEqual([a,b,c].map(n=>disconnected.infrastructure.nodes[n.id].water[0]),[50,44,6]);
