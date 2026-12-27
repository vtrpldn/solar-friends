import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {plan,prioritize,restoreWithReason,save,supplyRun} from '../web/v02/weekend/simulation.js';

const {s}=village({materials:{stone:0,earth:0},money:10000});
assert.ok(supplyRun(s,'wood'));
for(let x=50;x<61;x++){
  assert.equal(plan(s,'road',x,50),'');
  if(x>50)prioritize(s,s.projects.at(-1).id);
}
const trip=s.secondTrip;
// Repacking the car pushes the original tile out of the manifest.
const displaced=s.projects.find(p=>p.key==='road' && p.x===50);
assert.ok(!trip.projects.includes(displaced.id));
assert.equal(trip.project,trip.shipments[0].project);
assert.equal(restoreWithReason(save(s)).reason,'');

trip.project=displaced.id;
const {state,reason}=restoreWithReason(save(s));
assert.ok(state,reason);
assert.equal(state.secondTrip.project,trip.projects[0]);
assert.deepEqual(state.secondTrip.shipments,trip.shipments);
trip.projects.pop();
assert.equal(restoreWithReason(save(s)).state,null,'reject inconsistent manifests');
