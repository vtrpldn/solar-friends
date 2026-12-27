import assert from 'node:assert/strict';
import {advanceUntil, village} from './fixtures.mjs';
import {arrangeGear, prepareCamp} from '../web/v02/weekend/simulation.js';
import {housingCoverage} from '../web/v02/weekend/housing-coverage.js';

function check(s, homes, tents, uncovered=[]) {
  const before = JSON.stringify(s);
  assert.deepEqual(housingCoverage(s), {covered:homes+tents,total:s.people.length,homes,tents,uncovered});
  assert.equal(JSON.stringify(s),before,'Housing is a read-only estimate');
}

const {s} = village({camp:false});
prepareCamp(s);
arrangeGear(s);
check(s,0,0,s.people.map(r=>r.id));
advanceUntil(s,()=>!s.unpack,{seconds:150});
check(s,0,5);
s.gear[1].dismantle = true;
check(s,0,3,s.people.slice(3).map(r=>r.id));
const last = s.people.at(-1);
last.tentPhase = 'inside';
last.restTent = 0;
check(s,0,3,s.people.slice(2,4).map(r=>r.id));

const legacy = village();
check(legacy.s,0,5);
const {s:camp,sites:[house,tent]} = village({buildings:['house','canvas-tent-teal']});
// No portable kit pitched. Only the two built sites can provide beds.
camp.gear = [];
check(camp,2,3);
tent.removal = {work:1};
camp.people[4].home = house.id;
camp.people[4].restSite = house.id;
check(camp,2,0,camp.people.slice(1,4).map(r=>r.id));
house.work = 0;
check(camp,0,0,camp.people.map(r=>r.id));

// Finished house across the river, no bridge.
const remote = village({buildings:[{key:'house',x:4,z:-6}]});
remote.s.gear = [];
check(remote.s,0,0,remote.s.people.map(r=>r.id));
console.log('PASS read-only housing coverage, camp beds, reserved places, built tents and walking access');
