import assert from 'node:assert/strict';
import {village} from './fixtures.mjs';
import {cancelPath,erasePathStroke,pathErasePreview,planRoadStroke,save,restore,storageCapacity,storedMaterials} from '../web/v02/weekend/simulation.js';

const cells=[40,41].map(x=>({x,z:35}));
const {s}=village({materials:{stone:2,earth:2}});
assert.equal(planRoadStroke(s,cells),'');
s.wood+=storageCapacity(s)-storedMaterials(s)-2;
for(const action of ['cancel','erase']){
  const state=restore(save(s));
  const before=save(state);
  const run=()=>action==='erase'?erasePathStroke(state,cells):cancelPath(state,state.projects.find(p=>p.key==='road'));
  const preview=pathErasePreview(state,cells);
  const error=run();
  assert.match(error,/Free 2 storage/);
  assert.equal(preview.issue,error);
  assert.equal(save(state),before,'blocked path refunds must leave every tile and reservation in place');
  state.wood-=2;
  assert.equal(run(),'');
  assert.equal(storedMaterials(state),storageCapacity(state));
  assert.equal(state.materials.stone,2);
  assert.equal(state.materials.earth,2);
  assert.equal(state.projects.some(p=>p.key==='road'),false);
  assert.ok(restore(save(state)));
}
