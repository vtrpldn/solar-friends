import assert from "node:assert/strict";
import * as THREE from "three";
import {
  elevationAt,
  elevationVertex,
  foundationPad,
  footprintRelief,
} from "../web/v02/weekend/elevation.js";
import { DEFAULT_SETTINGS, registerWorld } from "../web/v02/weekend/world-settings.js";
import { terraform } from "../web/v02/weekend/terraform.js";
import { createTerrain } from "../web/v02/weekend/terrain.js";
import { riverCenter } from "../web/v02/weekend/river-layout.js";
import { createWeekend, save, restore } from "../web/v02/weekend/simulation.js";
for (let seed = 1; seed <= 30; seed++) {
  let high = 0;
  for (let x = -60; x <= 60; x += 4)
    for (let z = -60; z <= 60; z += 4)
      high = Math.max(high, elevationAt(x, z, seed));
  assert.ok(high > 3);
  for (let z = -60; z <= 60; z += 2)
    assert.equal(elevationAt(riverCenter(z, seed), z, seed), 0);

  assert.equal(restore(save(createWeekend(seed))).elevationSeed, seed);
}
assert.ok(elevationAt(0, 0, 42) > 0, "map center retains natural elevation");
const terrain = createTerrain(42);
terrain.updateMatrixWorld(true);
const ray = new THREE.Raycaster();
for (const [x, z] of [
  [40.3, 33.7],
  [-48.4, 26.3],
  [20.3, 50.7],
]) {
  ray.set(new THREE.Vector3(x, 20, z), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(terrain)[0];
  assert.ok(hit);
  assert.ok(Math.abs(hit.point.y - elevationAt(x, z, 42)) < 1e-5);
}
const old = createWeekend(42);
delete old.elevationSeed;
assert.equal(restore(save(old)).elevationSeed, 0);
assert.ok(footprintRelief(30, 30, 2, 2, 42) > 0, "center is not an artificial flat clearing");
// Heights are remembered between calls. Whatever reshapes the land must be felt by the next one:
// a copy of the pads has never been asked about, so it always answers afresh. The copy has one pad
// more, a site far off the map that weighs on nothing, so that it shares nothing with the list it
// is compared with, not even its length.
{
  const s = createWeekend(4242), seen = new Map();
  const settled = (what) => {
    const copy = [...s.terrainPads, {left: 1e6, right: 1e6, top: 1e6, bottom: 1e6, height: 0}];
    let changed = 0;
    for (let x = -128; x <= 128; x += 2)
      for (let z = -128; z <= 128; z += 2) {
        const height = elevationVertex(x, z, 4242, s.terrainPads), key = `${x},${z}`;
        assert.equal(height, elevationVertex(x, z, 4242, copy), `${what}: ${key}`);
        if (height !== seen.get(key)) changed++;
        seen.set(key, height);
      }
    return changed;
  };
  s.terrainPads ??= [];
  settled("natural land");
  assert.equal(settled("asked twice"), 0);
  for (const [x, z] of [[50, 40], [60, 52], [20, 60]]) {
    const pad = foundationPad(x, z, 4, 4, s.elevationSeed, s.terrainPads);
    pad.height += 1;
    s.terrainPads.push(pad);
    assert.ok(settled("a levelled site") > 0);
  }
  s.terrainPads.splice(1, 1);
  assert.ok(settled("a site given back") > 0);
  assert.ok(terraform(s, 62, 62, "raise", 12));
  assert.ok(settled("raised ground") > 0);
  // A second stroke leaves the number of pads as it was: only the list is new.
  const pads = s.terrainPads.length;
  assert.ok(terraform(s, 62, 62, "raise", 12));
  assert.equal(s.terrainPads.length, pads);
  assert.ok(settled("ground raised again") > 0);
  registerWorld(4242, { ...DEFAULT_SETTINGS, landscape: "rugged", coast: "ocean" });
  assert.ok(settled("new world settings") > 0);
  for (const seed of [4242, 77, 0, 4242])
    assert.equal(elevationVertex(40, -20, seed, s.terrainPads), elevationVertex(40, -20, seed, [...s.terrainPads]), "another world's land");
  // Positions between the corners of the grid are worked out directly.
  assert.equal(elevationVertex(10.5, 3.25, 4242, s.terrainPads), elevationVertex(10.5, 3.25, 4242, [...s.terrainPads]));
}
console.log(
  "PASS: seeded hills, natural center and level river, exact terrain triangle sampling, remembered heights that follow every change of land, and save compatibility.",
);
