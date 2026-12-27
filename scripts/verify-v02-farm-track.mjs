// The farm track: every map gets one, traffic and rain wear it, residents work on it, it can move,
// and all of it survives saving.
import assert from 'node:assert/strict';
import { applySettings, DEFAULT_SETTINGS } from '../web/v02/weekend/world-settings.js';
import { MATERIALS, PROJECTS, arrangeGear, buildNewTrack, createWeekend, enableFastNavigation, planNewTrack, prepareCamp, restoreWithReason, save, storedMaterials, tick } from '../web/v02/weekend/simulation.js';
import { layFarmTrack, recordPass, softness, trackStep } from '../web/v02/weekend/farm-track.js';
import { carDelay, orderWork, quoteWork, cancelWork, trackWorks, truckRefuses } from '../web/v02/weekend/track-works.js';
import { roadOf, trackAt, parkingSite } from '../web/v02/weekend/road-layout.js';
import { orderDelivery } from '../web/v02/weekend/deliveries.js';
import { found } from '../web/v02/weekend/commons.js';
import { ensureNaturalLand } from '../web/v02/weekend/natural-resources.js';
import { riverBankAt } from '../web/v02/weekend/river-layout.js';
import { DAY } from '../web/v02/weekend/weather.js';

const newLand = seed => layFarmTrack(applySettings(createWeekend(seed), { ...DEFAULT_SETTINGS }));
function village(seed = 42) {
  const s = newLand(seed);
  ensureNaturalLand(s, PROJECTS); prepareCamp(s); arrangeGear(s);
  enableFastNavigation(s);
  for (let i = 0; (s.arrivalAnimating || s.unpack) && i < 60000; i++) tick(s, .1);
  assert(!s.unpack, 'the camp is unpacked');
  return s;
}
const saved = (s, what) => { const { state, reason } = restoreWithReason(save(s)); assert(state, `${what}: ${reason}`); return state; };
const dry = s => { s.mainRoad.sections.forEach(q => { q.wet = 0; }); };
function until(s, test, days, message) {
  for (let i = 0; i < days * DAY * 10; i++) { if (test()) return; tick(s, .1); }
  assert(test(), message);
}

// Each map has its own line, off the water, the same every time.
const lines = new Set();
for (const seed of [1, 7, 42, 99, 2718]) {
  const s = newLand(seed), road = roadOf(s);
  assert(s.mainRoad.route, `map ${seed} has a track`);
  assert.deepEqual(newLand(seed).mainRoad, s.mainRoad);
  for (const p of road.points) assert(!riverBankAt(32 + p.x / 2, 32 + p.z / 2, 0, seed), `map ${seed} keeps the track out of the river`);
  assert(trackAt(s, s.stock.x, s.stock.z - 2), 'the supplies lie by the parked cars');
  lines.add(JSON.stringify(s.mainRoad.route));
}
assert.equal(lines.size, 5, 'maps differ');
// Before tracks had routes, everyone had the same curve. Those villages keep it.
{ const old = JSON.parse(save(village(7))); const s = createWeekend(7); delete s.mainRoad;
  const back = saved(s, 'an old save'); assert.equal(back.mainRoad.route, null); assert(old.mainRoad.route); }

// Rain softens it, drains and gravel keep it firm, traffic cuts ruts mostly in the wet.
{
  const s = newLand(42), q = s.mainRoad.sections;
  for (const a of q) { a.wet = 0; a.rut = 0; }
  for (let i = 0; i < 20; i++) recordPass(s, 'car');
  const firm = q[0].rut;
  for (const a of q) { a.wet = 38; a.rut = 0; }
  assert(truckRefuses(s), 'a truck stays off mud');
  for (let i = 0; i < 20; i++) recordPass(s, 'car');
  assert(q[0].rut > firm * 10, 'wet ground ruts far more');
  q[1].wet = 38; q[1].gravel = 120;
  assert(softness(q[1]) < .15 && softness(q[0]) > .9, 'stone carries the load');
  for (const a of q) a.rut = 200;
  assert(carDelay(s).stuck >= 0 && carDelay(s).seconds * .45 > 30, 'deep ruts in mud stop a car');
  for (const a of q) { a.wet = 0; a.rut = 0; }
  assert.equal(carDelay(s).stuck, -1); assert(carDelay(s).seconds < .01, 'a sound track costs no time');
  for (const a of q) { a.wet = 20; a.drained = 0; a.gravel = 0; a.bare = .9; }
  q[2].drained = 1;
  trackStep(s, DAY);
  assert(q[2].wet < q[3].wet, 'drains dry the ground sooner');
  assert(q[3].bare < .9, 'grass comes back');
}

// Work costs hours, and gravel costs stone that has to be there.
const s = village();
dry(s);
for (const a of s.mainRoad.sections) a.rut = 60;
assert.equal(orderWork(s, 'drain', 'worst'), '');
assert(orderWork(s, 'drain', 'all'), 'one job of a kind at a time');
saved(s, 'work on the list');
until(s, () => !trackWorks(s).some(j => j.kind === 'drain'), 6, 'residents dig the drains');
assert.equal(s.mainRoad.sections.filter(q => q.drained).length, 4);
s.materials.stone = 0;
assert.equal(orderWork(s, 'gravel', 'worst'), '');
for (let i = 0; i < 400; i++) { dry(s); tick(s, .1); }
assert(!s.mainRoad.sections.some(q => q.gravel), 'no stone, no gravel');
const need = quoteWork(s, 'gravel', 'worst').stone;
s.materials.stone = need;
until(s, () => { dry(s); return !trackWorks(s).some(j => j.kind === 'gravel'); }, 6, 'residents lay the gravel');
assert.equal(s.materialLedger.entries.filter(e => e.reason === 'farm track').reduce((n, e) => n + e.quantity, 0), -need, 'every pack came out of the stores');
const stone = s.materials.stone;
assert.equal(s.mainRoad.sections.filter(q => q.gravel >= 120).length, 4);

// A truck turned away leaves its load at the gate, and it only counts once carried in.
for (const q of s.mainRoad.sections) { q.wet = 40; q.rut = 60; }
s.delivery = null;
assert(orderDelivery(s, 'stone', false, MATERIALS, storedMaterials(s), 1e9));
s.delivery.left = 18.05;
tick(s, .1);
assert(s.delivery.gate, 'the load waits at the gate');
assert.equal(s.materials.stone, stone);
saved(s, 'a load at the gate');
until(s, () => !s.delivery, 3, 'residents barrow it in');
assert(s.materials.stone >= stone + MATERIALS.stone.quantity);

// Moving the parking: quoted first, cut by residents, and everything follows.
s.mainRoad.tend = false;
for (const j of [...trackWorks(s)]) cancelWork(s, j.id);
const from = s.mainRoad.park, stock = { ...s.stock };
let pick = null;
for (let a = -20; a <= 30; a += 5) for (let b = 0; b <= 40; b += 4) {
  const quote = planNewTrack(s, [a, b]);
  if (!quote.error && (!pick || quote.hours < pick.hours)) pick = quote;
}
assert(pick, 'there is somewhere else to park');
assert(planNewTrack(s, from).error, 'not where the cars already are');
assert(planNewTrack(s, [-60, 0]).error, 'not off the plot');
// Where village agreements are in force, the roda decides this as it does any other move.
{
  const together = saved(s, 'before the proposal');
  assert(found(together));
  assert.match(buildNewTrack(together, pick.plan.park), /^Roda #1/);
  assert(!together.mainRoad.plan, 'nothing is cut before they agree');
  saved(together, 'a track on the agenda');
  enableFastNavigation(together);
  until(together, () => { if (together.commons.queue[0]?.status.startsWith('Agreed')) together.commons.queue[0].delegate = true; return together.mainRoad.plan; }, 2, 'residents agree and, once authorized, start');
}
assert.equal(buildNewTrack(s, pick.plan.park), '');
assert(orderWork(s, 'widen', 'all'), 'the old line is left alone meanwhile');
saved(s, 'a line being cut');
until(s, () => { dry(s); return !s.mainRoad.plan; }, 12, 'residents cut the new track');
assert.deepEqual(s.mainRoad.park, pick.plan.park);
assert.deepEqual(s.stock, { x: stock.x + pick.plan.park[0] - from[0], z: stock.z + pick.plan.park[1] - from[1] });
assert(s.mainRoad.former, 'grass still has to take back the old line');
assert.equal(parkingSite(s).x, 31 + pick.plan.park[0]);
const back = saved(s, 'after the move');
enableFastNavigation(back);
for (let i = 0; i < 600; i++) { tick(s, .1); tick(back, .1); }
assert.deepEqual(back.mainRoad, s.mainRoad, 'a reload changes nothing');
assert(!s.people.some(r => r.action === 'blocked'), 'nobody is shut in by the parked cars');
// Damaged saves are refused.
for (const spoil of [t => { t.sections.pop(); }, t => { t.sections[0].rut = 1e9; }, t => { t.works = [{ id: 1, kind: 'fly', steps: [], work: 0 }]; }, t => { t.plan = { route: null, park: [0, 0] }; }]) {
  const bad = JSON.parse(save(s)); spoil(bad.mainRoad);
  assert.equal(restoreWithReason(JSON.stringify(bad)).state, null);
}
console.log('PASS: the farm track wears, floods, gets worked on, moves and saves.');
