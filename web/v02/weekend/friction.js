import {canWork,isElder} from './family.js';
import {profileFor} from './resident-personality.js';
import {calendar, HOUR} from './weather.js';

// What passes between two residents. Friendship is time shared, and it shows in
// what people choose to do, never in how fast they work. Strain comes only from
// something one of them did, and passes with time, an apology or a fixed cause.
// One record per pair in s.ties, keyed by both ids in alphabetical order.
// The hours are in docs/village-life.md.
export const STRAINED = 40, FRIENDS = 24, CLOSE = 64;
// Hours of company to become friends, and close friends (Hall, 2018: about 50 and
// 200). After that there is less left to learn about each other.
export const FRIEND_HOURS = 50, CLOSE_HOURS = 200;
// Company two people can take in properly in one day.
export const DAY_HOURS = 4;
export const COOLING = 3, APOLOGY = 25;
const SOON = 20; // Strain at which someone notices they owe an apology.
const TOLERATED = 3; // Nights a housemate lets pass in a fortnight.
const HURT = {woken: 6, chores: 30, noise: 12, idle: 30, plate: 8};
const REASONS = {
  woken: (by, to) => `${by} keeps coming in late and waking ${to}.`,
  chores: (by, to) => `${to} feels that ${by} left most of last week’s work to the others.`,
  noise: (by, to) => `${by} promised to come in quietly, then woke ${to} again.`,
  plate: (by, to) => `${by} ate the portion ${to} had put a name on in the shared fridge.`,
  idle: (by, to) => `${by} promised ${to} a fairer share of the work, and it has not happened.`,
};
const PROMISES = {plate: 'ask', woken: 'quiet', noise: 'quiet', chores: 'share', idle: 'share'};
const SLOW_TO_APOLOGISE = ['Stubborn', 'Private', 'Reserved', 'Independent', 'Quiet'];

const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
const dayOf = s => calendar(s.time).absoluteDay;
const friendship = (a, b) => a.friendships?.[b.id] || 0;
const nameOf = (s, id) => s.people.find(r => r.id === id)?.name;
export const tieBetween = (s, a, b) => s.ties?.pairs[key(a.id, b.id)];
export const strainBetween = (s, a, b) => tieBetween(s, a, b)?.strain || 0;
export const atOdds = (s, a, b) => strainBetween(s, a, b) >= STRAINED;
export function strainReason(s, a, b) {
  const tie = tieBetween(s, a, b);
  return tie?.reason ? REASONS[tie.reason](nameOf(s, tie.by), nameOf(s, tie.by === a.id ? b.id : a.id)) : '';
}

const fresh = s => ({version: 1, hour: Math.floor(s.time / HOUR), day: dayOf(s), pairs: {}, asked: [], news: []});
function ensureTie(s, a, b) {
  s.ties ??= fresh(s);
  return s.ties.pairs[key(a.id, b.id)] ??= {day: dayOf(s), hours: 0, strain: 0};
}
export function villageTies(s, r) {
  const others = s.people.filter(p => p !== r);
  return {close: others.filter(p => friendship(r, p) >= CLOSE && !atOdds(s, r, p)), strained: others.filter(p => atOdds(s, r, p))};
}

export function grow(score, hours) {
  const early = FRIENDS / FRIEND_HOURS, later = (CLOSE - FRIENDS) / (CLOSE_HOURS - FRIEND_HOURS);
  const toFriends = Math.min(hours, Math.max(0, FRIENDS - score) / early);
  score += toFriends * early; hours -= toFriends;
  const toClose = Math.min(hours, Math.max(0, CLOSE - score) / later);
  return Math.min(100, score + toClose * later + (hours - toClose) * later / 2);
}
// Hours of company, as two people would remember them. `heard` is someone who was
// listened to, which counts for more. People at odds keep what they had, no more.
export function shareTime(s, a, b, hours, heard) {
  const tie = ensureTie(s, a, b), today = dayOf(s);
  if (tie.day !== today) { tie.day = today; tie.hours = 0; }
  const taken = Math.min(hours, DAY_HOURS - tie.hours);
  tie.hours += taken;
  const cool = atOdds(s, a, b);
  for (const [r, other] of [[a, b], [b, a]]) {
    r.friendships ??= {};
    r.friendships[other.id] = cool ? friendship(r, other) : grow(friendship(r, other), taken * (heard === r.id ? 1.5 : 1));
  }
}

function ease(s, pair, relief) {
  const tie = s.ties.pairs[pair];
  tie.strain = Math.max(0, tie.strain - relief);
  if (tie.strain) return;
  delete tie.reason; delete tie.by; delete tie.since;
  s.ties.asked = s.ties.asked.filter(p => p !== pair);
}
function hurt(s, by, to, reason, say) {
  const tie = ensureTie(s, by, to), today = dayOf(s), before = tie.strain;
  // Close friends give each other the benefit of the doubt.
  tie.strain = Math.min(100, before + HURT[reason] * (friendship(to, by) >= CLOSE ? .5 : 1));
  tie.reason = reason; tie.by = by.id; tie.last = today; tie.since ??= today;
  if (before < STRAINED && tie.strain >= STRAINED && !(tie.told > today - 14)) {
    tie.told = today;
    say?.(s, `${to.name} is upset with ${by.name}. ${strainReason(s, by, to)}`);
  }
}
const promised = (tie, by, promise) => tie?.promise === promise && tie.promiser === by.id;

// Someone comes home to bed. Housemates already asleep wake up: now and then is part
// of living together, night after night is not. A promise to be quiet holds until they
// are too worn out to think of it.
export function cameHome(s, r, say) {
  if (r.restSite == null || r.sleepNight === undefined) return;
  s.ties ??= fresh(s);
  const nights = s.ties.nights ??= {};
  if (nights[r.id] === r.sleepNight) return; // Back from the toilet, not in late.
  nights[r.id] = r.sleepNight;
  const today = dayOf(s);
  for (const other of s.people) {
    if (other === r || other.restSite !== r.restSite || other.tentPhase !== 'inside' || !other.sleepUntil || s.time - other.tentAt < HOUR / 2) continue;
    const tie = ensureTie(s, r, other);
    if (promised(tie, r, 'quiet')) {
      if (r.energy < 25) hurt(s, r, other, 'noise', say);
      continue;
    }
    tie.woken = today - (tie.wokenDay ?? today) > 14 ? 1 : (tie.woken || 0) + 1;
    tie.wokenDay = today;
    if (tie.woken > TOLERATED) hurt(s, r, other, 'woken', say);
  }
}

// Compare actual hours, including shifts. Legacy records lacked town time.
const NOTICEABLE = 10 * HOUR;
function weighTheWeek(s, today, say) {
  const week = s.ties.week;
  if (week && today - week.day < 7) return;
  if (week) {
    // Nobody counts hours against children, the old or someone with a newborn.
    const done = s.people.filter(r => canWork(s, r) && !isElder(s, r) && Object.hasOwn(week.work, r.id) && (r.contributed!==undefined||!week.away.includes(r.id))).map(r => ({r, work: (r.contributed??r.work) - week.work[r.id]}));
    for (const {r, work} of done) {
      const others = done.filter(d => d.r !== r);
      if (others.length < 2) break;
      const usual = others.reduce((n, d) => n + d.work, 0) / others.length;
      if (usual < NOTICEABLE || work >= usual / 3) continue;
      const most = others.reduce((a, b) => b.work > a.work ? b : a).r;
      const tie = tieBetween(s, r, most), given = promised(tie, r, 'share');
      if (given && today - tie.talked < 7) continue; // They have not had a full week to show it.
      hurt(s, r, most, given ? 'idle' : 'chores', say);
    }
  }
  s.ties.week = {day: today, work: Object.fromEntries(s.people.map(r => [r.id, r.contributed??r.work])), away: []};
}
// Someone who promised a fairer share takes fewer breaks for the next fortnight.
export const makingAmends = (s, r) => Object.values(s.ties?.pairs || {}).some(tie => promised(tie, r, 'share') && dayOf(s) - tie.talked < 14);

// The last ready food in the shared fridge had someone else's name on it.
export function tookPlate(s, by, to, say) {
  if (!by || !to || by === to || promised(ensureTie(s, by, to), by, 'ask')) return;
  hurt(s, by, to, 'plate', say);
}

export const talkAsked = (s, a, b) => !!s.ties?.asked.includes(key(a.id, b.id));
// The player suggests a talk. It comes sooner than it would have, and settles no more.
export function askToTalk(s, a, b) {
  const tie = tieBetween(s, a, b);
  if (!tie?.reason) return `${a.name} and ${b.name} have nothing to settle.`;
  if (talkAsked(s, a, b)) return `${a.name} and ${b.name} already mean to talk.`;
  if (dayOf(s) - tie.talked < 3) return `${a.name} and ${b.name} have just talked. Give it a few days.`;
  s.ties.asked.push(key(a.id, b.id));
  return '';
}
export function talkDue(s, r) {
  if (!s.ties?.asked.length) return;
  return s.people.find(p => p !== r && talkAsked(s, r, p));
}
// An apology helps without undoing what happened. What lasts is the promise.
export function clearTheAir(s, a, b) {
  const tie = tieBetween(s, a, b), pair = key(a.id, b.id);
  s.ties.asked = s.ties.asked.filter(p => p !== pair);
  if (!tie?.reason) return;
  const by = nameOf(s, tie.by), to = nameOf(s, tie.by === a.id ? b.id : a.id);
  tie.talked = dayOf(s); tie.promise = PROMISES[tie.reason]; tie.promiser = tie.by; delete tie.woken;
  // Small things are settled between the two of them.
  if (tie.told >= tie.since) s.ties.news.push(`${by} apologised to ${to}, and promised ${{quiet: 'to come in quietly from now on', share: 'to do a fairer share', ask: 'to ask before eating a labelled portion'}[tie.promise]}.`);
  tie.since = tie.talked;
  ease(s, pair, APOLOGY);
}
// The one at fault speaks first.
const talks = {
  plate: ['The plate with your name on it. That was me.', 'I was looking forward to it all morning.', 'There was nothing else ready. I should have asked.', 'Ask me next time. I’d have halved it.'],
  woken: ['I keep waking you when I come in. I’m sorry.', 'I lie there until two after that.', 'I’ll leave my boots outside and use the small lamp.', 'That would help. Thank you for saying it.'],
  noise: ['I said I’d be quiet, and I wasn’t.', 'You were falling over. I was still angry.', 'I’ll come home before I get that tired.', 'All right.'],
  chores: ['I left you with too much last week.', 'I noticed. I didn’t know how to say it.', 'I’ll take my share this week.', 'Then I’ll stop counting.'],
  idle: ['I told you I’d do more, and I didn’t.', 'So what happened?', 'I kept putting it off. I’m starting tomorrow.', 'Tomorrow, then.'],
};
export function repairTalk(s, a, b) {
  const tie = tieBetween(s, a, b);
  if (!tie?.reason || !talkAsked(s, a, b)) return;
  return {kind: 'repair', topic: 'what has been bothering them', subject: 'making up', lead: tie.by, lines: talks[tie.reason]};
}

// A friend who could use company or cheering up, closest first.
export function friendToCheer(s, r) {
  return s.people.filter(p => p !== r && friendship(r, p) >= FRIENDS && !atOdds(s, r, p) && Math.min(p.needs.social, p.needs.fun) < 25)
    .sort((a, b) => friendship(r, b) - friendship(r, a))[0];
}
// Who someone would rather live with, or apart from, if anyone asked.
export function homeWish(s, r) {
  if (r.home != null) {
    const strained = s.people.find(p => p !== r && p.home === r.home && atOdds(s, r, p));
    if (strained) return `${r.name} would rather not share a home with ${strained.name} right now.`;
  }
  const friend = villageTies(s, r).close.filter(p => p.home == null || p.home !== r.home).sort((a, b) => friendship(r, b) - friendship(r, a))[0];
  return friend ? `${r.name} would like to live with ${friend.name}.` : '';
}

const working = r => ['build', 'produce', 'install'].includes(r.action) && !r.walk?.length;
const sameTask = (a, b) => a.job != null && a.job === b.job || a.operation != null && a.operation === b.operation;
// Reads whole game hours and days off the clock, so a longer step gives the same result.
export function frictionStep(s, say) {
  if (s.stage !== 'playing') return;
  const hour = Math.floor(s.time / HOUR), today = dayOf(s), ties = s.ties ??= fresh(s);
  while (ties.news.length) say?.(s, ties.news.shift());
  if (ties.hour === hour && ties.week) return;
  ties.hour = hour;
  const days = today - ties.day;
  ties.day = today;
  weighTheWeek(s, today, say);
  for (const r of s.people) if ((r.outsideWork || r.action === 'town') && !ties.week.away.includes(r.id)) ties.week.away.push(r.id);
  for (let i = 0; i < s.people.length; i++) for (let j = i + 1; j < s.people.length; j++) {
    const a = s.people[i], b = s.people[j], gathering = a.needTask?.gathering;
    // Working hours bring people together far less than free ones do.
    if (working(a) && working(b) && sameTask(a, b)) shareTime(s, a, b, .25);
    else if (gathering && gathering === b.needTask?.gathering && a.needTask.elapsed && b.needTask.elapsed) shareTime(s, a, b, 1);
    if (!days) continue;
    if (a.home != null && a.home === b.home) shareTime(s, a, b, .5);
    const tie = tieBetween(s, a, b);
    if (!tie?.strain) continue;
    if (tie.last < today - 1) ease(s, key(a.id, b.id), COOLING * days);
    if (tie.strain < SOON || talkAsked(s, a, b) || today - tie.talked < 7) continue;
    const patience = profileFor(tie.by === a.id ? a : b).traits.some(t => SLOW_TO_APOLOGISE.includes(t)) ? 9 : 4;
    if (today - tie.since >= patience) ties.asked.push(key(a.id, b.id));
  }
}
export function removeTies(s, id) {
  const t = s.ties;
  if (!t) return;
  for (const pair of Object.keys(t.pairs)) if (pair.split('|').includes(id)) delete t.pairs[pair];
  t.asked = t.asked.filter(pair => t.pairs[pair]);
  if (t.nights) delete t.nights[id];
  if (t.week) delete t.week.work[id];
}
export function validTies(s) {
  const t = s.ties;
  if (t === undefined) return true;
  const today = dayOf(s), object = v => !!v && typeof v === 'object' && !Array.isArray(v), whole = v => Number.isInteger(v) && v >= 0;
  const past = v => whole(v) && v <= today, optional = (v, test) => v === undefined || test(v);
  const words = v => Array.isArray(v) && v.every(x => typeof x === 'string');
  if (!object(t) || t.version !== 1 || !whole(t.hour) || t.hour > Math.floor(s.time / HOUR) || !past(t.day) || !object(t.pairs) || !words(t.asked) || !words(t.news) ||
      !optional(t.nights, v => object(v) && Object.values(v).every(Number.isInteger)) ||
      !optional(t.week, v => object(v) && past(v.day) && object(v.work) && Object.values(v.work).every(n => Number.isFinite(n) && n >= 0) && words(v.away))) return false;
  const here = new Set(s.people.map(r => r.id));
  for (const [pair, tie] of Object.entries(t.pairs)) {
    const ids = pair.split('|');
    // Someone may have left the village since.
    if (ids.some(id => !here.has(id))) { delete t.pairs[pair]; continue; }
    if (ids.length !== 2 || key(...ids) !== pair || ids[0] === ids[1] || !object(tie) || !past(tie.day) ||
        !(tie.hours >= 0 && tie.hours <= DAY_HOURS) || !(tie.strain >= 0 && tie.strain <= 100) ||
        !['last', 'since', 'told', 'talked', 'wokenDay'].every(k => optional(tie[k], past)) || !optional(tie.woken, whole) ||
        !optional(tie.reason, v => Object.hasOwn(REASONS, v)) || (tie.strain > 0) !== (tie.reason !== undefined) || tie.reason && (!ids.includes(tie.by) || tie.since === undefined || tie.last === undefined) ||
        !optional(tie.promise, v => ['quiet', 'share', 'ask'].includes(v) && ids.includes(tie.promiser) && tie.talked !== undefined)) return false;
  }
  t.asked = t.asked.filter(pair => Object.hasOwn(t.pairs, pair));
  return true;
}
