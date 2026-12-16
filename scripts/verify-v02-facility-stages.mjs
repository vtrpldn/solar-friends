import assert from 'node:assert/strict';
import { paintVillageModel } from '../web/v02/weekend/painted-village.js';
import { PROJECTS } from '../web/v02/weekend/simulation.js';
import { isBuildOption } from '../web/v02/weekend/build-categories.js';
import { ASSETS, createAsset, disposeModel } from '../web/v02/library/catalog.js';
import { functionalFacility, REMODELED_FACILITIES } from '../web/v02/library/functional-facilities.js';

// Compare actual pieces in world space. A correct site allocation by itself
// does not catch a misplaced shelter or a post that jumps when the roof arrives.
function pieces(model) {
  const keys = [];
  model.updateMatrixWorld(true);
  model.traverse(part => {
    if (!part.isMesh) return;
    const transform = part.matrixWorld.toArray().map(n => +n.toFixed(5));
    const shape = part.geometry;
    keys.push(JSON.stringify([shape.type, shape.parameters, transform, part.material.color.getHex()]));
  });
  return keys;
}

const ids = new Set(ASSETS.filter(a => a.id.endsWith('-construction-1'))
  .map(a => a.id.slice(0, -'-construction-1'.length)));
// The player draws fields directly on the ground. Everything built by
// residents must be distinguishable from its finished, operational state.
for(const [key,def] of Object.entries(PROJECTS))
  if(key!=='field' && isBuildOption(key,def))assert(ids.has(def.asset),key+' missing construction');
const frameRemains = new Set([
  'garden', 'greenhouse', 'solar_farm', 'compost', 'apiary', 'wetland', 'banana_treatment',
  'volleyball-court', 'exercise-garden', 'square', 'streetlight', 'carport', 'fishing-pier',
  'supply-5', 'supply-6', 'rain-barrel', 'tool-rack', 'seedling-bench', 'woodpile', 'garden-bench',
  'clothesline', 'hammock', 'wayfinding-sign', 'wash-station', 'farm-gate', 'fire-circle',
  'food-safe', 'camp-kitchen', 'table-canopy', 'picnic-table', 'gathering', 'toilet',
]);
const tents = ['canvas-tent-ochre', 'canvas-tent-teal'];
for (const id of [...frameRemains, ...tents]) assert(ids.has(id), id + ' missing staging');

for (const id of ids) {
  const [base, frame, done] = [id + '-construction-0', id + '-construction-1', id].map(key => createAsset(key));
  const foundation = pieces(base), assembled = pieces(frame), finalParts = pieces(done);
  const finished = new Set(finalParts);
  assert(foundation.length && assembled.length, id + ' empty construction model');
  assert.notDeepEqual(foundation, assembled, id + ' no assembly change');
  assert.notDeepEqual(assembled, finalParts, id + ' prematurely finished');
  const retained = assembled.filter(part => finished.has(part));
  if (frameRemains.has(id)) {
    assert.equal(retained.length, assembled.length, id + ' built frame moved at completion');
    assert(finished.size > assembled.length, id + ' already finished at assembly');
  }
  if (REMODELED_FACILITIES.has(id)) {
    // Calling a plant or animal builder here would also allocate the complete
    // crop or herd only to discard it before construction has finished.
    for (const stage of [0, 1]) {
      const early = functionalFacility(id, {}, stage);
      assert(!early.getObjectByName('functional-roof'), id + ' finished roof during construction');
      disposeModel(early);
    }
  }
  if (id === 'goat_pasture' || id === 'goat-pasture-empty') {
    for (const model of [base, frame, done]) {
      const shed = model.children.find(child => child.isGroup && child.position.x === -3.5);
      assert.equal(shed?.position.z, -2.5, id + ' offset shelter');
      assert(model.children.some(o => o.position.x === 5.5 && o.position.z === 4.5), id + ' far fence post');
    }
  }
  if (id === 'hydro') {
    const axis = model => model.children.find(o => o.geometry?.parameters?.height === 2.4);
    assert(axis(frame) && axis(done), 'river generator axle missing');
    assert.deepEqual(axis(frame).matrixWorld.toArray(), axis(done).matrixWorld.toArray());
  }
  if (tents.includes(id)) {
    const canvas = base.children[0].children[0].material.color;
    const cloth = done.children.find(o => o.material?.color.equals(canvas));
    assert(cloth, id + ' incorrect packed fabric');
    const swatch = canvas.getHex();
    paintVillageModel(done);
    assert.equal(cloth.material.color.getHex(), swatch, id + ' fabric hue changes when placed');
  }
  [base, frame, done].forEach(disposeModel);
}
console.log('PASS:', ids.size, 'staged models, persistent frames, anchored pens and axle, tent fabrics and no premature crops or livestock.');
