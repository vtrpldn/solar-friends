import { MAP_HALF, MAP_CELLS, CELL_MIN } from "./map-size.js";
// Where the farm track runs. Everything about the entrance follows it: the parked cars, the
// receiving pile, the arrival, deliveries and trips to town.
//
// s.mainRoad holds the track of one village (see farm-track.js for its condition):
//   route  world metres from the gate to the clearing, or null for the original entrance curve
//   park   how many map cells the clearing lies from where the original entrance had it
// Villages saved before tracks had routes keep the original curve and its generous reserve.
export const ROAD_SHIFT = MAP_HALF - 56;
export const PARK_Z = -22 - ROAD_SHIFT;
export const ROAD_END_Z = PARK_Z + 6;
const PARK_X = 1.1;
export function roadCenter(z) {
  const t = Math.max(0, Math.min(1, (PARK_Z - z) / 36));
  return PARK_X - 7 * t * t;
}
// The original entrance reserve.
export function accessRoadAt(column, row, margin = 0) {
  const x = (column - 32) * 2,
    z = (row - 32) * 2;
  if (z < -MAP_HALF || z > ROAD_END_Z) return false;
  const width = z < -MAP_HALF + 12 ? 8.3 : z > PARK_Z - 3 ? 5.6 : 4.5;
  return Math.abs(x - roadCenter(z)) < width + margin;
}
// Metres kept clear on either side of the middle: a loaded truck is 2.4 m wide and swings on bends.
export const LANE_RESERVE = 2.3;
export const CLEARING = { side: 6.6, before: 5, after: 6 };

const LEGACY_ROUTE = Array.from({ length: 12 }, (_, i) => {
  const z = -MAP_HALF + (PARK_Z + MAP_HALF) * i / 11;
  return [roadCenter(z), z];
});
const LEGACY_PARK = [0, 0];

// Smooth curve through the saved points, one point about every metre.
function survey(route) {
  const points = [];
  const at = (i) => route[Math.max(0, Math.min(route.length - 1, i))];
  for (let i = 0; i < route.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1])));
    for (let j = 0; j < steps; j++) {
      const t = j / steps, curve = (k) => .5 * (2 * b[k] + (c[k] - a[k]) * t +
        (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      points.push({ x: curve(0), z: curve(1) });
    }
  }
  points.push({ x: route.at(-1)[0], z: route.at(-1)[1] });
  let length = 0;
  points.forEach((p, i) => { if (i) length += Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z); p.d = length; });
  return { points, length };
}

function createLayout(route, park) {
  const { points, length } = survey(route || LEGACY_ROUTE);
  const centre = { x: PARK_X + park[0] * 2, z: PARK_Z + park[1] * 2 };
  // Points of the line by ten-metre square, so asking about one spot looks at a handful.
  const near = new Map(), key = (x, z) => Math.floor(x / 10) * 1000 + Math.floor(z / 10);
  points.forEach((p, i) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const k = key(p.x + a * 10, p.z + b * 10);
      if (!near.has(k)) near.set(k, []);
      if (near.get(k).at(-1) !== i) near.get(k).push(i);
    }
  });
  // How far a spot lies from the middle of the lane and how far along it, or null beyond ten metres.
  function locate(x, z) {
    let best = null;
    for (const i of near.get(key(x, z)) || []) {
      if (i === points.length - 1) continue;
      const a = points[i], b = points[i + 1], dx = b.x - a.x, dz = b.z - a.z, step = dx * dx + dz * dz;
      const t = step ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / step)) : 0;
      const off = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      if (!best || off < best.off) best = { off, d: a.d + (b.d - a.d) * t, side: Math.sign((x - a.x) * dz - (z - a.z) * dx) || 1 };
    }
    return best;
  }
  function along(d) {
    if (d <= 0) return { x: points[0].x, z: points[0].z + d, dx: 0, dz: 1 };
    if (d >= length) return { x: points.at(-1).x, z: points.at(-1).z, dx: 0, dz: 1 };
    let low = 0, high = points.length - 1;
    while (high - low > 1) { const mid = (low + high) >> 1; if (points[mid].d <= d) low = mid; else high = mid; }
    const a = points[low], b = points[high], span = b.d - a.d || 1, t = Math.min(1, (d - a.d) / span);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / span, dz: (b.z - a.z) / span };
  }
  // Metres from the reserved ground (negative inside it).
  function clearance(x, z) {
    if (z < -MAP_HALF) return Infinity;
    const spot = locate(x, z);
    const lane = spot ? spot.off - LANE_RESERVE : Infinity;
    const side = Math.abs(x - centre.x) - CLEARING.side;
    const deep = Math.max(centre.z - CLEARING.before - z, z - centre.z - CLEARING.after);
    return Math.min(lane, Math.max(side, deep));
  }
  // Routes, placement and planting ask about the same half cells over and over.
  const SIDE = MAP_CELLS * 2 + 1, known = new Float32Array(SIDE * SIDE).fill(NaN);
  function reserved(column, row, margin = 0) {
    if (!route) return accessRoadAt(column, row, margin);
    const i = (column - CELL_MIN) * 2, j = (row - CELL_MIN) * 2;
    if (!Number.isInteger(i) || !Number.isInteger(j) || i < 0 || j < 0 || i >= SIDE || j >= SIDE)
      return clearance((column - 32) * 2, (row - 32) * 2) < margin;
    const at = i + j * SIDE;
    if (known[at] !== known[at]) known[at] = clearance((column - 32) * 2, (row - 32) * 2);
    return known[at] < margin;
  }
  return { original: !route, points, length, park, centre, gate: points[0], locate, along, reserved,
    exit: route ? { x: Math.round(32 + points[0].x / 2), z: CELL_MIN + 1 } : { x: 29, z: CELL_MIN + 1 },
    // The two parked cars fill these cells; a car shelter can only stand over them.
    parking: { x: 31 + park[0], z: 20 - ROAD_SHIFT / 2 + park[1], size: [4, 3], rotation: 0 } };
}
const LEGACY = createLayout(null, LEGACY_PARK);
const layouts = new WeakMap();
// A route array is never edited in place: a new line is a new array.
export function layoutOf(route, park = LEGACY_PARK) {
  if (!route) return LEGACY;
  if (!layouts.has(route)) layouts.set(route, createLayout(route, park));
  return layouts.get(route);
}
export const roadOf = (s) => layoutOf(s?.mainRoad?.route, s?.mainRoad?.park);
export const trackAt = (s, column, row, margin = 0) => roadOf(s).reserved(column, row, margin);
// The ground a line still being cut will need as well.
export const trackOrPlanAt = (s, column, row, margin = 0) => trackAt(s, column, row, margin) ||
  !!s?.mainRoad?.plan && layoutOf(s.mainRoad.plan.route, s.mainRoad.plan.park).reserved(column, row, margin);
export const parkingSite = (s) => roadOf(s).parking;
// Where people step off the land to catch the bus, cycle or leave.
export const roadExit = (s) => roadOf(s).exit;

// A vehicle `d` metres from the gate. Parked vehicles stand beside the end of the lane, so the
// sideways offset grows over the last stretch.
const SWING = 12;
export function drivePose(road, d, side = 0, outgoing = false) {
  const p = road.along(d), t = Math.max(0, Math.min(1, (d - road.length + SWING) / SWING));
  const ease = t * t * (3 - 2 * t), slope = t > 0 && t < 1 ? side * 6 * t * (1 - t) / SWING : 0;
  const hx = p.dx + p.dz * slope, hz = p.dz - p.dx * slope;
  return { x: p.x + p.dz * side * ease, z: p.z - p.dx * side * ease, yaw: Math.atan2(outgoing ? -hx : hx, outgoing ? -hz : hz) };
}
