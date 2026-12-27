import { MAP_HALF, MAP_CELLS, CELL_MIN, CELL_MAX } from './map-size.js';
import { CLEARING, PARK_Z, layoutOf, roadCenter } from './road-layout.js';
import { elevationAt, elevationVertex } from './elevation.js';
import { coastAt } from './coast-layout.js';
import { riverCenter, riverWidth } from './river-layout.js';
import { terrainNoise } from './terrain-noise.js';
import { landRandom } from './land-layout.js';

// Finds a line for the farm track the way one gets made: from the public road, over the gentlest
// ground, round wet land and whatever already stands there.
const PARK_X = roadCenter(PARK_Z);
export const parkCentre = ([column, row]) => ({ x: PARK_X + column * 2, z: PARK_Z + row * 2 });
// Steepest climb a loaded truck manages on earth, as rise over run.
export const STEEPEST_TRACK = .16;
const BANK = 7, SHORE = 14;
// The last metres run straight into the clearing so the cars can park side by side.
const RUN_IN = 10;

const LEVEL = [];
const terrain = (land) => (x, z) => elevationVertex(Math.round(x / 2) * 2, Math.round(z / 2) * 2, land.elevationSeed, land.terrainPads || LEVEL);
const wetland = (seed, x, z, bank = BANK) => Math.abs(x - riverCenter(z, seed)) <= riverWidth(z, seed) + bank || coastAt(32 + x / 2, 32 + z / 2, SHORE, seed);

// Why cars could not park here, or ''. `blocked(column,row)` says what already stands in the way.
export function clearingError(land, park, blocked = () => false) {
  if (!park.every(Number.isInteger)) return 'Choose a grid square.';
  const { x, z } = parkCentre(park), height = terrain(land);
  const left = x - CLEARING.side, right = x + CLEARING.side, top = z - RUN_IN, bottom = z + CLEARING.after + 4;
  if (left < -MAP_HALF + 8 || right > MAP_HALF - 8 || z < PARK_Z || bottom > MAP_HALF - 8) return 'Keep the parking clearing inside the plot.';
  let low = Infinity, high = -Infinity;
  for (let a = left; a <= right + .1; a += 2) for (let b = top; b <= bottom + .1; b += 2) {
    if (wetland(land.landSeed, a, b)) return 'Keep the parking clearing back from the water.';
    if (blocked(Math.round(32 + a / 2), Math.round(32 + b / 2))) return 'Something already stands on this ground.';
    const h = height(a, b); low = Math.min(low, h); high = Math.max(high, h);
  }
  return high - low > 2.2 ? 'Too steep to park here.' : '';
}

const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [-2, 1], [2, -1], [-2, -1]];
// Points from the gate to the clearing about three metres apart, or null when no line exists.
// `made(x,z)` says where a track already runs: following it saves work. `trees(column,row)` counts
// those to fell on the way; going round one is worth a detour of about ten metres.
export function findRoute(land, gateX, park, blocked = () => false, { made, trees } = {}) {
  const height = terrain(land), centre = parkCentre(park), SIDE = MAP_CELLS + 1;
  const cell = (x, z) => [Math.round(32 + x / 2), Math.round(32 + z / 2)];
  const index = (c, r) => (c - CELL_MIN) + (r - CELL_MIN) * SIDE;
  const from = cell(gateX, -MAP_HALF + 6), to = cell(centre.x, centre.z - RUN_IN);
  if (to[1] < from[1]) return null;
  const cost = new Float64Array(SIDE * SIDE).fill(Infinity), last = new Int32Array(SIDE * SIDE).fill(-1);
  const open = new Map();
  const shut = (c, r) => {
    const k = index(c, r);
    if (!open.has(k)) {
      const x = (c - 32) * 2, z = (r - 32) * 2;
      open.set(k, !(c < CELL_MIN + 3 || c > CELL_MAX - 3 || r < CELL_MIN + 2 || r > CELL_MAX - 3 ||
        wetland(land.landSeed, x, z) || blocked(c, r) || blocked(c - 1, r) || blocked(c + 1, r) || blocked(c, r - 1) || blocked(c, r + 1)));
    }
    return !open.get(k);
  };
  if (shut(...from) || shut(...to)) return null;
  // Binary heap of [priority, cell]; ties go to the lower cell, so the answer never varies.
  const heap = [], before = (a, b) => a[0] < b[0] || a[0] === b[0] && a[1] < b[1];
  const push = (item) => {
    let i = heap.push(item) - 1;
    for (let up = (i - 1) >> 1; i && before(heap[i], heap[up]); i = up, up = (i - 1) >> 1) [heap[i], heap[up]] = [heap[up], heap[i]];
  };
  const pop = () => {
    const top = heap[0], end = heap.pop();
    if (heap.length) {
      heap[0] = end;
      for (let i = 0; ;) {
        let next = i;
        for (const k of [2 * i + 1, 2 * i + 2]) if (k < heap.length && before(heap[k], heap[next])) next = k;
        if (next === i) break;
        [heap[i], heap[next]] = [heap[next], heap[i]]; i = next;
      }
    }
    return top;
  };
  const start = index(...from), goal = index(...to), left = (c, r) => Math.hypot(c - to[0], r - to[1]) * 2, ease = made ? .3 : 1;
  cost[start] = 0; push([left(...from) * ease, start]);
  while (heap.length) {
    const [, k] = pop();
    if (k === goal) break;
    const c = k % SIDE + CELL_MIN, r = Math.floor(k / SIDE) + CELL_MIN, x = (c - 32) * 2, z = (r - 32) * 2, h = height(x, z);
    for (const [dc, dr] of STEPS) {
      const nc = c + dc, nr = r + dr;
      if (nc < CELL_MIN || nc > CELL_MAX || nr < CELL_MIN || nr > CELL_MAX || shut(nc, nr)) continue;
      if (Math.abs(dc) + Math.abs(dr) === 3 && (shut(c + Math.trunc(dc / 2), r + Math.trunc(dr / 2)) || shut(c + Math.sign(dc), r + Math.sign(dr)))) continue;
      const metres = Math.hypot(dc, dr) * 2, nx = x + dc * 2, nz = z + dr * 2, climb = Math.abs(height(nx, nz) - h) / metres;
      if (climb > STEEPEST_TRACK) continue;
      // Cross slope tips a vehicle, so a track prefers to climb straight or follow the contour.
      const ux = dc * 2 / metres, uz = dr * 2 / metres;
      const lean = Math.abs(height(nx + uz * 2, nz - ux * 2) - height(nx - uz * 2, nz + ux * 2)) / 4;
      const total = cost[k] + metres * (made?.(nx, nz) ? .3 : 1) * (1 + 70 * climb * climb + 40 * lean * lean + 1.4 * terrainNoise(nx / 15, nz / 15, land.landSeed ^ 0x7a2c)) + (trees ? 5 * trees(nc, nr) : 0);
      const n = index(nc, nr);
      if (total < cost[n] - 1e-9) { cost[n] = total; last[n] = k; push([total + left(nc, nr) * ease, n]); }
    }
  }
  if (cost[goal] === Infinity) return null;
  let line = [];
  for (let k = goal; k !== -1; k = last[k]) line.unshift([(k % SIDE + CELL_MIN - 32) * 2, (Math.floor(k / SIDE) + CELL_MIN - 32) * 2]);
  line = [[gateX, -MAP_HALF], [gateX, -MAP_HALF + 4], [gateX, -MAP_HALF + 8], ...line.slice(2, -1), [centre.x, centre.z - RUN_IN + 1], [centre.x, centre.z - RUN_IN / 2], [centre.x, centre.z]];
  // Wheels cut corners: average away the grid, keeping both straight ends, as far as that stays on open ground.
  const grid = line, clear = ([x, z]) => { const [c, r] = cell(x, z); return !wetland(land.landSeed, x, z, BANK - 2) && !blocked(c, r); };
  for (const passes of [40, 14, 5]) {
    line = grid;
    for (let pass = 0; pass < passes; pass++) line = line.map((p, i) => i < 3 || i > line.length - 3 ? p :
      [0, 1].map(k => (line[i - 1][k] + 2 * p[k] + line[i + 1][k]) / 4));
    if (line.every(clear)) break;
  }
  const spaced = [line[0]];
  for (const p of line.slice(1, -2)) if (Math.hypot(p[0] - spaced.at(-1)[0], p[1] - spaced.at(-1)[1]) >= 2.6) spaced.push(p);
  return [...spaced, ...line.slice(-2)].map(p => p.map(n => Math.round(n * 10) / 10));
}

// How far a line falls short of what a loaded truck likes: bends of eight metres and no pitch over 18%.
const EASY_BEND = 8, EASY_PITCH = .18;
function strainOf(land, route, park) {
  const road = layoutOf(route, park), rise = ({ x, z }) => elevationAt(x, z, land.elevationSeed, LEVEL);
  let strain = 0;
  for (let d = 2; d < road.length - 4; d++) {
    const a = road.along(d - 2), b = road.along(d + 2), turn = Math.acos(Math.max(-1, Math.min(1, a.dx * b.dx + a.dz * b.dz)));
    strain = Math.max(strain, turn * EASY_BEND / 4 - 1, Math.abs(rise(a) - rise(b)) / 4 / EASY_PITCH - 1);
  }
  return strain;
}

// The gate and clearing of a new plot. The same land always gives the same track.
const plots = new Map();
export function trackForLand(land) {
  const signature = JSON.stringify([land.landSeed, land.worldSettings ?? null]);
  if (plots.has(signature)) return plots.get(signature);
  const random = landRandom(land.landSeed ^ 0x6f31d), height = terrain(land), choices = [];
  for (let i = 0; i < 90; i++) {
    const park = [Math.floor(-14 + random() * 44), Math.floor(3 + random() * 21)];
    const gateX = Math.round(parkCentre(park).x + (random() - .5) * 80), taste = random();
    if (gateX < -MAP_HALF + 24 || gateX > MAP_HALF - 24 || wetland(land.landSeed, gateX, -MAP_HALF + 6, 14) || clearingError(land, park)) continue;
    const { x, z } = parkCentre(park);
    const level = Math.max(...[[-6, -4], [6, -4], [-6, 8], [6, 8]].map(([a, b]) => Math.abs(height(x + a, z + b) - height(x, z))));
    choices.push({ park, gateX, score: level + taste });
  }
  choices.sort((a, b) => a.score - b.score);
  // The first line a truck can follow comfortably, or the easiest of the first dozen.
  let found = null, least = Infinity, tried = 0;
  for (const { park, gateX } of choices) {
    const route = findRoute(land, gateX, park);
    if (!route) continue;
    const strain = strainOf(land, route, park);
    if (strain < least) { least = strain; found = { route, park }; }
    if (!strain || ++tried === 12) break;
  }
  if (plots.size > 32) plots.clear();
  plots.set(signature, found);
  return found;
}
