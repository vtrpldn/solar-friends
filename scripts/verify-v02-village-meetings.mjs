// What goes to the group, and how an evening meeting decides it.
import assert from 'node:assert/strict';
import {plan, save, restore, PROJECTS} from '../web/v02/weekend/simulation.js';
import {calendar} from '../web/v02/weekend/weather.js';
import {defaults, found, gate, weighty, quorum, withinQuote, stuckDecision, revise} from '../web/v02/weekend/commons.js';
import {setFoodPlan, setWaterPlan} from '../web/v02/weekend/community-actions.js';
import {advance, advanceUntil, village, HOUR, DAY} from './fixtures.mjs';
import {villageAlerts} from '../web/v02/weekend/village-alerts.js';
import {stakedCells} from '../web/v02/weekend/staked-plans.js';
const asked = s => villageAlerts(s).filter(a => a.id === 'council');

const hourOf = s => calendar(s.time).hour;
const DECIDE = /^For the village to decide/;
// The first clear ground for a building, placed or sent to the group.
function place(s, key) {
  for (let x = -6; x < 16; x += 2) for (let z = -6; z < 16; z += 2) {
    const result = plan(s, key, x, z, 0);
    if (!result || DECIDE.test(result)) return result;
  }
  throw Error('no room for ' + key);
}
function settled(options = {}) {
  const {s} = village({story: true, buildings: ['gathering'], ...options});
  assert(found(s, defaults()));
  advance(s, {seconds: 60});
  return s;
}

// Before an agreement, and for everyday things after it, nothing waits.
{
  const {s} = village({story: true});
  s.foundingPending = true;
  advance(s, {seconds: 60});
  assert.equal(place(s, 'rain-barrel'), '', 'a village without an agreement builds at once');
  assert.equal(gate(s, 'rules', [defaults()], ['rules'], 'x'), '');
}
{
  const s = settled();
  assert.equal(place(s, 'rain-barrel'), '');
  assert.equal(place(s, 'rain-barrel'), '', 'a second small building needs no meeting');
  assert.equal(setFoodPlan(s, 'foodReserveDays', 3), '', 'food settings apply at once');
  assert.equal(s.commons.queue.length, 0);
  assert(!weighty(s, 'bed', [1, 0, {crop: 'greens'}], 0) && !weighty(s, 'connection', [1, 'off'], 0) && !weighty(s, 'fell', [1, 'fell_tree'], 0));
  assert(weighty(s, 'build', ['well', 0, 0, 0], s.commons.rules.limit * 100), 'the limit itself goes to the group');
  assert(!weighty(s, 'build', ['well', 0, 0, 0], s.commons.rules.limit * 100 - 1));
  assert(weighty(s, 'welcome', ['x', 1, 0]) && weighty(s, 'rules', [defaults()]));
  s.people[0].home = 77;
  assert(weighty(s, 'remove', [77, 'demolish']) && !weighty(s, 'remove', [78, 'demolish']), 'only a home somebody lives in');
}

// A costly building waits for 18:00, everyone agrees, and it starts by itself.
{
  const s = settled();
  const wells = () => s.projects.filter(p => p.key === 'well').length;
  assert.match(place(s, 'well'), /this evening at 18:00/);
  const p = s.commons.queue[0];
  assert.equal(p.status, 'On the agenda for the next meeting');
  assert(!stuckDecision(p));
  assert.equal(asked(s).length, 0, 'a plan that only waits raises no alert');
  // It is pegged out where it would stand.
  const [w, d] = PROJECTS.well.size;
  assert.deepEqual(stakedCells(p, key => PROJECTS[key]?.size), {x: p.args[1], z: p.args[2], w, d});
  assert.equal(stakedCells({type: 'rules', args: [{}]}, () => null), null);
  assert.deepEqual(stakedCells({type: 'field', args: [3, 4, [2, 5], 1, {}]}, () => null), {x: 3, z: 4, w: 5, d: 2});
  advanceUntil(s, () => hourOf(s) >= 17.9, {message: 'late afternoon'});
  assert.equal(wells(), 0, 'nothing is decided before the friends sit down');
  assert.deepEqual(p.replies, {});
  advanceUntil(s, () => s.community.events.some(e => e.kind === 'meeting' && e.phase === 'running'), {seconds: HOUR, message: 'the meeting starts'});
  assert(restore(save(s)), 'a village saves in the middle of a meeting');
  advanceUntil(s, () => wells() === 1, {seconds: 2 * HOUR, message: 'the agreed cistern is planned'});
  assert(hourOf(s) >= 18.7 && hourOf(s) < 19.2, 'decided when the meeting ends');
  assert.equal(s.commons.queue.length, 0);
  assert.match(s.commons.history.join('\n'), /Meeting · /);
  assert.match(s.commons.history.join('\n'), /Build Cistern.* · Agreed/);
  assert(!s.community.events.some(e => e.kind === 'meeting'), 'the meeting is over');
  advance(s, {seconds: DAY});
  assert.equal(s.community.lastMeetingDay, 0, 'no meeting is called with nothing to decide');
}

// With no gathering place the friends meet at camp.
{
  const {s} = village({story: true});
  found(s, defaults());
  advance(s, {seconds: 60});
  place(s, 'well');
  advanceUntil(s, () => s.community.events.some(e => e.kind === 'meeting' && e.phase === 'running'), {message: 'a camp meeting'});
  assert(s.community.events[0].at && restore(save(s)));
  advanceUntil(s, () => !s.commons.queue.length, {seconds: 2 * HOUR, message: 'the camp meeting decides'});
}

// An objection comes from how someone lives, holds the plan and can be asked again.
{
  const s = settled({money: 2000});
  place(s, 'well');
  const p = s.commons.queue[0];
  advanceUntil(s, () => p.heard === p.revision, {message: 'the meeting hears it'});
  assert(stuckDecision(p), 'held');
  assert.match(p.status, /objects · Keep money for groceries/);
  assert.equal(asked(s).length, 1, 'a refused plan tells the player');
  assert.match(asked(s)[0].title + asked(s)[0].detail, /did not go ahead.*Keep money for groceries/);
  assert.equal(s.projects.filter(v => v.key === 'well').length, 0);
  assert(Object.values(p.replies).filter(v => v === 'yes').length >= quorum(s) - 1);
  advance(s, {seconds: 2 * HOUR});
  assert(!s.community.events.some(e => e.kind === 'meeting'), 'a held plan calls no second meeting that night');
  s.money = 9000;
  revise(s, p, p.args);
  assert(!stuckDecision(p) && p.heard === undefined, 'asking again puts it back on the agenda');
  advanceUntil(s, () => s.projects.some(v => v.key === 'well'), {seconds: 2 * DAY, message: 'agreed the next evening'});
}

// Too few people cannot decide.
{
  const s = settled();
  place(s, 'well');
  const p = s.commons.queue[0];
  s.commons.session = {present: [s.people[0].id, s.people[1].id]};
  advance(s, {seconds: 1});
  assert.equal(quorum(s), 3);
  assert.match(p.status, /Too few came to decide · 2 of 5/);
  assert(stuckDecision(p));
}

// A small drift in price keeps the agreement. A large one does not.
{
  const p = {cap: 10000};
  assert(withinQuote(p, 11000) && !withinQuote(p, 11001));
}

// A named duty needs that person's own yes, in person.
{
  const s = settled();
  const [a, b, c, d] = s.people.map(r => r.id);
  assert.match(gate(s, 'rota', [[d]], ['work', 'water'], 'Garden water'), DECIDE);
  const p = s.commons.queue[0];
  s.commons.session = {present: [a, b, c]};
  advance(s, {seconds: 1});
  assert.match(p.status, /Needs a yes from .* in person/);
  s.commons.session = {present: [a, b, c, d]};
  advance(s, {seconds: 1});
  assert.deepEqual(s.commons.assigned, [d]);
}
console.log('PASS weighty matters, evening meetings, objections, quorum, price drift and personal consent');
