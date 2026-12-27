import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {planRoadLine,restoreWithReason,save} from '../web/v02/weekend/simulation.js';
import {constructionStatus} from '../web/v02/weekend/construction-logistics.js';

const {s}=village({zero:true,money:10000});
for(const [x,end] of [[50,57],[58,59]])assert.equal(planRoadLine(s,{x,z:50},{x:end,z:50}),'');
assert.ok(s.secondTrip?.shipments.length);
const {state,reason}=restoreWithReason(save(s));
assert.ok(state,reason);
const id=state.secondTrip.projects.find(id=>!state.trip.projects.includes(id));
const tile=state.projects.find(p=>p.id===id);
assert.ok(tile?.pendingMaterials);
assert.match(constructionStatus(state,tile),/collecting in town/);
assert.match(constructionStatus({...state,secondTrip:null},tile),/waiting for town pickup/);
