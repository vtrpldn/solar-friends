import {profileFor} from './resident-personality.js';
import {calendar, HOUR} from './weather.js';

// What an hour at each place does for people. Per second of a visit:
// social only with company, fun always, energy as rest (negative is effort).
// bond is how many hours of company one shared visit is worth to a friendship. Authored values.
const feel = (social, fun, energy, bond, mood) => ({social, fun, energy, bond, mood});
export const PLAIN = feel(.22, .18, 0, .75, 'easy');
export const VENUE_FEEL = {
  'dance-courtyard': feel(.36, .32, -.06, 1.25, 'lively'),
  'music-gazebo': feel(.3, .26, 0, 1, 'lively'),
  coreto: feel(.3, .26, 0, 1, 'lively'),
  'campo-varzea': feel(.32, .34, -.08, 1, 'lively'),
  'casa-jogos': feel(.3, .24, 0, 1, 'easy'),
  'domino-pavilion': feel(.28, .2, .02, 1, 'easy'),
  cineclube: feel(.16, .32, .03, .75, 'easy'),
  'deck-banho': feel(.22, .24, .05, .75, 'easy'),
  mirante: feel(.18, .22, .05, .75, 'quiet'),
  'painting-garden': feel(.12, .3, .02, .75, 'quiet'),
  atelie: feel(.14, .28, .02, .75, 'quiet'),
  redario: feel(.08, .16, .14, .5, 'quiet'),
  'reading-room': feel(.08, .24, .06, .5, 'quiet'),
  'outdoor-classroom': feel(.2, .2, 0, .75, 'easy'),
  'community-hall': feel(.26, .2, .02, .75, 'easy'),
  'exercise-garden': feel(.14, .28, -.03, .75, 'easy'),
  'volleyball-court': feel(.24, .28, -.05, .75, 'lively'),
};
export const feelOf = key => VENUE_FEEL[key] || PLAIN;
const RESERVED = ['Reserved', 'Quiet', 'Private', 'Introspective', 'Independent'];
// Quiet people get more from quiet places, sociable people from lively ones.
export function moodFit(r, key) {
  const {mood} = feelOf(key), p = profileFor(r);
  const reserved = p.traits.some(t => RESERVED.includes(t)), sociable = p.temperament.socialAt >= 55;
  return mood === 'quiet' && reserved || mood === 'lively' && sociable ? 1.25 : mood === 'lively' && reserved || mood === 'quiet' && sociable ? .85 : 1;
}
const clamp = n => Math.max(0, Math.min(100, n));
export function enjoyVenue(r, key, dt, company) {
  const f = feelOf(key), fit = moodFit(r, key);
  r.needs.fun = clamp(r.needs.fun + dt * f.fun * fit);
  if (company) r.needs.social = clamp(r.needs.social + dt * f.social * fit);
  r.energy = clamp(r.energy + dt * f.energy);
}
// How well a place answers what someone is short of, for choosing where to go.
export function venuePull(r, key) {
  const f = feelOf(key), fit = moodFit(r, key);
  return ((100 - r.needs.social) / 100 * f.social + (100 - r.needs.fun) / 100 * f.fun) * fit * 8 + (r.energy < 50 ? f.energy * 30 : 0);
}
const level = (n, steps) => steps.filter(v => n >= v).length;
const WORDS = ['little', 'some', 'good', 'great'];
export function feelText(key) {
  const f = feelOf(key);
  const rest = f.energy >= .1 ? 'very restful' : f.energy >= .05 ? 'restful' : f.energy < 0 ? 'takes some energy' : '';
  return [`${WORDS[level(f.social, [.12, .2, .3])]} for company`, `${WORDS[level(f.fun, [.17, .22, .3])]} for fun`, rest].filter(Boolean).join(' · ');
}

// Cards. Practice and a clear head win hands; luck still decides plenty of them.
const cardSkill = r => 1 + Math.min(1.5, (r.mind?.hands || 0) / 400) + (r.energy >= 50 ? .3 : 0) +
  (profileFor(r).traits.some(t => ['Observant', 'Analytical', 'Perceptive', 'Watchful'].includes(t)) ? .4 : 0);
function chance(seed, a, b) {
  let x = (seed | 0) ^ Math.imul(a, 0x45d9f3b) ^ Math.imul(b + 1, 0x2f1b3a5);
  x = Math.imul(x ^ x >>> 16, 0x45d9f3b); x = Math.imul(x ^ x >>> 16, 0x45d9f3b);
  return ((x ^ x >>> 16) >>> 0) / 4294967296;
}
export function playHand(s, a, b, round, site) {
  const [first, second] = a.id < b.id ? [a, b] : [b, a];
  const odds = cardSkill(first) / (cardSkill(first) + cardSkill(second));
  for (const r of [a, b]) {
    const mind = r.mind ??= {memories: [], quietUntil: 0};
    mind.hands = (mind.hands || 0) + 1;
  }
  return chance(s.landSeed || 0, round, site) < odds ? first : second;
}
// The evening's scores become a result once nobody can play another hand that night.
export function tournamentWinner(s, board) {
  if (!board.scores || board.crowned === board.gameDay) return;
  const {hour, absoluteDay} = calendar(s.time);
  if (absoluteDay === board.gameDay && hour < 21) return;
  board.crowned = board.gameDay;
  const ranked = Object.entries(board.scores).sort((x, y) => y[1] - x[1]);
  if (!ranked.length || ranked[1]?.[1] === ranked[0][1]) return;
  const r = s.people.find(p => p.id === ranked[0][0]);
  return r && {resident: r, hands: ranked[0][1]};
}

// Invitations. The village asks around, and each friend answers for themselves.
export const INVITE_HOURS = 3;
export function invitationAnswer(s, r, site, {committed, strained, closed}) {
  const no = why => ({yes: false, why});
  if (closed) return no('the venue is closed');
  if (site.guests?.includes(r.id)) return no('has already been');
  if (r.outsideWork || r.action === 'town') return no('is in town');
  if (r.sleepUntil || r.tentPhase || r.action === 'rest') return no('is resting');
  if (r.canoe) return no('is on the water');
  if (r.needTask || r.welcome) return no('is busy for a moment');
  if (r.cargo || r.stockRun || r.unpack) return no('is carrying something');
  if (r.energy < 30) return no('is too tired');
  if (Math.min(r.needs.hunger, r.needs.bladder, r.needs.bowels, r.needs.hydration) < 30) return no('has to look after themselves first');
  if (strained) return no(`would rather not sit with ${strained.name} right now`);
  // Someone in the middle of a job stops only if the break would do them good.
  if (committed && Math.min(r.needs.social, r.needs.fun) > 70) return no('wants to finish a job first');
  return {yes: true, why: ''};
}
export const invitationEnd = s => s.time + INVITE_HOURS * HOUR;
