import assert from 'node:assert/strict';
import {village, HOUR} from './fixtures.mjs';
import {PROJECTS, placementError, restore, save} from '../web/v02/weekend/simulation.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {infrastructureStep} from '../web/v02/weekend/infrastructure.js';

// At 22:00 the streetlight needs grid power. Switching the camp's water
// supplier must not create a new electrical path around a disabled line.
const {s, sys, sites: [near, far, lamp]} = village({
  seed: 0, sandbox: true, time: 13 * HOUR,
  buildings: [
    {key: 'well', x: 32, z: 30},
    {key: 'well', x: 50, z: 40},
    {key: 'streetlight', x: 32, z: 38},
  ],
});
function step() {
  autoConnectUtilities(s, PROJECTS);
  infrastructureStep(s, PROJECTS, .1, sys);
}
const supplier = () => sys.links.find(l => l.kind === 'fresh' && l.to === 0).from;
sys.nodes[far.id].water[0] = 100;
step();
assert.equal(supplier(), far.id);
assert.equal(sys.nodes[lamp.id].power, 1);
const line = sys.links.find(l => l.kind === 'power' && l.from === 0 && l.to === lamp.id);
line.enabled = false;
step();
assert.equal(sys.nodes[lamp.id].power, 0);

sys.nodes[near.id].water[0] = 100;
step();
assert.equal(supplier(), near.id);
assert.equal(sys.nodes[lamp.id].power, 0, 'refilling a cistern must not reconnect the light');
assert.deepEqual(sys.links.filter(l => l.kind === 'power'), [line]);
sys.links.find(l => l.id === line.id).enabled = true;
step();
assert.equal(sys.nodes[lamp.id].power, 1);
console.log('PASS: changing water suppliers preserves power routes and their switches.');

// All within one cable span. A battery between camp and a lamp replaces their direct line. Its two
// new lines have independent switches. Moving it back restores the old pair.
for (const reload of [false, true]) {
  let {s, sites:[lamp,battery]} = village({
    seed:0, time:13*HOUR, buildings:[
      {key:'streetlight', x:36, z:0}, {key:'supply-6', x:44, z:4},
    ],
  });
  const run = () => {
    const sys = autoConnectUtilities(s,PROJECTS);
    infrastructureStep(s,PROJECTS,HOUR,sys);
    return sys.nodes[lamp.id].power;
  };
  const line = (a,b) => s.infrastructure.links.find(l => l.kind==='power' &&
    ((l.from===a && l.to===b) || (l.from===b && l.to===a)));
  const relocate = (x,z) => {
    assert.equal(placementError(s,'supply-6',x,z,battery.id),'');
    Object.assign(s.projects.find(p=>p.id===battery.id), {x,z});
    return run();
  };
  autoConnectUtilities(s,PROJECTS);
  line(0,lamp.id).enabled = false;
  assert.equal(run(),0);
  assert.equal(relocate(34,-6),1);
  assert(!line(0,lamp.id));
  if (reload) {
    s = restore(save(s));
    assert(s);
    assert.equal(run(),1);
  }
  const imported = s.infrastructure.grid.imported;
  assert.equal(relocate(44,4),0,'the returning camp line must remain switched off');
  assert.equal(s.infrastructure.grid.imported,imported);
  line(0,lamp.id).enabled = true;
  assert.equal(run(),1);
  assert.equal(relocate(34,-6),1);
  assert.equal(relocate(44,4),1,'reopening the line clears the remembered switch');
}
console.log('PASS: returning electrical routes keep their switches across battery relocation and reload.');
