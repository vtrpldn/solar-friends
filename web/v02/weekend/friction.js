import {profileFor} from './resident-personality.js';
import {calendar, DAY, HOUR} from './weather.js';

// What passes between two residents beyond the friendship score: when they last
// spent time together, and any strain. One record per pair in s.ties, keyed by
// both ids in alphabetical order, so the two can never disagree about it.
// Rates are authored; see docs/village-life.md.
export const STRAINED = 40;
export const CLOSE = 64;
// Friendships hold for this long without contact, then fade to acquaintance.
export const FADE_AFTER = 10, FADE_FLOOR = 20;
export const TALK_RELIEF = 30, LEISURE_RELIEF = 5;
const WARMTH = 4; // Strain that passes by itself on a day that adds none.
const REASONS = {
  hours: 'They keep different hours under one roof.',
  tired: 'They have been working side by side while worn out.',
  methods: 'They keep disagreeing about how a job should be done.',
};
// Traits that rub against each other over a shared job.
const PARTICULAR = ['Exacting', 'Precise', 'Meticulous', 'Methodical', 'Organized', 'Traditional', 'Stubborn'];
const LOOSE = ['Restless', 'Impatient', 'Spontaneous', 'Experimental', 'Playful', 'Inventive'];
const has = (r, list) => profileFor(r).traits.some(t => list.includes(t));
export const differentMethods = (a, b) => has(a, PARTICULAR) && has(b, LOOSE) || has(b, PARTICULAR) && has(a, LOOSE);

const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const dayOf = s => calendar(s.time).absoluteDay;
const friendship = (a, b) => a.friendships?.[b.id] || 0;
export const tieBetween = (s, a, b) => s.ties?.pairs[key(a.id, b.id)];
export const strainBetween = (s, a, b) => tieBetween(s, a, b)?.strain || 0;
export const atOdds = (s, a, b) => strainBetween(s, a, b) >= STRAINED;
export const strainReason = tie => REASONS[tie?.reason] || '';

function ensureTie(s, a, b) {
  s.ties ??= {version: 1, hour: Math.floor(s.time / HOUR), day: dayOf(s), pairs: {}, asked: []};
  return s.ties.pairs[key(a.id, b.id)] ??= {met: dayOf(s), strain: 0};
}
export function villageTies(s, r) {
  const others = s.people.filter(p => p !== r);
  return {close: others.filter(p => friendship(r, p) >= CLOSE && !atOdds(s, r, p)), strained: others.filter(p => atOdds(s, r, p))};
}
// Time spent together counts as contact and eases whatever is between them.
export function spentTime(s, a, b, relief = 0) {
  const tie = ensureTie(s, a, b);
  tie.met = dayOf(s);
  // Pleasant company helps once a day. It does not wear away a cause that is still there.
  if (!relief || !tie.strain || tie.eased === tie.met) return;
  tie.eased = tie.met;
  ease(s, key(a.id, b.id), relief);
}
function ease(s, pair, relief) {
  const tie = s.ties.pairs[pair];
  tie.strain = Math.max(0, tie.strain - relief);
  if (tie.strain < STRAINED) s.ties.asked = s.ties.asked.filter(p => p !== pair);
  if (!tie.strain) delete tie.reason;
}
// A pair's first talks of the day count in full. After that they are just chatting,
// so a player who keeps starting talks in first person cannot buy a friendship in an hour.
export const FULL_TALKS = 3;
export function talkWorth(s, a, b) {
  const tie = ensureTie(s, a, b), today = dayOf(s);
  if (tie.talkDay !== today) { tie.talkDay = today; tie.talks = 0; }
  return ++tie.talks > FULL_TALKS ? .25 : 1;
}
// Friendship grows more slowly once two people are close.
export const warmer = (score, gain) => Math.min(100, score + (score >= CLOSE ? gain / 2 : gain));
function strain(s, a, b, amount, reason, say) {
  const tie = ensureTie(s, a, b), before = tie.strain;
  // Close friends give each other the benefit of the doubt.
  tie.strain = Math.min(100, before + amount * (friendship(a, b) >= CLOSE ? .5 : 1));
  if (!tie.reason || before < STRAINED) tie.reason = reason;
  tie.fresh = dayOf(s);
  if (before < STRAINED && tie.strain >= STRAINED && !(tie.told > dayOf(s) - 7)) {
    tie.told = dayOf(s);
    say?.(s, `${a.name} and ${b.name} are getting on each other’s nerves. ${REASONS[tie.reason]}`);
  }
}

export const talkAsked = (s, a, b) => !!s.ties?.asked.includes(key(a.id, b.id));
// The player asks two people to talk. They do it at the next moment both can stop.
export function askToTalk(s, a, b) {
  if (!atOdds(s, a, b)) return `${a.name} and ${b.name} have nothing to settle.`;
  if (talkAsked(s, a, b)) return `${a.name} and ${b.name} have already agreed to talk.`;
  s.ties.asked.push(key(a.id, b.id));
  return '';
}
export function talkDue(s, r) {
  if (!s.ties?.asked.length) return;
  return s.people.find(p => p !== r && talkAsked(s, r, p));
}
export function clearTheAir(s, a, b) {
  spentTime(s, a, b);
  ease(s, key(a.id, b.id), talkAsked(s, a, b) ? 100 : TALK_RELIEF);
}
// Words for a talk between two people at odds.
const talks = {
  hours: ['I hear you every time you come in at night.', 'I had no idea. I can leave my boots outside.', 'That would help. I could be quieter at dawn too.', 'Deal.'],
  tired: ['I snapped at you on that job. I was worn out.', 'So was I. I should have said so.', 'Next time one of us calls a break?', 'And the other one listens.'],
  methods: ['You redid my work yesterday.', 'I thought I was helping.', 'Ask me first?', 'I will. Show me how you do it?'],
};
export function repairTalk(s, a, b) {
  if (!atOdds(s, a, b)) return;
  return {kind: 'repair', topic: 'what has been bothering them', subject: 'making up', lead: a.id,
    lines: talks[tieBetween(s, a, b).reason] || talks.tired};
}

// Pace of someone working beside others on the same job.
export function companyPace(s, r) {
  if (r.job == null && r.operation == null) return 1;
  let pace = 1;
  for (const p of s.people) {
    if (p === r || p.walk?.length || !(r.job != null && p.job === r.job || r.operation != null && p.operation === r.operation)) continue;
    if (atOdds(s, r, p)) return .9;
    if (friendship(r, p) >= CLOSE) pace = 1.08;
  }
  return pace;
}

const working = r => ['build', 'produce', 'install'].includes(r.action);
// Reads whole game hours and days off the clock, so a longer step gives the same result.
export function frictionStep(s, say) {
  if (s.stage !== 'playing') return;
  const hour = Math.floor(s.time / HOUR), today = dayOf(s);
  s.ties ??= {version: 1, hour, day: today, pairs: {}, asked: []};
  if (s.ties.hour === hour) return;
  s.ties.hour = hour;
  const newDay = s.ties.day !== today;
  s.ties.day = today;
  for (let i = 0; i < s.people.length; i++) for (let j = i + 1; j < s.people.length; j++) {
    const a = s.people[i], b = s.people[j];
    if (working(a) && working(b) && (a.job != null && a.job === b.job || a.operation != null && a.operation === b.operation)) {
      spentTime(s, a, b);
      if (Math.min(a.energy, b.energy) < 35) strain(s, a, b, 6, 'tired', say);
      else if (differentMethods(a, b)) strain(s, a, b, 5, 'methods', say);
    }
    if (!newDay) continue;
    const roof = a.home != null && a.home === b.home;
    if (roof) {
      spentTime(s, a, b);
      if (Math.abs(profileFor(a).temperament.bedtime - profileFor(b).temperament.bedtime) >= 1.25) strain(s, a, b, 9, 'hours', say);
    }
    const tie = tieBetween(s, a, b);
    if (tie?.strain && !(tie.fresh >= today - 1)) ease(s, key(a.id, b.id), WARMTH);
    const score = Math.max(friendship(a, b), friendship(b, a));
    if (!score) continue;
    const known = ensureTie(s, a, b), apart = today - known.met >= FADE_AFTER, odds = known.strain >= STRAINED;
    if (!apart && !odds) continue;
    for (const [r, other] of [[a, b], [b, a]]) {
      const now = friendship(r, other);
      if (now > FADE_FLOOR) r.friendships[other.id] = Math.max(FADE_FLOOR, now - (odds ? 2 : 1));
    }
  }
}
export function removeTies(s, id) {
  for (const pair of Object.keys(s.ties?.pairs || {})) if (pair.split('|').includes(id)) delete s.ties.pairs[pair];
  if (s.ties) s.ties.asked = s.ties.asked.filter(pair => s.ties.pairs[pair]);
}
export function validTies(s) {
  if (s.ties === undefined) return true;
  const t = s.ties;
  if (!t || t.version !== 1 || !Number.isInteger(t.hour) || t.hour < 0 || t.hour > Math.floor(s.time / HOUR) ||
      !Number.isInteger(t.day) || t.day < 0 || t.day > dayOf(s) || !t.pairs || typeof t.pairs !== 'object' || Array.isArray(t.pairs) || !Array.isArray(t.asked)) return false;
  const here = new Set(s.people.map(r => r.id));
  for (const [pair, tie] of Object.entries(t.pairs)) {
    const ids = pair.split('|');
    // Someone may have left the village since.
    if (ids.some(id => !here.has(id))) { delete t.pairs[pair]; continue; }
    if (ids.length !== 2 || key(...ids) !== pair || ids[0] === ids[1] || !tie || !Number.isInteger(tie.met) || ['eased', 'fresh', 'told', 'talkDay', 'talks'].some(k => tie[k] !== undefined && !Number.isInteger(tie[k])) || tie.met < 0 || tie.met > dayOf(s) ||
        !Number.isFinite(tie.strain) || tie.strain < 0 || tie.strain > 100 ||
        (tie.reason !== undefined && !Object.hasOwn(REASONS, tie.reason))) return false;
  }
  t.asked = t.asked.filter(pair => Object.hasOwn(t.pairs, pair));
  return true;
}
