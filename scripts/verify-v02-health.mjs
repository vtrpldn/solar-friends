// Accidents, colds, first aid, care visits, the health post, the care room and the herb bed.
import assert from 'node:assert/strict';
import {village, advance, advanceUntil, DAY, HOUR} from './fixtures.mjs';
import {save, restoreWithReason, MATERIALS, PROJECTS} from '../web/v02/weekend/simulation.js';
import * as H from '../web/v02/weekend/health.js';
import {careErrand} from '../web/v02/weekend/care-visits.js';
import {workPace, mood} from '../web/v02/weekend/wellbeing.js';

const quiet = {say() {}, note() {}};
const hurt = (s, r, more) => { r.health = {risk: 0, hurts: 1, colds: 0, hurt: {kind: 'cut', since: s.time, care: 0, ...more}}; H.setRest(s, H.healthPlan(s).rest); return r; };
const reload = s => { const r = restoreWithReason(save(s)); assert.ok(r.state, 'save reloads: ' + r.reason); };

// --- Accidents follow the hours worked, and risky hours use them up faster. ---
{
  const count = change => {
    const {s} = village(); let n = 0;
    for (const r of s.people) {
      r.practice = {building: 2000 * HOUR}; change(s, r);
      for (let i = 0; i < 40000; i++) { // 4,000 hours each
        if (H.workRisk(s, r, HOUR / 10, () => ({field: 'building', outdoors: true, label: 'building'}), quiet)) n++;
        delete r.health.hurt;
      }
    }
    return n;
  };
  const calm = count(() => {}), fresh = count((s, r) => { r.practice = {}; }), tiredWet = count((s, r) => { r.energy = 20; s.rain = true; });
  assert.ok(calm >= 2 && calm <= 14, `about one in ${H.ACCIDENT_HOURS} hours when practised and rested: ${calm} in 20,000`);
  assert.ok(fresh > calm * 1.8, `new work is riskier: ${fresh} against ${calm}`);
  assert.ok(tiredWet > calm * 1.6, `tired and wet is riskier: ${tiredWet} against ${calm}`);
  const {s} = village(), r = s.people[0]; s.mode = 'sandbox';
  assert.equal(H.workRisk(s, r, 1e6, () => ({}), quiet), false, 'no accidents in Sandbox');
}

// --- A light cut is washed and covered by its owner, from a dressing in the stores. ---
{
  const {s} = village({materials: {first_aid: 6}});
  advance(s, {seconds: 300});
  const r = hurt(s, s.people[0]);
  assert.ok(!H.laidUp(r));
  advanceUntil(s, () => r.health.hurt.dressed !== undefined, {seconds: HOUR * 12, message: 'they dress the cut'});
  assert.ok(r.health.hurt.covered); assert.equal(s.materials.first_aid, 5, 'one dressing used');
  reload(s);
}
// Without dressings the cut is only washed.
{
  const {s} = village({materials: {first_aid: 0}}); H.healthPlan(s).supplies = 0;
  advance(s, {seconds: 300});
  const r = hurt(s, s.people[0]);
  advanceUntil(s, () => r.health.hurt.dressed !== undefined, {seconds: HOUR * 12, message: 'they wash the cut'});
  assert.ok(!r.health.hurt.covered);
}
// --- Someone with a sprain stays in bed; a friend brings food that leaves the stores. ---
{
  const {s} = village({materials: {meals: 20}});
  advance(s, {seconds: 300});
  const r = hurt(s, s.people[1], {kind: 'sprain'});
  assert.ok(H.laidUp(r)); assert.ok(workPace(s, r) < .6); assert.ok(H.walkPace(r) < .6);
  advanceUntil(s, () => s.people.some(p => p.errand?.kind === 'care'), {seconds: HOUR * 6, message: 'a friend sets out'});
  reload(s);
  const low = mood(s, r);
  advanceUntil(s, () => r.health.visited !== undefined, {seconds: HOUR * 12, message: 'the visit'});
  assert.ok(mood(s, r) > low, 'company helps');
  assert.equal(r.job, null, 'no building from bed');
  advance(s, {seconds: DAY}); reload(s);
  assert.ok(H.laidUp(r));
  H.setRest(s, false); assert.ok(!H.laidUp(r), 'light work ends bed rest');
  // Nobody at odds is sent while someone else is free, and a laid-up friend is not sent at all.
  assert.equal(careErrand.find(s, r, {free: () => true, count: () => 0, sites: () => []})?.list.length ?? 0, 0);
}
// --- A deep cut goes to the health post by day on the bus, and by ambulance with no money. ---
for (const broke of [false, true]) {
  const {s} = village({money: broke ? 0 : 5000, emergencyFood: false});
  advance(s, {seconds: 200});
  const r = hurt(s, s.people[0], {deep: true}), fares = s.finances?.categories?.commuting || 0;
  advanceUntil(s, () => r.outsideWork?.clinic, {seconds: HOUR * 4, message: 'they set out'});
  assert.equal(!!r.outsideWork.ambulance, broke);
  assert.equal((s.finances?.categories?.commuting || 0) < fares, !broke, 'only the bus costs money');
  reload(s);
  advanceUntil(s, () => r.outsideWork?.phase === 'away', {seconds: HOUR * 3, message: 'they leave'}); reload(s);
  advanceUntil(s, () => !r.outsideWork, {seconds: HOUR * 10, message: 'they come home'});
  assert.ok(r.health.hurt.stitched); assert.ok(!H.needsClinic(s, r)); reload(s);
}
// An infected cut does not heal until it is treated.
{
  const {s} = village(), r = hurt(s, s.people[0], {infected: true, judged: true, care: 5}); s.time = DAY;
  for (let i = 0; i < 30; i++) { s.time += HOUR; r.needs.hunger = r.needs.hydration = 90; r.energy = 90; H.healthStep(s, quiet); }
  assert.equal(r.health.hurt.care, 5);
  r.health.hurt.treated = s.time;
  for (let i = 0; i < 30; i++) { s.time += HOUR; r.needs.hunger = r.needs.hydration = 90; r.energy = 90; H.healthStep(s, quiet); }
  assert.ok(r.health.hurt.care > 15);
}
// --- Colds come from town, pass between people who sleep in one room, and end by themselves. ---
{
  const spread = sameRoom => {
    let n = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const {s} = village({seed: 42}); s.landSeed = seed; s.time = DAY * 10;
      const [a, b] = s.people; a.health = {risk: 0, hurts: 0, colds: 1, cold: {since: s.time, care: 0, from: 'town'}};
      for (let i = 0; i < 72; i++) { s.time += HOUR; a.restSite = 1; b.restSite = sameRoom ? 1 : 2; H.healthStep(s, quiet); }
      if (b.health?.caught !== undefined || b.health?.colds) n++;
    }
    return n;
  };
  const same = spread(true), apart = spread(false);
  assert.ok(same >= 8 && same <= 28, `about one in four roommates: ${same} of 60`);
  assert.ok(apart < same / 3, `few others: ${apart} of 60`);
  const {s} = village({materials: {meals: 40}, buildings: ['herb-bed']}); advance(s, {seconds: 300});
  const bed = s.projects.find(p => p.key === 'herb-bed'); bed.herbs = {age: H.HERBS_READY, sprigs: 3, moisture: .6};
  const r = s.people[2]; r.health = {risk: 0, hurts: 0, colds: 1, cold: {since: s.time, care: 0, from: 'town'}}; H.setRest(s, true);
  const slow = H.healthPace(s, r);
  advanceUntil(s, () => r.health.cold.tea, {seconds: DAY, message: 'guaco tea'});
  assert.ok(bed.herbs.sprigs < 2.5, 'tea comes off the plant'); assert.ok(H.healthPace(s, r) > slow);
  advanceUntil(s, () => !r.health.cold, {seconds: DAY * 9, dt: .25, message: 'the cold ends'});
  const days = (r.health.coldOver - 0) / DAY; assert.ok(days > 3.5 && days < 8, `a cold lasts about a week: ${days}`);
  reload(s);
}
// --- Herbs take about half a year to settle and grow slower when it is dry. ---
{
  const grow = rain => { const {s, sites: [p]} = village({buildings: ['herb-bed']}); s.weather = {...s.weather, rainMmPerHour: rain}; for (let d = 0; d < 240; d++) H.herbStep(s, [p], DAY); return p.herbs; };
  const wet = grow(.3), dry = grow(0);
  assert.ok(wet.sprigs > 3); assert.ok(dry.age < wet.age + .01 && dry.sprigs < wet.sprigs / 2);
}
// --- The care room takes whoever is resting, and keeps its dressings on its own shelf. ---
{
  const {s, sites: [room]} = village({buildings: ['care-room'], materials: {first_aid: 6}}); advance(s, {seconds: 300});
  const r = hurt(s, s.people[1], {kind: 'sprain'});
  advanceUntil(s, () => r.tentPhase === 'inside', {seconds: HOUR * 5, message: 'they lie down'});
  assert.equal(r.restSite, room.id); reload(s);
  assert.ok(PROJECTS['care-room'].work > 0 && PROJECTS['herb-bed'].work > 0);
}
// --- Dressings ride home with a car already in town; nobody gets them free. ---
{
  const {s} = village({money: 5000}); assert.equal(s.materials.first_aid || 0, 0, 'nothing is given at the start');
  advanceUntil(s, () => s.materials.first_aid > 0, {seconds: DAY * 6, message: 'a kit from town'});
  assert.equal(s.materials.first_aid, MATERIALS.first_aid.quantity);
}
console.log('health and care: accidents, dressings, visits, health post, colds, herbs and care room pass');
