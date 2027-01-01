import assert from 'node:assert/strict';
import {BORN, RELATIVES, familyOf} from '../web/v02/residents/kin.js';
import {CAST, FOUNDERS, KIN} from '../web/v02/residents/roster.js';
import * as F from '../web/v02/weekend/family.js';
import {BUS, PENSION, careDuty, familyStep, neededAtHome, schoolDay, waitingFor} from '../web/v02/weekend/care.js';
import {assignHome, bedsFree, bedsTaken, chooseCamp, createWeekend, enableFastNavigation, PROJECTS, restore, save, tick, welcomeHomes} from '../web/v02/weekend/simulation.js';
import {foodChange, foodPortions, servePlate} from '../web/v02/weekend/food-storage.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {calendar} from '../web/v02/weekend/weather.js';
import {dayShiftOffer} from '../web/v02/weekend/outside-work.js';
import {setShift} from '../web/v02/weekend/shift-roster.js';
import {weekAhead} from '../web/v02/weekend/money-ahead.js';
import {lookAround} from '../web/v02/weekend/newcomer-visit.js';
import {DAY, HOUR, addSite} from './fixtures.mjs';

const only = process.argv[2];
const find = (s, id) => s.people.find(r => r.id === id);
const at = (day, hour) => (day * 24 + hour - 9) * HOUR;
/** The founders and friends, each of them in a house of their own, with a kitchen and food. */
function village(ids = [], {houses = ids.length} = {}) {
  const s = createWeekend(42, [...FOUNDERS, ...ids]);
  assert.ok(chooseCamp(s, 'entrance'));
  enableFastNavigation(s);
  s.money = 60000;
  addSite(s, 'kitchen', {x: s.stock.x - 20, z: s.stock.z + 12});
  const homes = Array.from({length: houses}, (_, i) => addSite(s, 'house', {x: s.stock.x - 12 + i * 8, z: s.stock.z + 12}));
  syncInfrastructure(s, PROJECTS);
  ids.forEach((id, i) => homes[i] && assert.equal(assignHome(s, id, homes[i].id), ''));
  foodChange(s, 'meals', 200);
  return {s, homes};
}
const run = (s, seconds, each) => {for (let i = 0; i < seconds; i++) {tick(s, 1); each?.();}};
/** Everyone's relatives walk in on the same morning instead of two weeks later. */
function together(s) {
  s.time = at(1, 8.9);
  for (const r of s.people) if (familyOf(r.id).length) r.familyDay = 1;
  run(s, 60);
}
const quiet = s => ({say: (_, text) => s.log.unshift(text), note() {}, arrive: () => assert.fail('nobody is due'), join: {freeBed: () => false, family() {}}});
/** One step of family life at 09:00 of each of these days, without the rest of the village. */
function mornings(s, from, days, api = quiet(s)) {
  for (let d = from; d < from + days; d++) {s.time = at(d, 9) + .5; familyStep(s, 1, api);}
}

const parts = {
  ages() {
    const {s} = village(['davi', 'rosa', 'antonio']);
    for (const id of [...CAST, ...Object.keys(RELATIVES)]) assert.ok(Number.isInteger(BORN[id]), `${id} has a birthday`);
    for (const [id, k] of Object.entries(RELATIVES)) assert.ok(KIN.includes(id) && CAST.includes(k.with));
    const r = find(s, 'antonio');
    assert.equal(F.ageOf(s, r), 67);
    assert.ok(F.isElder(s, r) && !F.townWorker(s, r));
    assert.match(dayShiftOffer(s, r).reason, /retired/);
    assert.equal(setShift(s, r, 8), false);
    // A year of days is a year of life.
    s.time += 365 * DAY;
    assert.equal(F.ageOf(s, r), 68);
    const who = years => ({id: 'aurora', born: calendar(s.time).absoluteDay - Math.ceil(years * 365)});
    assert.deepEqual([.2, 1, 3, 8, 15.9, 16].map(y => F.isBaby(s, who(y)) ? 'baby' : F.isSmall(s, who(y)) ? 'small' : F.isChild(s, who(y)) ? 'child' : 'grown'),
      ['baby', 'baby', 'small', 'child', 'child', 'grown']);
    assert.ok(!F.townWorker(s, who(17)) && F.canWork(s, who(17)) && F.townWorker(s, who(18)));
    assert.deepEqual([40, 66, 76, 81].map(y => F.workHours(s, who(y), 8)), [8, 6, 4, 2]);
    assert.ok(F.lightWork(s, who(76)) && !F.lightWork(s, who(66)));
  },
  plates() {
    const {s} = village(['camila']);
    assert.equal(F.platesADay(s), 18, 'adults eat three portions a day, as before');
    together(s);
    assert.equal(F.platesADay(s), 20, 'a four-year-old adds half as much');
    const tomas = find(s, 'tomas'), total = () => foodPortions(s);
    delete tomas.leftover;
    const before = total();
    for (let i = 0; i < 10; i++) assert.ok(servePlate(s, undefined, false, tomas));
    assert.equal(before - total(), 5, 'ten small meals are five portions');
    const clara = {id: 'clara', needs: {}};
    const had = total();
    for (let i = 0; i < 8; i++) servePlate(s, undefined, false, clara);
    assert.equal(had - total(), 6);
  },
  beds() {
    const {s, homes: [home]} = village([], {houses: 1});
    s.people = s.people.filter(r => r.id !== 'luz');
    assert.equal(F.partyBeds(s, 'davi'), 2);
    assert.equal(F.partyBeds(s, 'camila'), 1, 'a small child shares a bed');
    assert.equal(welcomeHomes(s, 'davi').length, 1);
    assert.equal(assignHome(s, 'iara', home.id), '');
    assert.equal(welcomeHomes(s, 'davi').length, 0, 'one bed is not enough for two');
    assert.equal(welcomeHomes(s, 'camila').length, 1);
    assert.match(lookAround(s, 'davi').checks.find(c => c.id === 'food').text, /for 6: needs 18 portions/);
  },
  together() {
    const {s, homes: [home, other]} = village(['davi'], {houses: 2});
    assert.ok(!find(s, 'clara'));
    run(s, DAY + 60);
    assert.ok(s.log.some(text => /Clara, who will move in on Day/.test(text)));
    assert.equal(bedsFree(s, home), 0, 'the bed is kept for her');
    assert.match(assignHome(s, 'iara', home.id), /promised/);
    s.time = at(16, 8.9);
    run(s, 60);
    const clara = find(s, 'clara');
    assert.equal(clara?.home, home.id);
    assert.equal(bedsTaken(s, home.id), 2);
    assert.equal(F.kinship(s, clara, find(s, 'davi')), 'daughter');
    assert.equal(assignHome(s, 'davi', other.id), '');
    assert.equal(clara.home, other.id, 'she moves with her father');
  },
  weekday() {
    const {s} = village(['davi', 'camila', 'beatriz', 'rosa']);
    together(s);
    // Day 4 of the village is a Friday.
    s.time = at(3, 20);
    const seen = {school: new Set(), minded: 0, alone: 0, help: 0, rides: 0}, nair = find(s, 'nair'), tomas = find(s, 'tomas'), lia = find(s, 'lia');
    run(s, 24 * HOUR, () => {
      const {hour} = calendar(s.time);
      for (const r of s.people) if (r.away?.phase === 'gone') {
        seen.school.add(r.id);
        assert.ok(hour > BUS.leaves - .01 && hour < BUS.back + .1, `at school at ${hour}`);
      }
      if (hour > 8 && hour < 19) {
        if (lia.minder) seen.minded++; else seen.alone++;
        const by = find(s, lia.minder);
        if (by && Math.hypot(by.x - lia.x, by.z - lia.z) < 1) seen.rides++;
        if (tomas.minder) assert.ok(!F.isChild(s, find(s, tomas.minder)));
      }
      if (nair.help?.done) seen.help |= 1 << nair.help.round;
      for (const r of s.people) if (F.isChild(s, r)) assert.ok(r.job == null && r.operation == null && !r.cargo && !r.outsideWork, `${r.id} does no work`);
    });
    assert.ok(seen.school.has('clara') && seen.school.has('tomas'), 'the school bus took both');
    assert.ok(seen.alone < seen.minded * .05, `the baby was alone for ${seen.alone} of ${seen.alone + seen.minded}`);
    assert.ok(seen.rides > seen.minded * .9, 'carried by whoever looks after her');
    assert.equal(seen.help, 3, 'helped up in the morning and in the evening');
    assert.ok(s.people.filter(r => r.minded > HOUR).length >= 2, 'more than one person took a turn');
    const minded = s.people.find(r => r.minded > HOUR);
    assert.ok(s.commons ? s.commons.work[minded.id].minding > 0 : minded.contributed > 0, 'it counts as their work');
    const copy = restore(save(s));
    assert.ok(copy, 'a village with families saves and loads');
    assert.deepEqual(copy.people.map(r => r.id), s.people.map(r => r.id));
  },
  calendar() {
    const {s} = village();
    const open = day => {s.time = at(day, 7); return schoolDay(s);};
    assert.deepEqual([0, 4, 5, 6, 7].map(open), [true, true, false, false, true]);
    assert.ok(!open(49) && !open(70) && open(98), 'closed from mid December to the end of January');
  },
  stays() {
    const {s} = village(['camila']);
    together(s);
    const camila = find(s, 'camila');
    assert.equal(neededAtHome(s, camila), '');
    for (const r of s.people) if (r !== camila && r.id !== 'tomas') r.outsideWork = {phase: 'away', until: s.time + DAY, day: 1};
    assert.match(neededAtHome(s, camila), /stay with Tomás/);
    assert.equal(dayShiftOffer(s, camila).available, false);
  },
  pension() {
    const {s} = village(['antonio', 'rosa']);
    together(s);
    run(s, 2);
    const own = id => find(s, id).purse?.own || 0, before = ['antonio', 'nair', 'iara'].map(own), saved = s.money;
    mornings(s, 29, 2);                        // 30 November and 1 December
    assert.deepEqual(['antonio', 'nair', 'iara'].map((id, i) => own(id) - before[i]), [PENSION * 100, PENSION * 100, 0]);
    assert.equal(s.money, saved);
    weekAhead(s, PROJECTS, {}, {food: {quantity: 1, price: 1}});
  },
  couple() {
    const {s, homes: [home]} = village([], {houses: 1}), nina = find(s, 'nina'), caua = find(s, 'caua');
    (nina.friendships ??= {}).caua = (caua.friendships ??= {}).nina = 70;
    mornings(s, 1, 30);
    assert.ok(!nina.partner, 'a month of being closest comes first');
    mornings(s, 31, 2);
    assert.equal(nina.partner, 'caua');
    assert.deepEqual(waitingFor(s, nina), ['a home together']);
    mornings(s, 33, 400);
    assert.ok(!nina.expecting, 'no child without a home');
    assert.equal(assignHome(s, 'nina', home.id) + assignHome(s, 'caua', home.id), '');
    let day = 433;
    foodChange(s, 'meals', 500);
    const born = s.log.length;
    while (!nina.expecting && day < 3000) {
      foodChange(s, 'meals', 500 - s.materials.meals);
      mornings(s, day++, 1);
    }
    assert.ok(nina.expecting && day - 433 >= 90, 'three months of living together first');
    assert.ok(day - 433 < 900, `took ${day - 433} days`);
    const due = nina.expecting.due;
    assert.equal(due - day + 1, F.PREGNANCY);
    mornings(s, day, 84);
    assert.match(s.log.slice(0, s.log.length - born + 3).join(' '), /Nina is expecting a baby with Cauã/);
    s.time = at(due - 100, 9); assert.ok(F.townWorker(s, nina));
    s.time = at(due - 80, 9); assert.ok(!F.townWorker(s, nina) && F.canWork(s, nina) && F.lightWork(s, nina));
    s.time = at(due - 20, 9); assert.ok(F.onLeave(s, nina));
    // The birth itself, in the living village.
    s.time = at(due, 8);
    foodChange(s, 'meals', 500 - s.materials.meals);
    let gone = false;
    run(s, 3 * DAY, () => {gone ||= nina.away?.why === 'birth' && nina.away.phase === 'gone';});
    assert.ok(gone, 'the birth is at the maternity ward in town');
    const baby = s.people.find(r => r.parents);
    assert.ok(baby && F.isBaby(s, baby) && !nina.expecting && !nina.away);
    assert.deepEqual(baby.parents, ['nina', 'caua']);
    assert.equal(baby.home, home.id);
    assert.ok(F.onLeave(s, nina) && !F.onLeave(s, caua));
    assert.equal(F.kinship(s, baby, caua), 'child');
    assert.deepEqual(F.leavesWith(s, caua).map(r => r.id).sort(), ['caua', 'nina', baby.id].sort());
    assert.ok(restore(save(s)));
    // They go together, and would come back together.
    nina.farewell = {since: s.time, topic: 'rest'};
    run(s, DAY);
    assert.deepEqual(s.people.map(r => r.id).filter(id => ['nina', 'caua', baby.id].includes(id)), []);
    assert.deepEqual(F.companions(s, 'caua').map(k => k.id), [baby.id]);
    assert.ok(restore(save(s)), 'nothing still refers to them');
  },
  elders() {
    const {s} = village(['rosa', 'pedro']);
    together(s);
    const nair = find(s, 'nair'), alcides = find(s, 'alcides');
    assert.ok(F.needsHelp(s, nair) && !F.needsHelp(s, alcides));
    s.time = at(2, 8);
    const work = new Set();
    run(s, 8 * HOUR, () => {
      if (nair.job != null || nair.operation != null) assert.fail('Nair has done her share');
      if (alcides.job != null || alcides.cargo && s.projects.some(p => p.id === alcides.job)) assert.fail('no building at seventy-six');
      if (alcides.operation != null) work.add(s.operations.find(o => o.id === alcides.operation)?.recipe);
      if (careDuty(s, find(s, 'rosa'))) work.add('help');
    });
    assert.ok(work.has('help'));
  },
};
if (only) parts[only](); else for (const part of Object.values(parts)) part();
console.log(`Families: ${only || Object.keys(parts).join(', ')} pass.`);
