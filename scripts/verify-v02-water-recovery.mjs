import assert from 'node:assert/strict';
import {village,HOUR} from './fixtures.mjs';
import {PROJECTS,save,restore} from '../web/v02/weekend/simulation.js';
import {weatherAt} from '../web/v02/weekend/weather.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {infrastructureStep,availableWater,useWater} from '../web/v02/weekend/infrastructure.js';

function step(s) {
  const sys = autoConnectUtilities(s,PROJECTS);
  infrastructureStep(s,PROJECTS,HOUR,sys);
  const {waterReceived,waterLost,waterUsed} = sys.account;
  const stored = Object.values(sys.nodes).reduce((sum,n)=>sum+n.water.reduce((a,b)=>a+b),0);
  assert(Math.abs(stored + waterUsed + waterLost - waterReceived) < 1e-8);
}
for(const extra of [[],[{key:'calcadao',x:10,z:40}]]) {
  const {s,sys,sites:[wet,garden,home]}=village({buildings:[
    {key:'wetland',x:40,z:40},{key:'garden',x:46,z:40},{key:'house',x:52,z:40},...extra
  ]});
  s.weather={...weatherAt(s),rainMmPerHour:0};
  sys.nodes[0].water[0]=1;
  sys.nodes[wet.id].water[0]=16;
  sys.account.waterReceived=17;
  assert.equal(availableWater(sys,sys.nodes[garden.id]),16);
  step(s);
  assert.equal(sys.nodes[garden.id].water[0],0,'an irrigated garden leaves the last litre for the home');
  assert.equal(sys.nodes[home.id].water[0],1);
  assert(!useWater(s,garden.id,17,true),'a shortfall must not debit either tank');
  assert(useWater(s,garden.id,16,true));
  assert.equal(sys.nodes[wet.id].water[0],0);
  sys.nodes[0].water[0]+=4;
  sys.account.waterReceived+=4;
  const loaded=restore(save(s));
  assert(loaded);
  step(loaded);
  assert.equal(loaded.infrastructure.nodes[garden.id].water[0],2,'the garden rejoins sharing when reclaimed stock runs out');
  assert.equal(loaded.infrastructure.nodes[home.id].water[0],3);
}
