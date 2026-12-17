import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createAsset, compactModel, disposeModel} from '../web/v02/library/catalog.js';
import {paintVillageModel} from '../web/v02/weekend/painted-village.js';
import {turnWaterwheel} from '../web/v02/weekend/building-motion.js';
import {prepareHouseLighting, updateHouseLighting} from '../web/v02/weekend/house-lighting.js';

function placed(id) {
  const model = createAsset(id);
  paintVillageModel(model);
  return compactModel(model);
}

const station = placed('hydro');
const wheel = station.getObjectByName('waterwheel');
assert(wheel && wheel.children.length <= 3, 'wheel must retain its pivot and material batching');
const axle = wheel.position.clone();
const flowing = {enabled:true, generation:1.3};
const advance = (node, dt, count) => {
  for (let i = 0; i < count; ++i) turnWaterwheel(wheel, node, dt);
};
advance(flowing, 1/60, 120);
const angle = wheel.rotation.z;
assert(angle < -1 && axle.equals(wheel.position));
advance(flowing, 0, 10);
assert.equal(wheel.rotation.z, angle, 'paused');
wheel.rotation.z = wheel.userData.speed = 0;
advance(flowing, 1/15, 30);
assert(Math.abs(wheel.rotation.z - angle) < 1e-9, 'frame-rate independent rotation');
advance({...flowing,enabled:false}, 1/30, 150);
assert(wheel.userData.speed < 1e-5 && wheel.rotation.z < angle, 'coasts to a stop');
advance({enabled:true, generation:0}, 1/30, 150);
assert(wheel.userData.speed < 1e-9, 'no current');
for (let i=0; i<24; i++) {
  wheel.rotation.z = i*Math.PI/12;
  wheel.updateWorldMatrix(true,true);
  const bounds = new THREE.Box3().setFromObject(wheel,true);
  assert(bounds.min.y > .08 && bounds.min.y < .27, 'paddles reach water and clear the bed');
  assert(bounds.min.z > 1.055 && bounds.max.z < 1.765, 'paddles clear both channel walls');
}
disposeModel(station);

const lamp = placed('streetlight'), other = placed('streetlight');
const a = prepareHouseLighting(lamp), b = prepareHouseLighting(other);
assert(a.panes[0].lamp && a.panes.length === 1);
updateHouseLighting(a,1);
updateHouseLighting(b,0);
assert(a.panes[0].material.emissiveIntensity > 1 && !b.panes[0].material.emissiveIntensity);
lamp.rotation.y = Math.PI/2;
const light = lamp.localToWorld(a.sources[0].spill.clone());
assert(light.distanceTo(new THREE.Vector3(0,2.9,-.55)) < 1e-5, 'light follows the rotated fixture');
disposeModel(lamp);
disposeModel(other);
console.log('PASS: rotating waterwheel, braking, clearance, frame rate and independent streetlights.');
