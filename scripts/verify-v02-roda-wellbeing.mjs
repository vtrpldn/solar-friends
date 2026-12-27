// The roda, wellbeing, departures and applicants' visits.
import assert from 'node:assert/strict';
import {village, addSite, advance, DAY, HOUR} from './fixtures.mjs';
import {PROJECTS, applicants, welcomeResident, save, restoreWithReason, tick} from '../web/v02/weekend/simulation.js';
import {ensureCommunity} from '../web/v02/weekend/village-life.js';
import {mood, moodLabel, workPace, wellbeing, wellbeingStep, wellbeingLines, breakThreshold} from '../web/v02/weekend/wellbeing.js';
import {holdRoda, rodaStep, patience, noticeDays, LEAVE_STRAIN} from '../web/v02/weekend/roda.js';
import {choicesFor, choose} from '../web/v02/weekend/roda-choices.js';
import {lookAround} from '../web/v02/weekend/newcomer-visit.js';
import {removeResident} from '../web/v02/weekend/departures.js';
import {meetingConcern} from '../web/v02/weekend/resident-mind.js';
import {villageAlerts} from '../web/v02/weekend/village-alerts.js';
import {suggestion} from '../web/v02/weekend/village-progress.js';

const said = [], voices = {say: (s, text) => said.push(text), note: () => {}};
const reload = (s, why) => { const {state, reason} = restoreWithReason(save(s)); assert(state, why + ': ' + reason); return state; };
const SUNDAY = 6 * DAY + 12 * HOUR; // The clock starts at 09:00, so this is Sunday 21:00.
const strain = (r, topic, hours) => { wellbeing(r).strain[topic] = hours; };

// Any resident can raise any problem, whoever lives here.
{
  const {s} = village();
  for (const r of s.people) for (const topic of ['food', 'water', 'wash', 'rest', 'social', 'fun', 'home', 'place']) {
    r.wellbeing = undefined; assert.equal(meetingConcern(s, r, topic), null);
    strain(r, topic, 10); assert.equal(meetingConcern(s, r, topic).topic, topic, r.id + ' ' + topic);
    delete r.wellbeing;
  }
  // Without Iara, somebody else watches the pantry.
  s.materials.meals = s.materials.food = 0; s.foodStorage && (s.foodStorage.lots.meals = s.foodStorage.lots.food = []);
  assert(meetingConcern(s, s.people[0], 'food'));
  s.people.shift();
  assert.equal(s.people.filter(r => meetingConcern(s, r, 'food')).length, 1);
  s.fieldNotes = {version: 1, since: 0, day: 0, entries: [], days: [], years: [], meals: 0, imports: 0, harvest: 0, orchard: 5};
  assert(s.people.some(r => r.id === suggestion(s).speaker), 'the orchard follow-up finds a speaker without Iara');
}
// A roda asks, the player answers, and the answer does something.
{
  const {s, sites: [square]} = village({buildings: ['gathering', 'camp-kitchen'], time: SUNDAY});
  const c = ensureCommunity(s), [iara, bento, luz, caua] = s.people;
  strain(luz, 'food', 30); strain(caua, 'food', 12); strain(bento, 'rest', 18);
  holdRoda(s, c, s.people, voices);
  assert.deepEqual(c.agenda.map(i => [i.topic, i.speaker, i.backers]), [['food', 'luz', ['caua']], ['rest', 'bento', []]]);
  assert(villageAlerts(s).some(a => a.id === 'roda'));
  reload(s, 'open questions');
  const [food, rest] = c.agenda, before = mood(s, luz);
  assert(choicesFor(s, food, PROJECTS).every(o => o.error || o.effect));
  assert.equal(choose(s, food, 'cook', PROJECTS), '');
  assert.equal(s.foodPolicy.freshDays, 2);
  assert(mood(s, luz) > before, 'being heard helps');
  assert(choose(s, food, 'stock', PROJECTS), 'one answer per question');
  assert.equal(workPace(s, iara), 1);
  assert.equal(choose(s, rest, 'easy', PROJECTS), '');
  assert.equal(workPace(s, iara), .85);
  assert(!villageAlerts(s).some(a => a.id === 'roda'));
  reload(s, 'agreements');
  s.time += 7 * DAY; rodaStep(s, c, voices);
  assert.equal(workPace(s, iara), 1, 'agreements last a week');
  assert.equal(c.agreements.length, 0);
  assert(square);
}
// Booking shifts, washing sooner and a friends-only festa.
{
  const {s} = village({buildings: ['gathering'], time: SUNDAY}), c = ensureCommunity(s);
  for (const topic of ['water', 'wash', 'social']) strain(s.people[0], topic, 20);
  holdRoda(s, c, s.people, voices);
  assert.equal(choose(s, c.agenda.find(i => i.topic === 'water'), 'shift', PROJECTS), '');
  assert.equal(s.people.filter(r => r.dayShiftBooked).length, 2);
  assert.equal(choose(s, c.agenda.find(i => i.topic === 'wash'), 'wash', PROJECTS), '');
  assert.equal(breakThreshold(s, s.people[0], 'hygiene', 30), 50);
  assert.equal(choose(s, c.agenda.find(i => i.topic === 'social'), 'festa', PROJECTS), '');
  assert(c.events.some(e => e.kind === 'festa' && e.guests === 0));
  reload(s, 'booked answers');
}
// Ignored twice, someone gives notice. Fixing the problem keeps them.
function noticed() {
  const {s} = village({buildings: ['gathering'], time: SUNDAY}), c = ensureCommunity(s), r = s.people[1];
  for (let week = 0; week < 3; week++) { strain(r, 'food', LEAVE_STRAIN + 20); holdRoda(s, c, [], voices); s.time += 7 * DAY; }
  s.time -= 7 * DAY;
  assert.equal(r.wellbeing.leaving?.topic, 'food'); assert.equal(moodLabel(s, r), 'Thinking about leaving');
  assert(wellbeingLines(s, r).some(line => line.includes('decide')));
  assert(villageAlerts(s).some(a => a.id === 'leaving' && a.severity === 'urgent'));
  reload(s, 'notice');
  return {s, c, r};
}
{
  const {s, c, r} = noticed();
  delete r.wellbeing.strain.food; rodaStep(s, c, voices);
  assert(!r.wellbeing.leaving && !r.farewell); assert.match(said.at(-1), /decided to stay/);
}
{
  const {s, c, r} = noticed();
  assert.equal(choose(s, c.agenda[0], 'stock', PROJECTS), '');
  s.time = r.wellbeing.leaving.decide * DAY; strain(r, 'food', 40); rodaStep(s, c, voices);
  assert(!r.farewell && r.wellbeing.leaving.extended, 'an honest try buys a week');
}
// Nothing done: they walk to the road, and every record lets go of them.
{
  const {s, c, r} = noticed(), [iara] = s.people;
  iara.friendships = {bento: 40}; iara.rituals = [{friend: 'bento', label: 'x', kind: 'venue', count: 2, day: 1, hour: 1}];
  s.time = r.wellbeing.leaving.decide * DAY; strain(r, 'food', 40); rodaStep(s, c, voices);
  assert(r.farewell); reload(s, 'mid goodbye');
  // Keep the walk short of a bad night, so the check stays about leaving.
  const away = () => !s.people.includes(r);
  for (let i = 0; i < 12000 && !away(); i++) { for (const p of s.people) { Object.assign(p.needs, {hunger: 90, hydration: 90, bladder: 90, bowels: 90, hygiene: 90, social: 90, fun: 90}); p.energy = 90; } tick(s, .1); }
  assert(away(), 'the walk to the road ends');
  assert.equal(s.people.length, 4); assert.equal(iara.friendships.bento, undefined); assert.equal(iara.rituals.length, 0);
  const loaded = reload(s, 'after a founder left');
  advance(loaded, {seconds: 120}); reload(loaded, 'the smaller village goes on');
  assert(!applicants(s).includes('bento'), 'they do not write again at once');
  const weeks = new Set(); for (let w = 0; w < 24; w++) { s.time += 7 * DAY; applicants(s).forEach(id => weeks.add(id)); }
  assert(weeks.has('bento'), 'in time they may ask to come home');
}
// Loneliness is not hunger: a month of silence and a month's notice.
{
  const {s} = village({buildings: ['gathering'], time: SUNDAY}), c = ensureCommunity(s), r = s.people[1];
  assert.equal(patience('social'), 4); assert.equal(noticeDays('food'), 7);
  for (let week = 0; week < 5; week++) {
    assert(!r.wellbeing?.leaving, 'week ' + week);
    strain(r, 'social', 60); holdRoda(s, c, [], voices);
    if (week < 4) s.time += 7 * DAY;
  }
  const {leaving} = r.wellbeing;
  assert.equal(leaving.topic, 'social'); assert.equal(leaving.decide - leaving.since, 30);
}
// Never below three residents, never on comforts alone, never in Sandbox.
{
  const {s} = village({time: SUNDAY}), c = ensureCommunity(s);
  for (const r of s.people) { strain(r, 'home', 72); strain(r, 'place', 72); r.wellbeing.ignored = 9; }
  holdRoda(s, c, [], voices); assert(!s.people.some(r => r.wellbeing.leaving));
  for (const id of ['iara', 'nina']) removeResident(s, c, s.people.find(r => r.id === id), voices);
  for (const r of s.people) strain(r, 'food', 72);
  c.departed = []; holdRoda(s, c, [], voices);
  assert(!s.people.some(r => r.wellbeing.leaving));
  const box = village({sandbox: true, time: SUNDAY}).s;
  strain(box.people[0], 'food', 72); wellbeingStep(box, PROJECTS, voices); holdRoda(box, ensureCommunity(box), box.people, voices);
  assert(!box.community.agenda?.length); assert.equal(workPace(box, box.people[0]), 1);
}
// Going hungry makes some people ill, never the whole village, and care cures them.
{
  const {s} = village({buildings: ['gathering']});
  const hours = (n, needs) => { for (let i = 0; i < n; i++) { s.time += HOUR; for (const r of s.people) { Object.assign(r.needs, needs); r.energy = 80; } wellbeingStep(s, PROJECTS, voices); } };
  hours(1, {hunger: 90}); hours(40, {hunger: 5});
  const ill = s.people.filter(r => r.wellbeing.ill);
  assert.equal(ill.length, 2); assert(workPace(s, ill[0]) < .7); reload(s, 'illness');
  assert(villageAlerts(s).some(a => a.id === 'illness'));
  hours(24, {hunger: 90, hydration: 90});
  assert(ill.every(r => r.wellbeing.ill), 'a day is not enough');
  hours(36, {hunger: 90, hydration: 90});
  assert(!s.people.some(r => r.wellbeing.ill)); reload(s, 'recovered');
}
// Applicants look before they move in.
{
  const {s, sites: [home]} = village({buildings: ['home-shared']});
  assert.deepEqual(lookAround(s, 'joana', PROJECTS).blockers, []);
  const {materials} = s, meals = materials.meals, food = materials.food;
  materials.meals = materials.food = 0;
  assert.match(welcomeResident(s, 'joana', home.id), /day of food/); assert.equal(s.people.length, 5);
  materials.meals = meals; materials.food = food;
  for (const r of s.people) strain(r, 'food', 72), r.wellbeing.ignored = 3;
  assert.match(welcomeResident(s, 'joana', home.id), /mood/);
  for (const r of s.people) delete r.wellbeing;
  addSite(s, 'orchard', {index: 3});
  assert.equal(welcomeResident(s, 'joana', home.id), '');
  s.community.arrivals[0].day = 0; tick(s, .1);
  assert(s.people.at(-1).wellbeing.heardUntil > s.time, 'a hope already met makes for a happy arrival');
  reload(s, 'welcomed');
}
console.log('PASS shared concerns, answers with effects, notice, staying, leaving and returning, illness, applicants’ visits and saves at each stage');
