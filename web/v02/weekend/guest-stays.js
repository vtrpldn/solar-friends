// Guests who stay the night. A finished home or canvas tent that nobody lives in
// can be opened to them. They book for a weekend, walk in from the road, sleep, wash,
// use a toilet, eat what the stores can spare, look around, pay and leave a review.
// Nothing here is given: money follows nights slept and plates served, and bookings
// follow reviews. Rules and sources: docs/guest-stays.md.
import {CAST, names} from '../residents/roster.js';
import {clock, ensureCommunity} from './village-life.js';
import {awayTooRecently} from './departures.js';
import {DAY, HOUR} from './weather.js';
import {brl} from './money.js';
import {counted} from './amounts.js';
import {eatMeal, foodPortions} from './food-storage.js';
import {transact} from './finances.js';
import {tendedProjects} from './wild-land.js';
import {villageMood} from './wellbeing.js';

export const NIGHTLY = {home: 70, tent: 40}; // per guest
export const MEAL_PRICE = {breakfast: 15, lunch: 30, supper: 30};
export const MEAL_PLANS = {
  all: {name: 'All meals', serves: ['breakfast', 'lunch', 'supper']},
  breakfast: {name: 'Breakfast only', serves: ['breakfast']},
  none: {name: 'No meals', serves: []},
};
export const ARRIVE = {weekday: 4, hour: 17}, LEAVE = {weekday: 6, hour: 14}, NIGHTS = 2;
// Guests wait this late on Friday for a bed that is still being made up.
export const LAST_CHECK_IN = 21;
export const PREPARE_WORK = {home: 1.5 * HOUR, tent: .5 * HOUR};
export const PREPARE = {home: 'prepare_guest_home', tent: 'prepare_guest_tent'};
export const REVIEWS_KEPT = 10, LETTER_DAYS = 28;
// A place nobody has reviewed is judged like a middling one.
const UNKNOWN = {stars: 3, weight: 2};
const ODDS = {base: .05, stars: .5, goodwill: .15, low: .05, high: .8, each: .75};

const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
export const isTent = p => p.key.startsWith('canvas-tent');
const typeOf = p => isTent(p) ? 'tent' : 'home';
export const guestBeds = (p, defs) => defs[p.key].beds || 2;
// Residents cannot live or sleep where guests are welcome, until the last of them has gone.
export const forGuests = p => !!p?.lodging;
const weekStart = week => week * 7 * DAY - 9 * HOUR; // Monday 00:00, see clock()
function random(seed, index, salt) {
  let x = (seed | 0) ^ Math.imul(index | 0, 0x45d9f3b) ^ salt;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// What a guest does, in hours from Friday 00:00. `until` holds them there; without it a
// visit takes `hours`. The counts match a resident's day in docs/people-times.md.
const day = (d, rows) => rows.map(([at, kind, more]) => ({at: at + d * 24, kind, ...more, ...(more?.until && {until: more.until + d * 24})}));
const morning = [
  [7.3, 'toilet', {hours: .15, solid: true}], [7.6, 'wash', {hours: .1}], [8, 'meal', {hours: .35, meal: 'breakfast'}],
];
export const ITINERARY = [
  ...day(0, [[17, 'settle', {hours: .4}], [18.3, 'toilet', {hours: .1}], [19, 'meal', {hours: .4, meal: 'supper'}],
    [19.6, 'evening', {until: 21.5}], [21.5, 'toilet', {hours: .1}], [22, 'sleep', {until: 31}]]),
  ...day(1, [...morning, [9.3, 'outing', {until: 11.3}], [11.5, 'toilet', {hours: .1}], [12, 'meal', {hours: .5, meal: 'lunch'}],
    [13, 'rest', {until: 14.8}], [15, 'outing', {until: 17.3}], [17.5, 'toilet', {hours: .1}], [17.8, 'wash', {hours: .1}],
    [19, 'meal', {hours: .4, meal: 'supper'}], [19.6, 'evening', {until: 21.5}], [21.5, 'toilet', {hours: .1}], [22, 'sleep', {until: 31}]]),
  ...day(2, [...morning, [9.3, 'outing', {until: 11.3}], [11.5, 'toilet', {hours: .1}], [12, 'meal', {hours: .5, meal: 'lunch'}],
    [13, 'rest', {until: 14}], [14, 'leave', {}]]),
];
const LEAVING = ITINERARY.length - 1, OUTINGS = ITINERARY.filter(i => i.kind === 'outing').length;
const HIDDEN = ['settle', 'toilet', 'wash', 'sleep'];
const DOING = {settle: 'Unpacking', toilet: 'Using the toilet', wash: 'Washing', meal: 'Eating', evening: 'Spending the evening',
  sleep: 'Asleep', outing: 'Looking around', rest: 'Resting', leave: 'Leaving'};
const FIRST_NAMES = ['Lívia', 'Otávio', 'Marta', 'Renato', 'Sílvia', 'Jorge', 'Paula', 'Tiago', 'Carla', 'Vicente', 'Débora', 'Ivan', 'Lúcia', 'Fábio', 'Sônia', 'Artur', 'Elisa', 'Nilo'];

export function rating(s) {
  const reviews = s.lodging?.reviews || [];
  return reviews.length ? reviews.reduce((n, r) => n + r.stars, 0) / reviews.length : null;
}
// Chance that one place is booked for a coming weekend. The region sends only so many
// people, so each further open place is booked less often than the one before.
export function bookingOdds(s, place = 0) {
  const reviews = s.lodging?.reviews || [];
  const known = (reviews.reduce((n, r) => n + r.stars, 0) + UNKNOWN.stars * UNKNOWN.weight) / (reviews.length + UNKNOWN.weight);
  return clamp(ODDS.base + (known - 1) / 4 * ODDS.stars + ensureCommunity(s).goodwill / 100 * ODDS.goodwill, ODDS.low, ODDS.high) * ODDS.each ** place;
}
// With `defs` the hundreds of wild trees on a plot are skipped.
export const openPlaces = (s, defs) => (defs ? tendedProjects(s, defs) : s.projects).filter(forGuests);
const MEALS_IN_STAY = ITINERARY.filter(i => i.kind === 'meal').map(i => i.meal);
// What a full weekend pays when every meal on offer is served.
export function weekendPrice(p, guests, meals) {
  return guests * (NIGHTS * NIGHTLY[typeOf(p)] + MEALS_IN_STAY.filter(m => MEAL_PLANS[meals].serves.includes(m)).reduce((n, m) => n + MEAL_PRICE[m], 0));
}

const built = (p, defs) => !p.removal && p.work >= defs[p.key]?.work;
export function guestPlaces(s, defs) {
  return s.projects.filter(p => !p.natural && defs[p.key] && (defs[p.key].kind === 'home' || isTent(p)) && built(p, defs));
}
export function openingError(s, p, defs) {
  if (s.stage !== 'playing' || !p || !guestPlaces(s, defs).includes(p)) return 'Only a finished home or canvas tent can take guests.';
  const living = s.people.filter(r => r.home === p.id), coming = (s.community?.arrivals || []).filter(a => a.home === p.id);
  if (living.length) return `${living.map(r => r.name).join(' and ')} ${living.length === 1 ? 'lives' : 'live'} here.`;
  if (coming.length) return `A bed here is kept for ${coming.map(a => names[a.id]).join(' and ')}.`;
  const resting = s.people.filter(r => r.restSite === p.id);
  if (resting.length) return `${resting.map(r => r.name).join(' and ')} ${resting.length === 1 ? 'is' : 'are'} sleeping here now. Try again in the morning.`;
  return '';
}
// Opens a place, changes its meals, or with meals null stops taking new bookings.
export function setGuestPlace(s, p, meals, defs) {
  if (meals === null) {
    if (!p?.lodging) return 'This place is not open to guests.';
    if (p.lodging.stay) p.lodging.open = false; // The guests already booked still come.
    else delete p.lodging;
    return '';
  }
  if (!Object.hasOwn(MEAL_PLANS, meals)) return 'Choose which meals to serve.';
  if (p?.lodging) { p.lodging.meals = meals; p.lodging.open = true; return ''; }
  const error = openingError(s, p, defs);
  if (error) return error;
  s.lodging ??= {version: 1, reviews: [], letters: []};
  p.lodging = {open: true, meals, ready: false, week: null, stay: null};
  return '';
}
// Places a resident still has to clean and make up.
export const toPrepare = (s, defs) => openPlaces(s, defs).filter(p => !p.lodging.ready && (p.lodging.open || p.lodging.stay) && !p.lodging.stay?.settled);
export const prepareRecipe = p => PREPARE[typeOf(p)];

// People from the wider cast sometimes come as guests first, and may write afterwards.
function curious(s, roll) {
  if (s.mode === 'sandbox') return null;
  const taken = new Set([...s.people.map(r => r.id), ...(s.community?.arrivals || []).map(a => a.id), ...guestLetters(s),
    ...openPlaces(s).flatMap(p => p.lodging.stay?.guests.map(g => g.person) || [])]);
  const pool = CAST.filter(id => !taken.has(id) && !awayTooRecently(s, id));
  return pool.length ? pool[Math.floor(roll * pool.length)] : null;
}
function book(s, p, week, defs, say, label) {
  const l = p.lodging, roll = salt => random(s.landSeed || 0, week * 977 + p.id, salt), beds = guestBeds(p, defs);
  const party = clamp(beds - (roll(0x77e) < .35 ? 1 : 0) - (beds > 2 && roll(0x3b1) < .5 ? 1 : 0), 1, beds);
  const person = roll(0x4c7) < .35 ? curious(s, roll(0x9d3)) : null, first = Math.floor(roll(0x1f5) * FIRST_NAMES.length);
  const guests = Array.from({length: party}, (_, k) => ({
    name: k === 0 && person ? names[person] : FIRST_NAMES[(first + k * 5) % FIRST_NAMES.length],
    ...(k === 0 && person ? {person} : {}), look: Math.floor(roll(0x61 + k) * 6),
  }));
  l.stay = {phase: 'booked', week, meals: l.meals, guests, settled: false, paid: false, served: 0, earned: 0, problems: {}, seen: []};
  say(s, `${label}: ${guests.map(g => g.name).join(' and ')} booked for the weekend. They arrive on Friday at ${ARRIVE.hour}:00.${l.ready ? '' : ' It still needs making up.'}`);
}
const problem = (stay, id) => { stay.problems[id] = (stay.problems[id] || 0) + 1; };

function review(s, p, defs, api) {
  const {stay} = p.lodging, bad = stay.problems, party = stay.guests.length, notes = [];
  let stars = 5;
  const lose = (n, text) => { stars -= n; notes.push(text); };
  if (!stay.settled) lose(4, bad.lost ? 'we found no way through to the house' : 'the bed was never made up');
  else {
    if (bad.late) lose(1, 'we waited hours for the bed');
    if (bad.meal) lose(bad.meal > party * 2 ? 2 : 1, `${counted(bad.meal, 'promised meal')} never came`);
    if (bad.water) lose(1, 'we could not find drinking water');
    if (bad.toilet) lose(1, 'there was no toilet to use');
    if (bad.wash) lose(1, 'there was nowhere to wash');
    if (stay.seen.length < 2) lose(1, 'there was little to see');
    if (s.mode !== 'sandbox' && villageMood(s) < 40) lose(1, 'the residents seemed unhappy');
  }
  stars = clamp(stars, 1, 5);
  const text = notes.length ? notes.join(', ').replace(/^./, c => c.toUpperCase()) + '.' : 'Good beds, good company. We would come again.';
  s.lodging.reviews.unshift({day: clock(s.time).absoluteDay, stars, by: stay.guests[0].name, place: api.label(p), text});
  s.lodging.reviews.length = Math.min(s.lodging.reviews.length, REVIEWS_KEPT);
  const {person} = stay.guests[0];
  // Someone who came out of curiosity and was well looked after may ask to join.
  if (person && stars >= 4 && villageMood(s) >= 50 && random(s.landSeed || 0, stay.week * 977 + p.id, 0x2b9) < .6)
    s.lodging.letters.push({id: person, day: clock(s.time).absoluteDay});
  return stars;
}
// Letters from former guests stay open for four weeks.
export function guestLetters(s) {
  const today = clock(s.time).absoluteDay;
  return (s.lodging?.letters || []).filter(l => today - l.day < LETTER_DAYS && !awayTooRecently(s, l.id)).map(l => l.id);
}
export const stayedOn = (s, id) => s.lodging?.letters.find(l => l.id === id)?.day;

function settleBill(s, p, defs, api) {
  const {stay} = p.lodging, {guests} = stay;
  stay.paid = true;
  const label = api.label(p), amount = stay.settled ? guests.length * NIGHTS * NIGHTLY[typeOf(p)] + stay.earned : 0;
  const stars = review(s, p, defs, api);
  if (amount) transact(s, amount, 'guests', `${label}: ${counted(guests.length, 'guest')}, ${NIGHTS} nights and ${counted(stay.served, 'meal')}`);
  const who = guests.map(g => g.name).join(' and ');
  api.say(s, stay.settled ? `${label}: ${who} left${amount && s.mode !== 'sandbox' ? ' and paid ' + brl(amount) : ''}. Their review: ${stars} of 5 stars.`
    : `${label}: ${who} went home on Friday night because ${stay.problems.lost ? 'they could not reach the door' : 'no bed was ready'}. They paid nothing and left 1 star.`);
}

// The stores feed residents first: a guest gets a plate only if one is left for everyone.
function servePlate(s) {
  return s.mode === 'sandbox' || foodPortions(s) > s.people.length && eatMeal(s, undefined, false, false);
}
function finishItem(s, p, stay, g, item, api) {
  const free = s.mode === 'sandbox';
  const drink = () => { if (!free && !api.drink(g)) problem(stay, 'water'); };
  if (item.kind === 'settle') { stay.settled = true; p.lodging.ready = false; }
  if (item.kind === 'toilet' && !free && !(g.site !== undefined && api.useToilet(g.site, item.solid))) problem(stay, 'toilet');
  if (item.kind === 'wash' && !free && !(g.site !== undefined && api.wash(g.site))) problem(stay, 'wash');
  if (item.kind === 'meal') {
    drink();
    // Guests who were not promised a meal eat the food they brought.
    if (MEAL_PLANS[stay.meals].serves.includes(item.meal)) {
      if (servePlate(s)) { stay.served++; stay.earned += MEAL_PRICE[item.meal]; } else problem(stay, 'meal');
    }
  }
  if (item.kind === 'outing') { drink(); if (g.site !== undefined && !stay.seen.includes(g.site)) stay.seen.push(g.site); }
}
// Where the next thing on the list happens: {x, z, facing?, site?, pose?}, or null.
function destination(s, p, stay, g, k, item, api) {
  switch (item.kind) {
    case 'toilet': return api.toilet(g, p, item.solid);
    case 'wash': return api.washPlace(g, p);
    case 'meal': return api.table(g, k);
    case 'evening': return api.evening(g, k) || api.front(p, k, g);
    case 'outing': {
      // The party goes together, and prefers a place it has not seen.
      const visit = ITINERARY.slice(0, g.next).filter(i => i.kind === 'outing').length;
      return api.sight(g, k, stay.week * OUTINGS + visit + p.id, stay.seen);
    }
    case 'rest': return api.front(p, k, g);
    case 'leave': return api.exit();
    default: return api.door(p);
  }
}
// Home again on Friday night, unpaid.
function turnAway(s, stay) {
  stay.leaveAt = s.time;
  for (const g of stay.guests) { g.next = LEAVING; g.begun = null; g.target = null; g.walk = []; delete g.waiting; }
}
function guestTurn(s, p, stay, g, k, dt, friday, api) {
  const item = ITINERARY[g.next], at = item.kind === 'leave' && stay.leaveAt || friday + item.at * HOUR;
  if (s.time < at) return;
  const skip = () => { g.next++; g.begun = null; g.target = null; g.walk = []; };
  if (item.kind === 'settle' && !p.lodging.ready && !stay.settled) {
    // Waiting outside while somebody makes the bed.
    if (s.time >= friday + LAST_CHECK_IN * HOUR) { turnAway(s, stay); return; }
    if (s.time >= at + HOUR && !stay.problems.late) problem(stay, 'late');
    if (!g.waiting) { const spot = api.front(p, k, g); if (spot) api.walk(g, g.waiting = spot, dt); }
    else api.walk(g, g.waiting, dt);
    return;
  }
  delete g.waiting;
  if (!g.target) {
    const place = destination(s, p, stay, g, k, item, api);
    if (place) { g.target = {x: place.x, z: place.z}; g.facing = place.facing || null; g.site = place.site; }
    else { g.site = undefined; g.target = {x: g.x, z: g.z}; g.facing = null; }
    if (!place && item.kind === 'leave') { g.gone = true; return; }
    if (place?.pose) g.pose = place.pose; else delete g.pose;
  }
  if (g.begun === null) {
    const arrived = api.walk(g, g.target, dt);
    if (arrived === null || s.time > at + 3 * HOUR) {
      if (item.kind === 'leave') { g.gone = true; return; }
      // No way there any more: they do without.
      g.site = undefined;
      if (item.kind === 'settle') { if (stay.settled) skip(); else { problem(stay, 'lost'); turnAway(s, stay); } return; }
      finishItem(s, p, stay, g, item, api);
      skip();
    } else if (arrived) g.begun = s.time;
    return;
  }
  if (item.kind === 'leave') { g.gone = true; return; }
  if (s.time < (item.until ? friday + item.until * HOUR : g.begun + item.hours * HOUR)) return;
  finishItem(s, p, stay, g, item, api);
  skip();
}

// api: see guestApi() in simulation.js.
export function guestStep(s, dt, defs, api) {
  if (!s.lodging || s.stage !== 'playing') return;
  const {absoluteDay: today, hour} = clock(s.time), week = Math.floor(today / 7), weekday = today % 7;
  if (s.lodging.letters.length) s.lodging.letters = s.lodging.letters.filter(l => today - l.day < LETTER_DAYS);
  openPlaces(s, defs).forEach((p, place) => {
    const l = p.lodging;
    if (!l.stay && l.open && l.week !== week && weekday < ARRIVE.weekday) {
      // Enquiries come in one morning between Monday and Thursday.
      const asks = Math.floor(random(s.landSeed || 0, week * 977 + p.id, 0x8e5) * ARRIVE.weekday);
      if (weekday > asks || weekday === asks && hour >= 10) {
        l.week = week;
        if (random(s.landSeed || 0, week * 977 + p.id, 0x5a1d) < bookingOdds(s, place)) book(s, p, week, defs, api.say, api.label(p));
      }
    }
    const {stay} = l;
    if (!stay) return;
    const friday = weekStart(stay.week) + ARRIVE.weekday * DAY;
    if (stay.phase === 'booked') {
      if (s.time < friday + ARRIVE.hour * HOUR) return;
      const gate = api.exit();
      stay.phase = 'here';
      stay.guests.forEach((g, k) => Object.assign(g, {x: gate.x, z: gate.z, walk: [], next: 0, begun: null, target: null, facing: null, setOff: s.time + k * 3}));
      api.say(s, `${stay.guests.map(g => g.name).join(' and ')} ${stay.guests.length === 1 ? 'has' : 'have'} arrived to stay in ${api.label(p)}${l.ready ? '.' : ', but the bed is not made up yet.'}`);
    }
    stay.guests.forEach((g, k) => { if (!g.gone && s.time >= g.setOff) guestTurn(s, p, stay, g, k, dt, friday, api); });
    if (!stay.paid && stay.guests.every(g => g.next === LEAVING)) settleBill(s, p, defs, api);
    if (stay.guests.every(g => g.gone)) {
      l.stay = null;
      if (!l.open) delete p.lodging;
    }
  });
}

export function guestStatus(s, p) {
  const l = p.lodging;
  if (!l) return null;
  const {stay} = l, who = stay?.guests.map(g => g.name).join(' and ');
  if (stay?.phase === 'here') {
    const item = ITINERARY[stay.guests[0].next];
    return {state: 'Guests staying', reason: stay.paid ? `${who} ${stay.guests.length === 1 ? 'is' : 'are'} on the way home.`
      : `${who} until Sunday at ${LEAVE.hour}:00. ${stay.settled ? `${stay.guests[0].name}: ${(stay.guests[0].begun !== null ? DOING[item.kind] : 'Out and about').toLowerCase()}.` : 'Waiting for the bed to be made up.'}`};
  }
  const bed = l.ready ? 'The beds are made up.' : 'A resident still has to make up the beds.';
  if (stay) return {state: 'Booked by guests', reason: `${who} ${stay.guests.length === 1 ? 'arrives' : 'arrive'} on Friday at ${ARRIVE.hour}:00. ${bed}`};
  return {state: 'Open to guests', reason: `No booking for now. ${bed}`};
}
// Guests to draw, in the shape of communityVisitors().
export function stayingGuests(s) {
  if (!s.lodging) return [];
  const out = [];
  for (const p of openPlaces(s)) {
    const {stay} = p.lodging;
    if (stay?.phase !== 'here') continue;
    stay.guests.forEach((g, k) => {
      const item = ITINERARY[g.next], there = g.begun !== null;
      if (g.gone || s.time < g.setOff || there && HIDDEN.includes(item.kind)) return;
      const ahead = g.walk[0], company = stay.guests[k ? 0 : 1];
      out.push({key: `stay:${p.id}:${stay.week}:${k}`, look: g.look, ...(g.person && {person: g.person}), x: g.x, z: g.z,
        facing: ahead || there && g.facing || company || {x: p.x, z: p.z},
        pose: ahead ? 'walk' : !there ? 'look' : g.pose || (item.kind === 'meal' ? 'eat' : item.kind === 'outing' ? 'look' : 'chat')});
    });
  }
  return out;
}

export function validGuestStays(s, defs) {
  const f = s.lodging, places = s.projects.filter(p => p.lodging !== undefined);
  if (f === undefined) return !places.length;
  const spot = v => v && Number.isFinite(v.x) && Number.isFinite(v.z), count = v => Number.isInteger(v) && v >= 0;
  if (!f || f.version !== 1 || !Array.isArray(f.reviews) || f.reviews.length > REVIEWS_KEPT || !Array.isArray(f.letters) ||
    f.reviews.some(r => !r || !count(r.day) || !(r.stars >= 1 && r.stars <= 5) || ![r.by, r.place, r.text].every(t => typeof t === 'string')) ||
    f.letters.some(l => !l || !CAST.includes(l.id) || !count(l.day))) return false;
  return places.every(p => {
    const l = p.lodging, stay = l?.stay;
    if (!l || defs[p.key]?.kind !== 'home' && !isTent(p) || typeof l.open !== 'boolean' || typeof l.ready !== 'boolean' ||
      !Object.hasOwn(MEAL_PLANS, l.meals) || l.week !== null && !count(l.week)) return false;
    if (stay === null) return l.open;
    return !!stay && ['booked', 'here'].includes(stay.phase) && count(stay.week) && Object.hasOwn(MEAL_PLANS, stay.meals) &&
      typeof stay.settled === 'boolean' && typeof stay.paid === 'boolean' && count(stay.served) && count(stay.earned) &&
      !!stay.problems && Object.values(stay.problems).every(count) && Array.isArray(stay.seen) && stay.seen.every(Number.isInteger) &&
      Array.isArray(stay.guests) && stay.guests.length >= 1 && stay.guests.length <= guestBeds(p, defs) &&
      stay.guests.every(g => g && typeof g.name === 'string' && count(g.look) && g.look < 6 && (g.person === undefined || CAST.includes(g.person)) &&
        (stay.phase === 'booked' || spot(g) && Array.isArray(g.walk) && g.walk.every(spot) && count(g.next) && g.next < ITINERARY.length &&
          (stay.leaveAt === undefined || Number.isFinite(stay.leaveAt)) && (g.begun === null || Number.isFinite(g.begun)) && (g.target === null || spot(g.target)) && Number.isFinite(g.setOff)));
  });
}
