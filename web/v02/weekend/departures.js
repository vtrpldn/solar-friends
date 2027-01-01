// A resident who has decided to go walks to the entrance and is taken out of
// the village. Every record that names them has to let go too, or the save would
// refer to someone who no longer exists.
import {CAST} from '../residents/roster.js';
import {bornOn, isChild, leavesWith} from './family.js';
import {calendar, HOUR} from './weather.js';
import {onFoot} from './resident-control.js';
import {rememberShared} from './resident-mind.js';
import {strainOf, feeling} from './wellbeing.js';
import {RETURN_WEEKS} from './roda.js';
import {removeTies} from './friction.js';
import {settleLeaver} from './resident-money.js';

const day = s => calendar(s.time).absoluteDay;

// Anything only this person can finish comes first.
export function readyToGo(s, r) {
  return !r.cargo && !r.canoe && !r.outsideWork && !r.stockRun && !r.unpack && !r.welcome && !r.needTask && !r.handling &&
    !r.sleepUntil && !r.tentPhase && r.action !== 'town' && !onFoot(r) && !(s.community?.events || []).some(e => e.phase === 'running');
}

// One turn of the walk out. True while it owns the resident's turn.
export function farewellTurn(s, r, exit, go) {
  if (!r.farewell || !readyToGo(s, r)) return false;
  r.job = r.operation = r.linkJob = r.workSpot = null;
  delete r.dayShiftBooked; delete r.favourBooked; delete r.removalJob;
  if (r.downtime) { r.downtime = null; r.walk = []; r.target = null; }
  r.action = 'walk';
  // A blocked road must not hold someone here for ever.
  if (go(s, r, exit) || s.time - r.farewell.since > 12 * HOUR) { r.farewell.gone = true; r.action = 'idle'; }
  return true;
}

// Called between residents' turns, never during them.
export function departuresStep(s, c, {say, note}) {
  for (const r of s.people.filter(r => r.farewell && !r.farewell.with)) {
    const party = leavesWith(s, r).slice(1);
    for (const p of party) p.farewell ??= {since: r.farewell.since, topic: r.farewell.topic, with: r.id};
    // Nobody goes ahead alone: the grown-ups wait for each other at the gate.
    if (!r.farewell.gone || party.some(p => !isChild(s, p) && !p.farewell.gone)) continue;
    removeResident(s, c, r, {say, note}, party.map(p => p.name));
    for (const p of party) removeResident(s, c, p, {say, note}, null);
  }
}

// `family` names whoever goes along. It is null for them: the village has already said goodbye.
export function removeResident(s, c, r, {say, note}, family = []) {
  // A child born here is remembered, so that they can come back with their parents.
  if (r.parents) (s.gone ??= []).push({id: r.id, born: bornOn(r), parents: r.parents});
  const {id} = r, topic = r.farewell?.topic || 'food';
  s.people = s.people.filter(p => p !== r);
  for (const p of s.people) {
    if ((p.friendships?.[id] || 0) >= 24) p.needs.social = Math.max(0, p.needs.social - 20);
    if (p.friendships) delete p.friendships[id];
    for (const key of ['partner', 'minder']) if (p[key] === id) delete p[key];
    if (p.courting?.id === id) delete p.courting;
    if (p.help?.by === id) delete p.help.by;
    if (p.rituals) p.rituals = p.rituals.filter(v => v.friend !== id);
    for (const m of p.mind?.memories || []) if (m.other === id) delete m.other;
    if (p.welcome && (p.welcome.guest === id || p.welcome.guide === id)) delete p.welcome;
    if (p.downtime?.companion === id) p.downtime = null;
    if (family && !isChild(s, p)) rememberShared(s, p, `${r.name} left the village. I keep looking for them at supper.`);
  }
  removeTies(s, id);
  for (const p of s.projects) if (p.guests) p.guests = p.guests.filter(v => v !== id);
  for (const e of s.fieldNotes?.entries || []) e.people = e.people.filter(v => v !== id);
  if (s.fieldNotes?.concern?.speaker === id) delete s.fieldNotes.concern;
  for (const op of s.operations || []) if (op.accessRetryAt) delete op.accessRetryAt[id];
  for (const job of s.upkeep?.jobs || []) if (job.person === id) delete job.person;
  if (s.equipment?.loans) delete s.equipment.loans[id];
  c.events = c.events.filter(e => e.teacher !== id);
  for (const e of c.events) if (e.present) delete e.present[id];
  if (c.minutes) {
    c.minutes.present = c.minutes.present.filter(v => v !== id);
    for (const key of ['said', 'followUp']) if (c.minutes[key]) c.minutes[key] = c.minutes[key].filter(v => v.id !== id);
  }
  for (const item of c.agenda || []) {
    item.backers = item.backers.filter(v => v !== id);
    if (item.speaker === id && item.backers.length) item.speaker = item.backers.shift();
  }
  if (c.agenda) c.agenda = c.agenda.filter(item => item.speaker !== id);
  for (const a of c.agreements || []) a.askers = a.askers.filter(v => v !== id);
  if (CAST.includes(id)) (c.departed ??= []).push({id, day: day(s), topic});
  if (!isChild(s, r)) settleLeaver(s, r, say);
  if (!family) return;
  const text = `${[r.name, ...family].join(family.length > 1 ? ', ' : ' and ')} ${family.length ? 'have' : 'has'} left the village after weeks of being ${feeling(topic)}. A letter may come if things improve.`;
  say(s, text); note(s, 'meeting', text);
}

// Letters: someone who left does not write again for about three months.
export const awayTooRecently = (s, id) => !!s.community?.departed?.some(d => d.id === id && Math.floor(day(s) / 7) < Math.floor(d.day / 7) + RETURN_WEEKS);
export const cameBack = (s, id) => { if (s.community?.departed) s.community.departed = s.community.departed.filter(d => d.id !== id); };
export const leftBefore = (s, id) => s.community?.departed?.find(d => d.id === id);
