// A resident who has decided to go walks to the entrance and is taken out of
// the village. Every record that names them has to let go too, or the save would
// refer to someone who no longer exists.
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
  for (const r of s.people.filter(r => r.farewell?.gone)) removeResident(s, c, r, {say, note});
}

export function removeResident(s, c, r, {say, note}) {
  const {id} = r, topic = r.farewell?.topic || 'food';
  s.people = s.people.filter(p => p !== r);
  for (const p of s.people) {
    if ((p.friendships?.[id] || 0) >= 24) p.needs.social = Math.max(0, p.needs.social - 20);
    if (p.friendships) delete p.friendships[id];
    if (p.rituals) p.rituals = p.rituals.filter(v => v.friend !== id);
    for (const m of p.mind?.memories || []) if (m.other === id) delete m.other;
    if (p.welcome && (p.welcome.guest === id || p.welcome.guide === id)) delete p.welcome;
    if (p.downtime?.companion === id) p.downtime = null;
    rememberShared(s, p, `${r.name} left the village. I keep looking for them at supper.`);
  }
  for (const p of s.people) if (p.errand?.patient === id) { delete p.errand; p.cargo = false; }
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
  (c.departed ??= []).push({id, day: day(s), topic});
  const text = `${r.name} has left the village after weeks of being ${feeling(topic)}. A letter may come if things improve.`;
  say(s, text); note(s, 'meeting', text);
  settleLeaver(s, r, say);
}

// Letters: someone who left does not write again for about three months.
export const awayTooRecently = (s, id) => !!s.community?.departed?.some(d => d.id === id && Math.floor(day(s) / 7) < Math.floor(d.day / 7) + RETURN_WEEKS);
export const cameBack = (s, id) => { if (s.community?.departed) s.community.departed = s.community.departed.filter(d => d.id !== id); };
export const leftBefore = (s, id) => s.community?.departed?.find(d => d.id === id);
