import assert from 'node:assert/strict';
import {village,advanceUntil} from './fixtures.mjs';
import {erasePathStroke,pathErasePreview,planRoadStroke,save,restore} from '../web/v02/weekend/simulation.js';

const route=[40,41,42,43].map(x=>({x,z:35}));
const {s}=village({materials:{stone:10,earth:10}});
assert.equal(planRoadStroke(s,route),'');
const before=save(s);
assert.ok(erasePathStroke(s,[route[0],route[2]]));
assert.equal(save(s),before);
assert.equal(erasePathStroke(s,route.slice(1,3)),'');
assert.equal(s.materials.earth,8);
assert.equal(s.materials.stone,8);
assert.deepEqual(s.projects.filter(p=>p.key==='road').map(p=>p.x),[40,43]);

const {s:lane}=village({sandbox:true,buildings:[
  ...route.map(c=>({...c,key:'road'})),{...route[2],key:'house'},
]});
const preview=pathErasePreview(lane,route);
assert.deepEqual(preview.targets.map(t=>t.x),[40,41],'skip paving hidden by a house');
const worker=lane.people[0];
worker.job=preview.targets[1].id;
worker.cargo=true;
const locked=save(lane);
assert.match(erasePathStroke(lane,route),/delivery/);
assert.equal(save(lane),locked,'blocked section prevents a partial edit');
worker.job=null;
worker.cargo=false;
preview.targets[0].work/=2;
assert.equal(erasePathStroke(lane,route),'');
assert.ok(preview.targets.every(t=>t.removal?.mode==='salvage'));
assert.equal(pathErasePreview(lane,route).targets.length,0);

const {s:built}=village({sandbox:true,buildings:route.map(c=>({...c,key:'road'}))});
assert.equal(erasePathStroke(built,route.slice(1,3)),'');
const loaded=restore(save(built));
assert.equal(loaded.projects.filter(p=>p.removal).length,2);
advanceUntil(built,()=>!built.projects.some(p=>p.removal),{message:'residents lift both marked sections'});
assert.deepEqual(built.projects.filter(p=>p.key==='road').map(p=>p.x),[40,43]);
assert.ok(restore(save(built)));
console.log('PASS eraser refunds, protected foundations, blocked edits, resident lifting and reload');
