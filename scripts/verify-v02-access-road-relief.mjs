import assert from 'node:assert/strict';
import { createTrackSurface } from '../web/v02/weekend/access-road.js';
import { elevationAt } from '../web/v02/weekend/elevation.js';
import { roadOf } from '../web/v02/weekend/road-layout.js';
import { createWeekend } from '../web/v02/weekend/simulation.js';
import { applySettings, DEFAULT_SETTINGS } from '../web/v02/weekend/world-settings.js';
import { layFarmTrack } from '../web/v02/weekend/farm-track.js';

let samples = 0;
for (const seed of [0, 1, 42, 2718]) {
  const s = layFarmTrack(applySettings(createWeekend(seed), DEFAULT_SETTINGS)), road = roadOf(s);
  const [surface] = createTrackSurface(s).children, { position, color } = surface.geometry.attributes, { index } = surface.geometry;
  let shown = 0;
  // Wherever the track can be seen it lies on the land: corners, edges and middles of every triangle.
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map(k => index.getX(i + k));
    if (!corners.some(k => color.getW(k) > .02)) continue;
    const at = (...weights) => ['getX', 'getY', 'getZ'].map(axis => corners.reduce((n, k, j) => n + position[axis](k) * weights[j], 0));
    for (const [x, y, z] of [at(1, 0, 0), at(.5, .5, 0), at(1 / 3, 1 / 3, 1 / 3)]) {
      const above = y - elevationAt(x, z, seed);
      assert(above >= .0299, `track cuts through the terrain at ${x},${z}`);
      assert(above <= .2, `track floats over the terrain at ${x},${z}`);
      samples++;
    }
    shown++;
  }
  assert(shown > road.length * 20, 'the track is drawn along its whole length');
  const heights = road.points.map(p => elevationAt(p.x, p.z, seed));
  if (seed) assert(Math.max(...heights) - Math.min(...heights) > .1, 'the track follows natural relief');
  else assert.equal(Math.max(...heights), 0, 'legacy flat land stays flat');
}
console.log(`PASS: ${samples} track samples lie on the relief across three seeds and legacy flat land.`);
