import assert from 'node:assert/strict';
import {village, advanceUntil, HOUR} from './fixtures.mjs';
import {PROJECTS, save, restore, queueWater, maintainWater, moveProject, removeProject} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {availableWater, calcadaoStatus, setCalcadaoReserve, infrastructureStep, useWater, transferWater} from '../web/v02/weekend/infrastructure.js';
import {rainCatchments} from '../web/v02/weekend/hydrology.js';
import {cultivationStep, ensureCultivation} from '../web/v02/weekend/cultivation.js';
import {weatherAt} from '../web/v02/weekend/weather.js';

const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-6, `${actual} ≠ ${expected}`);
function rain(s, hours, rate = 10) {
  s.weather = {...weatherAt(s), rainMmPerHour: rate};
  infrastructureStep(s, PROJECTS, hours * HOUR);
}
function conserved(sys) {
  const {waterReceived, waterUsed, waterLost} = sys.account;
  const stored = Object.values(sys.nodes).reduce((sum, n) => sum + n.water.reduce((a,b) => a+b), 0);
  near(stored + waterUsed + waterLost, waterReceived);
}

{
  const {s, sys, sites: [tank, yard, garden, far, unfinished]} = village({grid: false, buildings: [
    {key:'calcadao', x:40, z:40}, {key:'quintal', x:49, z:40}, {key:'garden', x:40, z:52},
    {key:'orchard', x:27, z:40}, {key:'calcadao', x:10, z:40, built:false}
  ]});
  autoConnectUtilities(s, PROJECTS);
  const status = () => calcadaoStatus(sys, tank.id);
  assert.equal(status().stored, 0);
  assert.equal(status().plots, 2, '12 cells inclusive');
  assert.equal(calcadaoStatus(sys, unfinished.id), null);
  assert(!sys.links.some(l => l.from === tank.id || l.to === tank.id));
  assert.equal(sys.nodes[yard.id].capacity[0], 240);
  assert(sys.links.some(l => l.to === yard.id && l.kind === 'fresh'));

  rain(s, 30);
  near(status().stored, 52000);
  near(s.hydrology.account.catchmentRain, 60000);
  near(s.hydrology.account.catchmentOverflow, 8000);
  near(s.hydrology.account.captured, 52000);
  rain(s, 1);
  near(status().stored, 52000);
  near(s.hydrology.account.catchmentOverflow, 10000);
  near(sys.nodes[yard.id].water[0], 0);
  near(sys.nodes[garden.id].water[0], 0);
  assert(sys.nodes[far.id].water[0] > 0, 'a distant orchard still receives fresh water');
  assert(queueWater(s, tank.id, 0), 'residents cannot carry from the apron to camp');
  assert(queueWater(s, -1, tank.id), 'residents cannot fill the apron from the river');
  assert.equal(transferWater(sys, tank.id, 0, 'fresh', 1), 0);
  assert(!useWater(s, tank.id, 1));
  assert(!useWater(s, yard.id, 1), 'no domestic use through a nearby plot');
  assert(!useWater(s, far.id, 17, true));
  assert(useWater(s, yard.id, 20, true));
  near(status().used, 20);
  for (const invalid of [-1,NaN,52001,Infinity,'0']) assert(!setCalcadaoReserve(sys,tank.id,invalid));
  assert(!setCalcadaoReserve(sys, yard.id, 3));
  assert(setCalcadaoReserve(sys, tank.id, 52000));
  assert(!useWater(s, yard.id, 1, true), 'reserve above stock suspends irrigation');
  rain(s, 1, 0);
  const backup = sys.nodes[yard.id].water[0];
  assert(backup > 0, 'the fresh link resumes');
  assert(setCalcadaoReserve(sys, tank.id, 51975));
  near(availableWater(sys, sys.nodes[yard.id]), backup + 5);
  assert(!useWater(s, yard.id, backup + 6, true));
  near(status().stored, 51980);
  near(sys.nodes[yard.id].water[0], backup);
  assert(useWater(s, yard.id, 6, true));
  near(status().stored, 51975);
  near(sys.nodes[yard.id].water[0], backup - 1);
  near(status().used, 25);
  conserved(sys);

  const text = save(s);
  assert.deepEqual(calcadaoStatus(restore(text).infrastructure, tank.id), status());
  for (const patch of [{irrigationReserve:-1}, {irrigationReserve:52001}, {irrigationUsed:-1},
    {capacity:[1,52000,0,0]}, {water:[0,52001,0,0]}]) {
    const data = JSON.parse(text);
    Object.assign(data.infrastructure.nodes[tank.id], patch);
    assert.equal(restore(JSON.stringify(data)), null);
  }
}

{
  const {s, sys, sites:[far, nearTank, plot]} = village({buildings:[
    {key:'calcadao', x:40, z:30}, {key:'calcadao', x:40, z:48}, {key:'garden', x:40, z:41}
  ]});
  rain(s, 1, 3);
  near(availableWater(sys,sys.nodes[plot.id]), 1040);
  assert(useWater(s,plot.id,600,true));
  near(calcadaoStatus(sys,nearTank.id).stored, 0);
  near(calcadaoStatus(sys,far.id).stored, 440);
  const bed = ensureCultivation(s,plot).beds[0];
  Object.assign(bed,{stage:'growing', moisture:.2});
  s.weather.rainMmPerHour = 0;
  maintainWater(s);
  assert(!s.operations?.some(o => o.water && o.site === plot.id), 'no redundant hauling');
  cultivationStep(s,HOUR,useWater,PROJECTS);
  assert(bed.irrigated > 0);
  near(calcadaoStatus(sys,far.id).stored + bed.irrigated, 440);
  conserved(sys);
}

{
  const {s, sites:[tank,house,barrel]} = village({buildings:[
    {key:'calcadao',x:40,z:40}, {key:'house',x:44,z:38}, {key:'rain-barrel',x:44,z:37}
  ]});
  const areas = rainCatchments(s,PROJECTS);
  assert.equal(areas.get(tank.id),200);
  assert.equal(areas.get(barrel.id),1+PROJECTS[house.key].size.reduce((w,d)=>w*d)*4);
}

{
  const {s, sys, sites:[tank,garden]} = village({sandbox:true, seed:0, buildings:[
    {key:'calcadao',x:47,z:38}, {key:'garden',x:56,z:38}
  ]});
  autoConnectUtilities(s,PROJECTS);
  rain(s,1,3);
  assert(setCalcadaoReserve(sys,tank.id,120));
  near(availableWater(sys,sys.nodes[garden.id]),400);
  assert.equal(moveProject(s,tank.id,45,59),'');
  tank.removal.work = tank.removal.required-1;
  advanceUntil(s,()=>!tank.removal);
  autoConnectUtilities(s,PROJECTS);
  const moved = calcadaoStatus(sys,tank.id);
  assert.equal(moved.plots,0);
  near(moved.available,400);
  near(availableWater(sys,sys.nodes[garden.id]),sys.nodes[garden.id].water[0]);
  const before = sys.account.waterLost;
  assert.equal(removeProject(s,tank.id,'demolish'),'');
  tank.removal.work = tank.removal.required-1;
  advanceUntil(s,()=>!s.projects.includes(tank));
  near(sys.account.waterLost - before, moved.stored);
  assert.equal(calcadaoStatus(sys,tank.id),null);
  assert(restore(save(s)));
}
console.log('PASS calçadão capture and overflow, isolated irrigation, reserves, mixed supply, saved state, relocation and removal');
