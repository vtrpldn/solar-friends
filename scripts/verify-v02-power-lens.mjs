import assert from 'node:assert/strict';
import {village, HOUR} from './fixtures.mjs';
import {PROJECTS, save, restore} from '../web/v02/weekend/simulation.js';
import {infrastructureStep, switchBuilding} from '../web/v02/weekend/infrastructure.js';
import {lensData} from '../web/v02/weekend/lens-data.js';
import {buildingRows} from '../web/v02/weekend/village-report.js';

const {s, sys, sites:[farm, lamp]} = village({
  time: 3 * HOUR, grid:false, buildings:['solar_farm','streetlight']
});
const row = (state,site) => buildingRows(state).find(r=>r.id===site.id);
const detail = site => lensData(s,'power').marks.find(m => m.projectId === site.id).detail;
infrastructureStep(s,PROJECTS,1);
const panel = sys.nodes[farm.id];
assert(Math.abs(panel.generation - 3.6) < 1e-9);
assert.match(detail(farm), /generating/);
assert.equal(row(s,farm).supply,'3.6 kW');
const charge = panel.charge;
assert(switchBuilding(sys,farm.id));
// Paused game. The last dispatch still exists until the village resumes.
assert.match(detail(farm), /^Switched off · battery/);
assert.doesNotMatch(detail(farm), /generating|demand|supplied/);
for (const state of [s,restore(save(s))]) {
  const off = row(state,farm);
  assert.equal(off.status,'Switched off');
  assert.equal(off.supply,'','the directory must not report stale generation');
  assert.match(off.charge,/kWh/);
}
infrastructureStep(s,PROJECTS,1);
assert.equal(panel.generation,0);
assert.equal(panel.charge,charge);
assert(switchBuilding(sys,farm.id));
s.time = 15 * HOUR;
infrastructureStep(s,PROJECTS,1);
assert.equal(panel.generation,0);
assert.match(detail(lamp), /supplied/);
assert.equal(row(s,lamp).load,'15 W');
assert(switchBuilding(sys,lamp.id));
assert.equal(row(s,lamp).load,'','the directory must not report stale demand');
assert.equal(detail(lamp),'Switched off');
console.log('PASS noon and midnight output, paused power switches and retained battery charge');
