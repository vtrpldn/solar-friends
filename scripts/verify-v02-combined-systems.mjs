// Places where separately built systems meet.
import assert from 'node:assert/strict';
import {village, addSite, advance} from './fixtures.mjs';
import {PROJECTS, MATERIALS, blueprintQuote, layLine, beginWalk, jobsInReach, takeUpWork, act, workStep, save, restoreWithReason, welcomeResident} from '../web/v02/weekend/simulation.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';
import {REACH, lineOffer} from '../web/v02/weekend/utility-lines.js';
import {ensureCommunity} from '../web/v02/weekend/village-life.js';
import {removeResident} from '../web/v02/weekend/departures.js';
import {shareTime, tieBetween} from '../web/v02/weekend/friction.js';
import {CHAPTERS, look} from '../web/v02/weekend/village-goals.js';
import {goalPrices} from '../web/v02/weekend/goal-prices.js';

const reload = s => { const {state, reason} = restoreWithReason(save(s)); assert(state, reason); return state; };
const quiet = {say() {}, note() {}};

// Walking as a resident, the player can lay a planned cable by hand.
{
  const {s: v, sites: [square]} = village({materials: {electrical: 40}, buildings: ['square']});
  autoConnectUtilities(v, PROJECTS);
  const lamp = addSite(v, 'streetlight', {x: square.x + Math.ceil(REACH.power) + 8, z: square.z});
  syncInfrastructure(v, PROJECTS); autoConnectUtilities(v, PROJECTS);
  assert(lineOffer(v, lamp.id, 'power'), 'the lamp stands beyond the network');
  assert.equal(layLine(v, lamp.id, 'power'), '');
  const [line] = v.infrastructure.lines.filter(l => l.work < l.required), start = v.infrastructure.nodes[line.from];
  delete v.unpack; for (const p of v.people) { delete p.unpack; if (p !== v.people[0]) p.energy = 6; }
  const r = v.people[0]; Object.assign(r, {x: start.x + 1, z: start.z + 1, energy: 90});
  assert(beginWalk(v, r));
  const job = jobsInReach(v, r).find(j => j.thing === line);
  assert(job, 'the cable is offered: ' + jobsInReach(v, r).map(j => j.label));
  assert.match(job.label, /^Lay the cable from /);
  assert.equal(takeUpWork(v, r, job), '');
  line.work = line.required - 600; // two days of cable, most of it already in
  for (let i = 0; i < 20000 && line.work < line.required; i++) {
    const w = workStep(v, r);
    assert(w, 'the job stays in hand');
    if (w.goal && !w.inReach) Object.assign(r, w.goal); else if (w.inReach && !w.acting) act(v, r);
    r.energy = 90; advance(v, {seconds: .1});
  }
  assert.equal(line.work, line.required);
  advance(v, {seconds: .3});
  assert(!workStep(v, r));
  reload(v);
}
// Someone new still counts as a newcomer after a founder has left.
{
  const {s, sites: [home]} = village({buildings: ['home-shared']});
  const goal = CHAPTERS.flatMap(c => c.goals).find(g => g.id === 'newcomer');
  const reached = () => goal.done(look(s, PROJECTS, goalPrices(s, PROJECTS, MATERIALS, blueprintQuote)));
  const [iara, bento] = s.people;
  shareTime(s, iara, bento, 1);
  assert(tieBetween(s, iara, bento));
  removeResident(s, ensureCommunity(s), bento, quiet);
  assert(!tieBetween(s, iara, bento), 'what lay between two people goes with the one who leaves');
  assert(!reached());
  assert.equal(welcomeResident(s, 'joana', home.id), '');
  assert.equal(s.people.length, 4, 'they have a home to pack up first');
  assert(!reached(), 'saying yes is not yet living here');
  s.community.arrivals[0].day = 0;
  advance(s, {seconds: 1});
  assert.equal(s.people.length, 5);
  assert(reached());
  reload(s);
}
console.log('PASS laying a cable on foot, and newcomers after a departure');
