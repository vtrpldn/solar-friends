// Work, carrying and conversation for the resident the player walks as. The labour itself is
// simulation.js's own steps, called for one picked job: a load is taken from the same shelf, a
// wall goes up at the same rate, tiredness and the end of the workday count as they do for
// anyone. The one difference is go(): the player's feet replace the route, so arriving means
// standing within reach and pressing the action key (see reach()).
import {chosenWork, setChosenWork} from './resident-control.js';
import {committed} from './resident-mind.js';

export const REACH = 1.1;      // cells between the player and a work position
export const NEARBY = 2.7;     // cells from the edge of a site at which its jobs are offered
const TALK_REACH = 2.6;        // advanceNeed() lets friends drift about this far apart

const carrying = r => !!r.cargo || r.unpack?.phase === 'carry';
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** go() for the player: records where the job wants them and says whether they do it now. */
export function reach(r, target, clear) {
  r.walk = []; r.target = null;
  const w = chosenWork(r);
  if (!w) return false;
  const gap = distance(r, target);
  w.goal = {x: target.x, z: target.z};
  w.inReach = w.kind === 'talk' ? gap <= TALK_REACH : gap < .35 || (gap <= REACH && clear());
  // Walking off stops the work, so the next load waits for the player to pick it up.
  if (!w.inReach) w.acting = false;
  return w.inReach && w.acting;
}

/** One turn on the picked job. `steps[kind]` runs the ordinary step and returns false if it cannot go on. */
export function playerTurn(r, steps) {
  const w = chosenWork(r);
  if (!w || r.canoe || r.outsideWork || r.action === 'town') return;
  w.note = '';
  if (steps.finished(w)) { finish(r, w); return; }
  const blocked = steps.blocked(w);
  if (blocked) return hold(r, w, blocked);
  w.inReach = false;
  if (steps[w.kind](w) === false) {
    if (steps.finished(w)) finish(r, w);
    else hold(r, w, w.thing?.status || 'This has to wait for materials or a free place to stand.');
    return;
  }
  if (w.kind === 'talk' && r.needTask && !w.inReach) { steps.partWays(); finish(r, w); return; }
  // Steps name the work before setting off. Someone still on the way is not yet a pair of hands.
  if (!w.acting && ['build', 'produce', 'install', 'roadwork'].includes(r.action)) r.action = carrying(r) ? 'carry' : 'idle';
}
function hold(r, w, note) {
  w.note = note; w.acting = false; w.inReach = false; w.goal = null;
  if (!carrying(r)) r.action = 'idle';
}
function finish(r, w) {
  w.finished = true; w.acting = false;
  setChosenWork(r, null);
  if (!carrying(r)) r.action = 'idle';
}

/** What this resident had already begun, so that stepping into their shoes carries on with it. */
export function workInHand(s, r) {
  if (r.needTask) return null;
  if (r.unpack && s.unpack) return {kind: 'unpack', thing: s.unpack};
  if (r.stockRun) return {kind: 'stock', thing: r.stockRun};
  if (r.errand) return {kind: 'errand', thing: r.errand};
  const op = s.operations?.find(o => o.id === r.operation && !o.done);
  if (op) return {kind: 'operation', thing: op};
  const site = s.projects.find(p => p.id === r.removalJob && p.removal);
  if (site) return {kind: 'removal', thing: site};
  const project = r.job != null && s.projects.find(p => p.id === r.job);
  if (project) return {kind: 'project', thing: project};
  const care = ['service', 'collect'].includes(r.action) && s.upkeep?.jobs.find(j => !j.done && j.person === r.id);
  if (care) return {kind: 'care', thing: care};
  const road = r.trackJob && s.mainRoad?.works?.find(j => j.id === r.trackJob);
  if (road) return {kind: 'road', thing: road};
  const link = r.linkJob != null && [...s.infrastructure?.links || [], ...s.infrastructure?.lines || []].find(l => l.id === r.linkJob && l.work < l.required);
  return link ? {kind: 'link', thing: link} : null;
}

/** Open jobs within reach of where the player stands, nearest first. `rules` are simulation.js's own. */
export function workNearby(s, r, rules) {
  const found = [], {defs, footprint} = rules;
  const others = s.people.filter(p => p !== r);
  const gap = p => {
    const [w, d] = p.key ? footprint(p) : [1, 1];
    return Math.hypot(Math.max(0, p.x - .5 - r.x, r.x - p.x - w + .5), Math.max(0, p.z - .5 - r.z, r.z - p.z - d + .5));
  };
  const offer = (kind, thing, places) => {
    const near = Math.min(...places.filter(Boolean).map(gap));
    if (near < NEARBY) found.push({kind, thing, near});
  };
  const nodes = s.infrastructure?.nodes || {};
  const place = id => rules.project(id) || nodes[id];
  const paths = rules.paths();
  for (const p of rules.tended()) {
    if (p.removal) {
      if (!others.some(o => o.removalJob === p.id && !o.needTask && !o.tentPhase && o.energy >= 25)) offer('removal', p, [p]);
    } else if (p.work < defs[p.key].work && !p.pendingMaterials && !p.localSupply && (p.key !== 'road' || paths.has(p)) && gap(p) < NEARBY && rules.room(p))
      offer('project', p, [p]);
  }
  for (const op of s.operations || []) {
    if (op.done || op.waitingSeeds || op.phase === 'growing' ||
        others.some(o => o.operation === op.id && !['rest', 'town'].includes(o.action))) continue;
    offer('operation', op, [place(op.site), op.water && op.phase === 'pickup' && place(op.water.from), op.water?.stagedAt]);
  }
  for (const j of s.upkeep?.jobs || []) {
    if (j.done || !(s.upkeep.automatic || j.requested || j.care || j.soil) ||
        others.some(o => o.id === j.person && ['service', 'collect'].includes(o.action))) continue;
    offer('care', j, [j.vehicle === undefined ? place(j.target) : rules.carDoor(j.vehicle)]);
  }
  for (const l of [...s.infrastructure?.links || [], ...rules.lines])
    if (l.work < l.required && !others.some(o => o.linkJob === l.id && !['rest', 'town'].includes(o.action))) offer('link', l, [place(l.from)]);
  for (const {job, at} of rules.road) if (!others.some(o => o.trackJob === job.id && o.action === 'roadwork')) offer('road', job, [at]);
  if (s.unpack && rules.gearLeft()) offer('unpack', s.unpack, [s.stock, rules.carDoor(0), rules.carDoor(1)]);
  return found.sort((a, b) => a.near - b.near);
}

/** Why the workday rules keep this resident off a job right now, or ''. */
export function workBlocked(r, {kind, thing}, pending, matches) {
  if (carrying(r) || ['talk', 'stock', 'errand'].includes(kind)) return '';
  if (r.energy < 25) return r.name + ' is too tired to work.';
  if (!pending.offDuty || kind === 'unpack' || (kind === 'care' && thing.care)) return '';
  if (kind === 'operation' && (
    (thing.phase === 'return' && !thing.returningToSite) || matches(thing, 'sanitation') || thing.water?.kind === 'fresh' && pending.animalCarePending ||
    (pending.waterShortage && matches(thing, 'drink')) || (pending.mealShortage && matches(thing, 'meal')) ||
    (pending.offDuty === 'rain' && matches(thing, 'indoor')))) return '';
  return pending.offDuty === 'rain' ? 'Outdoor work waits for the rain to pass.' : 'Work has stopped for the day.';
}

/** Why a friend would rather not stop for a chat, or ''. The same manners residents show each other. */
export function talkRefusal(s, r, friend) {
  const quiet = p => (p.mind?.quietUntil || 0) > s.time;
  if (carrying(r)) return 'Put down the load before you stop to talk.';
  if (r.energy < 35) return r.name + ' is too tired for company.';
  if (quiet(r)) return r.name + ' needs a quiet moment first.';
  if (friend.sleepUntil || friend.tentPhase || friend.action === 'rest' || friend.energy < 35) return friend.name + ' needs to rest.';
  if (friend.canoe || friend.outsideWork || friend.action === 'town' || friend.welcome) return friend.name + ' is on their way somewhere.';
  if (friend.needTask) return friend.name + ' is taking a break.';
  if (friend.cargo || friend.unpack?.phase === 'carry') return friend.name + ' has their hands full.';
  if (['hunger', 'bladder', 'bowels', 'hydration'].some(k => friend.needs?.[k] < 30)) return friend.name + ' needs a break first.';
  if (quiet(friend)) return friend.name + ' would like some quiet.';
  // Someone at work stops only for company they need, as with any other invitation.
  if (committed(friend) && friend.needs.social >= 35) return friend.name + ' is busy working.';
  if (friend.needs.social >= 90) return friend.name + ' has had plenty of company.';
  return '';
}

/** What the next press of the action key does, in the player's words. */
export function nextStep(r, w, loads) {
  if (w.kind === 'talk') return 'Say goodbye';
  if (carrying(r)) return 'Set down the load';
  const t = w.thing;
  if (w.kind === 'project') return t.delivered < loads ? 'Pick up a load' : 'Build';
  if (w.kind === 'removal') return t.removal?.mode === 'move' ? 'Take it down to move' : 'Take it apart';
  if (w.kind === 'care') return t.partsPaid ? t.care ? 'Feed and tend' : 'Service it' : 'Pick up supplies';
  if (w.kind === 'link') return 'Connect the line';
  if (w.kind === 'unpack') return 'Pick up the gear';
  if (w.kind === 'stock') return 'Pick up the goods';
  if (t.water) return t.water.service ? 'Empty the tanks' : 'Fill the carrier';
  if (t.phase === 'pickup') return 'Pick up supplies';
  if (t.phase === 'return') return 'Pick up the next load';
  return 'Work';
}
