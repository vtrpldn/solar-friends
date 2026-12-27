import { HOUR } from './weather.js';
import { MAP_CELLS, CELL_MIN } from './map-size.js';
import { layoutOf, roadOf } from './road-layout.js';
import { clearingError, findRoute, parkCentre } from './road-planner.js';
import { SECTION, GRAVEL_DEPTH, freshSection, softness, validSections } from './farm-track.js';

// Work on the farm track: what it costs, who does it and what it changes. The jobs wait in
// s.mainRoad.works and are done one 4 m section at a time, so half a job is still worth having.
//   {id, kind, steps, work, paid?, auto?, status?}
// `steps` are the sections left to do. A new line ends with the two steps CLEAR and MOVE.
// Rates are the ILO's for labour-based road works; docs/farm-track.md gives the sources.
export const TRACK_WORKS = {
  carry: { name: 'Carry the delivery in from the gate', crew: 2 },
  fill: { name: 'Fill the ruts', crew: 2, dry: true },
  drain: { name: 'Dig drains', crew: 2 },
  gravel: { name: 'Lay gravel', crew: 2, dry: true },
  widen: { name: 'Widen the track', crew: 2, dry: true },
  build: { name: 'Cut the new track', crew: 3, dry: true },
};
const CLEAR = -1, MOVE = -2;
// Work in an eight-hour day: m2 of bush cleared and stumps grubbed, m3 dug, spread, compacted.
const DAY_RATE = { clear: 200, grub: 175, dig: 3.5, spread: 13.5, compact: 9 };
const HAUL = [[20, 8.5], [40, 7], [60, 6.5], [80, 5.5], [100, 5], [Infinity, 4.5]];
const hours = (rate, amount) => 8 * amount / rate;
const haulHours = (metres, m3) => hours(HAUL.find(([far]) => metres <= far)[1], m3);
const level = (m3) => hours(DAY_RATE.dig, m3) + hours(DAY_RATE.spread, m3) + hours(DAY_RATE.compact, m3);
const strip = (m2) => hours(DAY_RATE.clear, m2) + hours(DAY_RATE.grub, m2);

export const PACK_KG = 20, PACK_M3 = .012;
const WHEEL_STRIPS = 2 * .7; // metres of width under both wheel lines
export const packsFor = (q) => Math.ceil(WHEEL_STRIPS * SECTION * Math.max(0, GRAVEL_DEPTH - q.gravel) / 1000 / PACK_M3);
const CLEARING_M2 = 145, BARROW_KG = 60, BARROW_METRES = 50 / 60 * 3600, HANDLING = 3 / 60;
const barrowHours = (kg, metres) => Math.ceil(kg / BARROW_KG) * (2 * metres / BARROW_METRES + HANDLING);

const NEEDS = {
  fill: (q) => q.rut > 15 && q.rut,
  drain: (q) => !q.drained && 1 + q.wet + q.rut,
  gravel: (q) => q.gravel < GRAVEL_DEPTH * .75 && 1 + q.rut + 60 * softness(q),
  widen: (q) => !q.wide && 1 + q.rut + 60 * q.spread,
};
// Felling and cutting up one tree, digging out its stump and wheeling the wood to the pile.
const TREE_HOURS = 5;
function stepHours(s, kind, step, plan) {
  if (kind === 'build' && step !== MOVE) return groundHours(step) + TREE_HOURS * plan.trees.filter(([, at]) => at === step).length;
  if (step === MOVE) return barrowHours(plan.supplies, plan.away);
  const q = s.mainRoad.sections[step];
  if (kind === 'fill') return level(Math.max(.03, 2 * .35 * SECTION * q.rut / 1000));
  if (kind === 'drain') return hours(DAY_RATE.dig, .15 * SECTION);
  if (kind === 'gravel') {
    const m3 = packsFor(q) * PACK_M3, metres = roadOf(s).length - (step + .5) * SECTION;
    return haulHours(metres, m3) + hours(DAY_RATE.spread, m3) + hours(DAY_RATE.compact, m3);
  }
  return strip(1.5 * SECTION) + level(1.5 * SECTION * .1);
}
// Bush, stumps and an even bed 3 m wide. The clearing needs less earth moved than a hillside lane.
const groundHours = (step) => step === CLEAR ? strip(CLEARING_M2) + level(CLEARING_M2 * .04) : strip(4.6 * SECTION) + level(3 * SECTION * .08);
const jobHours = (s, job) => job.kind === 'carry' ? s.delivery?.gate?.hours ?? 0
  : job.steps.reduce((n, step) => n + stepHours(s, job.kind, step, s.mainRoad.plan), 0);
export const hoursLeft = (s, job) => Math.max(0, jobHours(s, job) - job.work / HOUR);

const works = (s) => s.mainRoad.works ??= [];
export const trackWorks = (s) => s.mainRoad?.works ?? [];
const STRETCH = 4; // sections in the worst stretch
// The sections a job would cover: all that need it, or the neediest 16 m.
export function stretchFor(s, kind, scope = 'all') {
  const need = s.mainRoad.sections.map((q) => NEEDS[kind](q) || 0);
  let list = need.map((n, i) => i).filter(i => need[i]);
  if (scope === 'worst' && list.length > STRETCH) {
    let best = 0, most = -1;
    for (let i = 0; i + STRETCH <= need.length; i++) {
      const sum = need.slice(i, i + STRETCH).reduce((a, b) => a + b, 0);
      if (sum > most) { most = sum; best = i; }
    }
    list = list.filter(i => i >= best && i < best + STRETCH);
  }
  // From the parked cars outwards, over the stretch already finished.
  return list.reverse();
}
// The last section is cut short where the track ends.
export const stretchMetres = (s, steps) => Math.round(Math.min(roadOf(s).length, steps.length * SECTION));
export function quoteWork(s, kind, scope) {
  const steps = stretchFor(s, kind, scope);
  return { steps, metres: stretchMetres(s, steps), hours: steps.reduce((n, i) => n + stepHours(s, kind, i), 0),
    stone: kind === 'gravel' && s.mode !== 'sandbox' ? steps.reduce((n, i) => n + packsFor(s.mainRoad.sections[i]), 0) : 0 };
}
function addJob(s, job) {
  const id = 1 + works(s).reduce((n, j) => Math.max(n, j.id), 0);
  works(s).push({ id, work: 0, ...job });
}
export function orderWork(s, kind, scope) {
  if (s.stage !== 'playing' || !NEEDS[kind]) return 'Road work is not available yet.';
  if (s.mainRoad.plan) return 'The new track is being cut. Improve it once it is open.';
  const known = works(s).find(j => j.kind === kind);
  if (known && !known.auto) return 'This is already on the work list.';
  const { steps } = quoteWork(s, kind, scope);
  if (!steps.length) return 'The track does not need this now.';
  if (known) { delete known.auto; known.steps = [...known.steps, ...steps.filter(i => !known.steps.includes(i))]; }
  else addJob(s, { kind, steps });
  return '';
}
export function cancelWork(s, id) {
  const job = works(s).find(j => j.id === id);
  if (!job || job.kind === 'carry') return null;
  s.mainRoad.works = works(s).filter(j => j !== job);
  for (const r of s.people) if (r.trackJob === id) release(r);
  if (job.kind === 'build') delete s.mainRoad.plan;
  return job;
}
function release(r) {
  delete r.trackJob;
  delete r.trackEnd; delete r.trackSince;
  if (r.action === 'roadwork') { r.action = 'idle'; r.walk = []; r.target = null; }
}

// ---- Vehicles on a bad surface -------------------------------------------------------------
export const BOGS = { rut: 130, soft: .5 }, TRUCK_LIMIT = { rut: 180, soft: .6 }, DIG_OUT_MINUTES = 35;
const CAR_SPEED = 4.2; // metres a second on a sound track
const REAL = 27;       // seconds of village time in one second of simulation
// How long a car is held up on its way over the track, in simulation seconds, and where it sinks in.
export function carDelay(s) {
  let extra = 0, stuck = -1;
  s.mainRoad.sections.forEach((q, i) => {
    const soft = softness(q), speed = Math.max(.8, CAR_SPEED * (1 - .6 * soft) * (1 - .6 * Math.min(1, q.rut / 200)));
    extra += SECTION / speed - SECTION / CAR_SPEED;
    if (q.rut > BOGS.rut && soft > BOGS.soft && (stuck < 0 || q.rut > s.mainRoad.sections[stuck].rut)) stuck = i;
  });
  return { seconds: extra / REAL + (stuck >= 0 ? DIG_OUT_MINUTES / .45 : 0), stuck };
}
export const truckRefuses = (s) => !!s.mainRoad?.sections.some(q => softness(q) > TRUCK_LIMIT.soft || q.rut > TRUCK_LIMIT.rut);
// The driver tips the load inside the gate and residents bring it in by wheelbarrow.
export function dropAtGate(s, kg) {
  const metres = roadOf(s).length;
  s.delivery.gate = { hours: Math.round(100 * barrowHours(kg, metres)) / 100 };
  s.delivery.left = 0;
  addJob(s, { kind: 'carry', steps: [] });
}

// ---- A new line ----------------------------------------------------------------------------
const NEAR_OLD = 1.6;
// `blocked(column,row)`: what stands on the land. `supplies`: kg lying at the receiving pile.
// `trees`: {id, x, z} of every standing tree that may be felled for it.
export function planTrack(s, park, { blocked, supplies, trees }) {
  const old = roadOf(s);
  if (park[0] === old.park[0] && park[1] === old.park[1]) return { error: 'The cars already park here.' };
  const land = { landSeed: s.landSeed, elevationSeed: s.elevationSeed, terrainPads: s.terrainPads };
  const error = clearingError(land, park, blocked);
  if (error) return { error };
  const route = findRoute(land, Math.round(old.gate.x * 10) / 10, park, blocked, {
    made: (x, z) => (old.locate(x, z)?.off ?? 9) < 2.2, trees: treeCounter(trees) });
  if (!route) return { error: 'No line from the gate gets here: too steep, too wet or built up.' };
  const plan = { route, park, supplies: Math.round(supplies),
    away: Math.round(Math.hypot(park[0] - old.park[0], park[1] - old.park[1]) * 2) };
  const cut = newSections(s, plan), steps = [...cut, CLEAR, MOVE], line = layoutOf(route, park);
  plan.trees = trees.filter(t => line.reserved(t.x, t.z, .8)).map(t => {
    const spot = line.locate((t.x - 32) * 2, (t.z - 32) * 2), step = spot && spot.off < 4 ? Math.min(sectionCount(line) - 1, Math.floor(spot.d / SECTION)) : CLEAR;
    return [t.id, cut.includes(step) ? step : CLEAR];
  });
  return { plan, steps, length: line.length, trees: plan.trees.length, hours: steps.reduce((n, i) => n + stepHours(s, 'build', i, plan), 0) };
}
function treeCounter(trees) {
  const near = new Map();
  for (const t of trees) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const key = `${t.x + a},${t.z + b}`;
    near.set(key, (near.get(key) || 0) + 1);
  }
  return (column, row) => near.get(`${column},${row}`) || 0;
}
const middle = (road, i) => road.along(Math.min(road.length, (i + .5) * SECTION));
const sectionCount = (road) => Math.ceil(road.length / SECTION);
// Which section of the present track lies under section i of the new one, or -1.
function shared(old, road, i) {
  const p = middle(road, i), spot = old.locate(p.x, p.z);
  return spot && spot.off < NEAR_OLD ? Math.min(sectionCount(old) - 1, Math.floor(spot.d / SECTION)) : -1;
}
function newSections(s, plan) {
  const old = roadOf(s), road = layoutOf(plan.route, plan.park);
  return Array.from({ length: sectionCount(road) }, (_, i) => i).filter(i => shared(old, road, i) < 0);
}
export function startTrack(s, { plan, steps }) {
  if (s.mainRoad.plan) return 'A new track is already being cut.';
  if (s.stage !== 'playing' || s.unpack) return 'Finish unpacking the camp first.';
  s.mainRoad.plan = plan;
  for (const job of [...works(s)]) if (job.kind !== 'carry') cancelWork(s, job.id);
  s.mainRoad.plan = plan;
  addJob(s, { kind: 'build', steps });
  return '';
}
const stockAt = (s, park) => ({ x: s.stock.x + park[0] - s.mainRoad.park[0], z: s.stock.z + park[1] - s.mainRoad.park[1] });
// The cars, the receiving pile and everyone's way in move over in one go, once nothing is on the road.
export function openTrack(s) {
  const track = s.mainRoad, { route, park } = track.plan, old = roadOf(s), road = layoutOf(route, park);
  const kept = new Set();
  const sections = Array.from({ length: sectionCount(road) }, (_, i) => {
    const from = shared(old, road, i);
    if (from < 0) return { ...freshSection(.85, .25), wet: 8 };
    kept.add(from);
    return { ...track.sections[from] };
  });
  // Grass takes back what nobody drives on any more.
  track.former = { route: track.route, park: track.park, sections: track.sections.map((q, i) => kept.has(i) ? freshSection(0, 0) : { ...q }) };
  s.stock = stockAt(s, park);
  Object.assign(track, { route, park, sections, revision: track.revision + 1 });
  delete track.plan;
}

// ---- Doing the work ------------------------------------------------------------------------
// Ruts are filled before they catch a car, once the ground is dry enough to pack.
export const FILL_AT = 80;
export function trackWorksStep(s) {
  const track = s.mainRoad;
  if (s.stage !== 'playing' || track.tend === false || track.plan || works(s).some(j => j.kind === 'fill')) return;
  if (!track.sections.some(q => q.rut > FILL_AT)) return;
  addJob(s, { kind: 'fill', auto: true, steps: track.sections.map((q, i) => i).filter(i => track.sections[i].rut > FILL_AT / 2).reverse() });
}
function apply(s, kind, step) {
  const q = s.mainRoad.sections[step];
  if (!q || kind === 'build') return;
  if (kind === 'fill') { q.rut = 0; q.bare = Math.max(q.bare, .85); }
  if (kind === 'drain') q.drained = 1;
  if (kind === 'gravel') { q.gravel = GRAVEL_DEPTH; q.rut = Math.min(q.rut, 10); }
  if (kind === 'widen') { q.wide = 1; q.rut *= .5; }
}
// Where the hands are needed: along the section, at the clearing, or between the gate and the pile.
export function workPoint(s, r, job, free = () => true) {
  const place = s.people.filter(o => o.trackJob === job.id && o.id < r.id).length;
  const plan = s.mainRoad.plan, road = job.kind === 'build' ? layoutOf(plan.route, plan.park) : roadOf(s), step = job.steps[0];
  const ends = job.kind === 'carry' ? [road.along(9), s.stock] : step === MOVE ? [s.stock, haulTo.get(job) || s.stock] : null;
  if (ends) {
    const end = ends[r.trackEnd ? 1 : 0];
    return end.dx === undefined ? end : { x: 32 + end.x / 2 + place * .5, z: 32 + end.z / 2 };
  }
  const p = step === CLEAR ? { ...parkCentre(plan.park), dx: 0, dz: 1 } : middle(road, step);
  // The parked cars take up the middle of the clearing, so the last metres are worked from behind them.
  let point;
  for (let i = place; i < place + STANDS.length; i++) {
    const [side, on] = STANDS[i % STANDS.length];
    point = { x: 32 + Math.round(p.x + p.dz * side + p.dx * on) / 2, z: 32 + Math.round(p.z - p.dx * side + p.dz * on) / 2 };
    if (free(point)) break;
  }
  return point;
}
// Finding a place to stand asks for a route, so it is kept for as long as the section lasts.
const standing = new WeakMap(), haulTo = new WeakMap();
function standFor(s, r, job, api) {
  if (job.steps[0] === MOVE && !haulTo.has(job)) {
    // The parked cars may still stand where the pile will be, when the parking only shifts a little.
    const to = stockAt(s, s.mainRoad.plan.park);
    haulTo.set(job, [0, 2, 4, -4, -8].map(dz => ({ x: to.x, z: to.z + dz })).find(api.free) || s.stock);
  }
  if (job.kind === 'carry' || job.steps[0] === MOVE) return workPoint(s, r, job);
  const known = standing.get(r), step = job.steps[0], { revision } = s.mainRoad;
  if (known?.job === job && known.step === step && known.revision === revision) return known.point;
  const point = workPoint(s, r, job, api.free);
  standing.set(r, { job, step, revision, point });
  return point;
}
const STANDS = [[1, -1], [-1, 1], [1, 1.5], [0, -3], [0, -5], [1, -7], [-1, -9], [0, 5]];
const vehiclesHere = (s) => [s.trip, s.secondTrip].some(t => t && t.phase !== 'away') || s.delivery?.left < 60 || !!s.truckLeaving;
export function workWaits(s, job) {
  if (job.kind === 'build' && job.steps[0] === MOVE && vehiclesHere(s)) return 'Waiting for the cars and the truck to be off the track';
  const q = job.kind === 'build' ? s.mainRoad.sections.at(-1) : s.mainRoad.sections[job.steps[0]];
  if (TRACK_WORKS[job.kind].dry && q && softness(q) > .35) return 'Waiting for the ground to dry enough to pack';
  return '';
}
// One turn of a resident on the road. `api`: go, free, stone, takeStone, practise, tire, say, begin, opened, and
// `fell(ids)`; `walks`, false for the resident the player walks as.
export function trackWorkTurn(s, r, dt, api, only) {
  const list = trackWorks(s);
  if (!list.length || r.cargo || r.operation || r.energy < 25) { if (r.trackJob) release(r); return false; }
  const others = (job) => s.people.filter(o => o !== r && o.trackJob === job.id && o.action === 'roadwork').length;
  const fits = (job) => {
    if (only && job !== only) return false;
    // Routine filling waits for spare hands. A load at the gate and what was asked for do not.
    if (job.auto && r.job && r.trackJob !== job.id) return false;
    if (others(job) >= (job.auto ? 1 : TRACK_WORKS[job.kind].crew)) return false;
    job.status = workWaits(s, job);
    if (job.status || (job.retry || 0) > s.time) return false;
    if (job.kind !== 'gravel' || job.paid || s.mode === 'sandbox') return true;
    const packs = packsFor(s.mainRoad.sections[job.steps[0]]);
    if (!packs || api.stone() >= packs) return true;
    job.status = 'Needs ' + packs + ' stone packs for the next ' + SECTION + ' m';
    return false;
  };
  const job = list.find(j => j.id === r.trackJob && fits(j)) || [...list].sort((a, b) => (b.kind === 'carry') - (a.kind === 'carry') || !!a.auto - !!b.auto || a.id - b.id).find(fits);
  if (!job) { if (r.trackJob) release(r); return false; }
  if (r.trackJob !== job.id) { r.trackJob = job.id; r.trackEnd = false; r.job = null; r.workSpot = null; r.supplyGoal = null; r.linkJob = null; api.begin(r); }
  const point = standFor(s, r, job, api);
  r.action = 'roadwork';
  const there = api.go(s, r, point);
  if (r.action === 'blocked') { job.status = 'Residents cannot reach this stretch'; standing.delete(r); haulTo.delete(job); job.retry = s.time + 30; release(r); r.action = 'idle'; return false; }
  const shuttles = job.kind === 'carry' || job.steps[0] === MOVE;
  if (!there) return true;
  let worked = dt;
  if (shuttles && api.walks && !(job.steps[0] === MOVE && haulTo.get(job) === s.stock)) {
    // With a barrow the walking is the work, so each end credits the way there, but not a stop for lunch.
    const ends = [0, 1].map(end => workPoint(s, { ...r, trackEnd: !!end }, job)), way = Math.hypot(ends[0].x - ends[1].x, ends[0].z - ends[1].z);
    worked = r.trackSince === undefined ? dt : Math.min(s.time - r.trackSince, way * 1.6 + 5);
    r.trackSince = s.time;
    r.trackEnd = !r.trackEnd;
  }
  if (job.kind === 'gravel' && !job.paid) {
    if (s.mode !== 'sandbox') api.takeStone(packsFor(s.mainRoad.sections[job.steps[0]]));
    job.paid = true;
  }
  job.work += worked * api.practise(r, worked);
  r.work += dt;
  r.energy = Math.max(0, r.energy - dt * api.tire);
  finishSteps(s, r, job, api);
  return true;
}
function finishSteps(s, r, job, api) {
  const done = () => { s.mainRoad.works = trackWorks(s).filter(j => j !== job); for (const o of s.people) if (o.trackJob === job.id) release(o); };
  if (job.kind === 'carry') {
    if (job.work < (s.delivery?.gate?.hours ?? 0) * HOUR) return;
    if (s.delivery?.gate) s.delivery.gate.done = true;
    done();
    api.say(`${r.name} brought in the last of the load the truck left at the gate.`);
    return;
  }
  const step = job.steps[0], needed = stepHours(s, job.kind, step, s.mainRoad.plan) * HOUR;
  if (job.work < needed) return;
  if (job.kind === 'build' && step !== MOVE) api.fell(s.mainRoad.plan.trees.filter(([, at]) => at === step).map(([id]) => id));
  apply(s, job.kind, step);
  job.work = 0; delete job.paid;
  job.steps = job.steps.slice(1);
  if (job.steps.length) return;
  if (job.kind === 'build') { openTrack(s); api.opened(); }
  done();
  if (!job.auto) api.say({
    fill: `${r.name} packed the last of the ruts. The track is even again.`,
    drain: `${r.name} finished the ditches. Rain now runs off the track instead of soaking it.`,
    gravel: `${r.name} raked out the last barrow of stone. That stretch will no longer turn to mud.`,
    widen: `${r.name} finished widening the track. Wheels no longer all follow the same line.`,
    build: 'The new track is open. The cars and the receiving pile have moved to its end.',
  }[job.kind]);
}

// ---- What the panel and the alerts say -----------------------------------------------------
export function trackState(s) {
  const { sections } = s.mainRoad, of = (test) => sections.filter(test).length / sections.length;
  const soft = Math.max(...sections.map(softness)), rut = Math.max(...sections.map(q => q.rut)), { stuck, seconds } = carDelay(s);
  const refused = truckRefuses(s);
  return { length: roadOf(s).length, soft, rut, stuck: stuck >= 0, delayMinutes: seconds * .45, refused,
    drained: of(q => q.drained), gravel: of(q => q.gravel >= GRAVEL_DEPTH * .5), wide: of(q => q.wide),
    title: stuck >= 0 ? 'Cars sink in' : refused ? 'Too soft for the truck' : soft > .35 ? 'Muddy' : rut > FILL_AT ? 'Rutted' : rut > 30 ? 'Worn' : 'Sound' };
}

export function validWorks(s) {
  const t = s.mainRoad, within = (n, high) => Number.isFinite(n) && n >= 0 && n <= high;
  const line = (p) => p && layoutOk(p) && within(p.supplies, 1e7) && within(p.away, MAP_CELLS * 4) &&
    Array.isArray(p.trees) && p.trees.every(t => Array.isArray(t) && t.length === 2 && t.every(Number.isInteger));
  const layoutOk = ({ route, park }) => Array.isArray(park) && park.length === 2 && park.every(n => Number.isInteger(n) && Math.abs(n) <= MAP_CELLS - CELL_MIN) &&
    (route === null || Array.isArray(route) && route.length > 3 && route.length <= 400 && route.every(p => Array.isArray(p) && p.length === 2 && p.every(n => Number.isFinite(n) && Math.abs(n) <= MAP_CELLS)));
  if (t.tend !== undefined && typeof t.tend !== 'boolean') return false;
  if (t.plan !== undefined && !(line(t.plan) && t.plan.route)) return false;
  if (t.former !== undefined && !(t.former && layoutOk(t.former) && validSections(t.former.sections, sectionCount(layoutOf(t.former.route, t.former.park))))) return false;
  if (t.works === undefined) return !t.plan && !s.delivery?.gate;
  if (!Array.isArray(t.works) || t.works.length > 8 || new Set(t.works.map(j => j?.id)).size !== t.works.length) return false;
  if (!!t.plan !== t.works.some(j => j?.kind === 'build')) return false;
  const gate = s.delivery?.gate;
  if (gate !== undefined && !(gate && within(gate.hours, 1000) && [undefined, true].includes(gate.done))) return false;
  if (!!(gate && !gate.done) !== t.works.some(j => j?.kind === 'carry')) return false;
  const count = sectionCount(t.plan ? layoutOf(t.plan.route, t.plan.park) : roadOf(s));
  return t.works.every(j => j && Object.hasOwn(TRACK_WORKS, j.kind) && Number.isInteger(j.id) && within(j.work, 1e7) && Array.isArray(j.steps) &&
    (j.kind === 'carry' ? !j.steps.length : j.steps.length > 0) &&
    new Set(j.steps).size === j.steps.length && j.steps.every(i => Number.isInteger(i) && i < count && i >= (j.kind === 'build' ? MOVE : 0)));
}
