import assert from 'node:assert/strict';
import {createTerrain, updateTerrain} from '../web/v02/weekend/terrain.js';
import {elevationAt} from '../web/v02/weekend/elevation.js';
import {MAP_HALF, MAP_CELLS} from '../web/v02/weekend/map-size.js';
import {createRain} from '../web/v02/weekend/rain.js';

const seed = 17, ground = createTerrain(seed), rain = createRain(ground);
const {geometry, material} = rain.mesh, drops = geometry.attributes.drop;
rain.update(false, .1, 1);
assert(!rain.mesh.visible);
assert.equal(drops.version, 0, 'dry weather needs no upload');
rain.update(true, .1, 1);
assert(rain.mesh.visible && material.depthTest && !material.depthWrite);
const cell = 2 * MAP_HALF / MAP_CELLS;
const covered = new Set();
for (let i = 0; i < geometry.instanceCount; i++) {
  const x = drops.getX(i), z = drops.getZ(i);
  assert(Math.abs(x) <= MAP_HALF && Math.abs(z) <= MAP_HALF);
  covered.add(Math.floor((z+MAP_HALF)/cell) * MAP_CELLS + Math.floor((x+MAP_HALF)/cell));
  if (i % 113 === 0)
    assert(Math.abs(drops.getY(i) - elevationAt(x,z,seed)) < .0001, 'drop lands on the terrain');
}
assert.equal(covered.size, MAP_CELLS ** 2, 'rain reaches every cell, right through the corners');
const version = drops.version, opacity = material.opacity;
rain.update(true, .1, .18);
assert(material.opacity > 0 && material.opacity < opacity);
rain.update(true, .1, 6);
assert.equal(drops.version, version, 'animation and zoom leave the instance buffer alone');

const x = drops.getX(0), z = drops.getZ(0), y = drops.getY(0);
const corner = {left:-MAP_HALF, right:-MAP_HALF+cell, top:-MAP_HALF, bottom:-MAP_HALF+cell, height:y+1};
updateTerrain(ground,seed,[corner]);
rain.update(true, .1, 1);
assert.equal(drops.getX(0), x);
assert.equal(drops.getZ(0), z);
assert(Math.abs(drops.getY(0)-corner.height) < .0001, 'rain follows changed terrain');
rain.update(false, .1, 1);
assert(!rain.mesh.visible);
console.log('PASS rain reaches all', covered.size, 'cells and follows edited terrain without per-frame buffer uploads');
