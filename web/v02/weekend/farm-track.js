import { DAY, rainfallRate, solarFactor } from './weather.js';
import { layoutOf, roadOf } from './road-layout.js';
import { trackForLand } from './road-planner.js';
import { elevationAt } from './elevation.js';

// The farm track between the gate and the parked cars wears, gets wet, dries and grows back.
// s.mainRoad = {version, route, park, revision, sections}; road-layout.js explains the first three.
// Each section is SECTION metres of track:
//   bare    0..1  how much of the wheel lines is bare earth
//   spread  0..1  how far the wear reaches beyond a single lane
//   rut     mm    depth of the wheel ruts
//   wet     mm    water held in the top of the soil
//   gravel  mm    stone pressed into the wheel lines
//   drained, wide 0 or 1, made by residents
// track-works.js adds: works, plan (a line being cut), former (one growing over), tend.
// Rates and their sources are in docs/farm-track.md.
export const SECTION = 4;
export const GRAVEL_DEPTH = 120;
const HOLDS = 40, FIRM_BELOW = 14, SOAKED = 34, DEEPEST_RUT = 300;
// Rut depth added by one pass, in mm, on dry and on soaked earth.
export const PASS = {
  car: { dry: .2, soaked: 4, bare: .05 },
  truck: { dry: 1, soaked: 22, bare: .12 },
};
const clamp = (n, low = 0, high = 1) => Math.max(low, Math.min(high, n));
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

export const freshSection = (bare, spread) => ({ bare, spread, rut: 0, wet: 6, gravel: 0, drained: 0, wide: 0 });
export function newTrack(route = null, park = [0, 0], bare = .72, spread = 0) {
  const { length } = layoutOf(route, park);
  // Tyres never wear a line evenly: soft and stony stretches differ from the first day.
  return { version: 1, route, park, revision: 0, sections: Array.from({ length: Math.ceil(length / SECTION) }, (_, i) =>
    freshSection(Math.round(100 * clamp(bare + .14 * Math.sin(i * 1.9 + park[0]))) / 100, spread)) };
}
// Lays the track of a new plot and brings the friends, their supplies and the cars to its end.
export function layFarmTrack(s) {
  if (!s.landSeed || s.stage !== 'arrival' || s.camp) return s;
  const found = trackForLand(s);
  if (!found) return s;
  const [column, row] = found.park, [oldColumn, oldRow] = s.mainRoad?.park ?? [0, 0];
  s.mainRoad = newTrack(found.route, found.park);
  for (const r of s.people) { r.x += column - oldColumn; r.z += row - oldRow; }
  s.stock = { x: s.stock.x + column - oldColumn, z: s.stock.z + row - oldRow };
  return s;
}

const slopes = new WeakMap();
// Fall along each section, as rise over run. Water leaves a sloping track by itself.
function grades(s) {
  const road = roadOf(s), pads = s.terrainPads, known = slopes.get(road);
  if (known?.pads === pads && known.count === pads?.length && known.seed === s.elevationSeed) return known.values;
  const height = (d) => { const p = road.along(d); return elevationAt(p.x, p.z, s.elevationSeed, pads); };
  const values = s.mainRoad.sections.map((_, i) => Math.abs(height((i + 1) * SECTION) - height(i * SECTION)) / SECTION);
  slopes.set(road, { pads, count: pads?.length, seed: s.elevationSeed, values });
  return values;
}

// 0 when the ground carries a vehicle, 1 when it is mud. Stone spreads the load.
export function softness(section) {
  return ease((section.wet - FIRM_BELOW) / (SOAKED - FIRM_BELOW)) * (1 - .88 * clamp(section.gravel / GRAVEL_DEPTH));
}
export function trackStep(s, dt) {
  const track = s.mainRoad;
  if (!track) return;
  const days = dt / DAY, rain = rainfallRate(s) * 24 * days, fall = grades(s);
  const dries = 3.5 * solarFactor(s) * days;
  track.sections.forEach((q, i) => {
    const shed = .3 + Math.min(.3, fall[i] * 4) + .35 * q.drained;
    // Water standing in ruts keeps soaking in long after the rain.
    const seeps = q.drained ? .6 : q.rut > 60 ? .16 : .25;
    q.wet = clamp(q.wet + rain * (1 - shed) - dries - q.wet * seeps * days, 0, HOLDS);
    // Grass creeps back over ground nothing drives on: half of it in about seven weeks.
    q.bare *= 1 - .015 * days;
    q.spread *= 1 - .02 * days;
    q.rut *= 1 - .002 * days;
  });
  const old = track.former?.sections;
  if (!old) return;
  for (const q of old) { q.bare *= 1 - .015 * days; q.spread *= 1 - .02 * days; q.rut *= 1 - .004 * days; }
  if (old.every(q => q.bare < .08 && q.spread < .08)) delete track.former;
}
// Walkers lose the easy going of the track while it is mud. True when that has just changed.
export function footingChanged(s) {
  const track = s.mainRoad, soft = track.sections.reduce((n, q) => n + softness(q), 0) / track.sections.length;
  const muddy = soft > (track.muddy ? .35 : .5);
  if (muddy === !!track.muddy) return false;
  if (muddy) track.muddy = true; else delete track.muddy;
  return true;
}
// One vehicle driving the whole length once.
export function recordPass(s, kind) {
  const track = s.mainRoad, pass = PASS[kind];
  if (!track) return;
  for (const q of track.sections) {
    const soft = softness(q), share = q.wide ? .55 : 1;
    q.rut = Math.min(DEEPEST_RUT, q.rut + (pass.dry * (1 - .8 * clamp(q.gravel / GRAVEL_DEPTH)) + (pass.soaked - pass.dry) * soft * soft) * share);
    q.bare += (1 - q.bare) * pass.bare;
    // Drivers steer round deep mud, which is how a track gets wide.
    q.spread += (1 - q.spread) * (q.rut > 80 && soft > .4 ? .12 : .003);
  }
}

export function validTrack(s) {
  const t = s.mainRoad, point = (p) => Array.isArray(p) && p.length === 2 && p.every(n => Number.isFinite(n) && Math.abs(n) <= 128);
  if (!t || t.version !== 1 || !point(t.park) || !t.park.every(Number.isInteger) || !Number.isInteger(t.revision) || t.revision < 0) return false;
  if (t.route !== null && !(Array.isArray(t.route) && t.route.length > 3 && t.route.length <= 400 && t.route.every(point))) return false;
  return [undefined, true].includes(t.muddy) && validSections(t.sections, Math.ceil(layoutOf(t.route, t.park).length / SECTION));
}
export function validSections(sections, count) {
  if (!Array.isArray(sections) || sections.length !== count) return false;
  const within = (n, high) => Number.isFinite(n) && n >= 0 && n <= high;
  return sections.every(q => q && within(q.bare, 1) && within(q.spread, 1) && within(q.rut, DEEPEST_RUT) && within(q.wet, HOLDS) &&
    within(q.gravel, 400) && [0, 1].includes(q.drained) && [0, 1].includes(q.wide));
}
