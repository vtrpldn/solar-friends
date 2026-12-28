// Guests who stay the night: opening a home, a whole paid weekend, and what goes wrong.
import assert from 'node:assert/strict';
import {village, advanceUntil, advance, DAY, HOUR} from './fixtures.mjs';
import {applicants, assignHome, availableHomes, enableFastNavigation, moveProject, save, restoreWithReason, setGuestPlace, welcomeHomes, buildingOperatingStatus} from '../web/v02/weekend/simulation.js';
import {clock, ensureCommunity} from '../web/v02/weekend/village-life.js';
import {foodChange} from '../web/v02/weekend/food-storage.js';
import {skipDays} from '../web/v02/weekend/time-skip.js';
import {housingCoverage} from '../web/v02/weekend/housing-coverage.js';
import {bookingOdds, guestLetters, stayingGuests, toPrepare, weekendPrice, ITINERARY, MEAL_PRICE, NIGHTLY, NIGHTS, LAST_CHECK_IN} from '../web/v02/weekend/guest-stays.js';

const reload = s => { const r = restoreWithReason(save(s)); assert(r.state, `save reloads: ${r.reason}`); enableFastNavigation(r.state); return r.state; };
const hosting = (options = {}) => {
  const built = village({buildings: ['home-lane'], money: 10000, food: {meals: 400}, ...options});
  // Plenty of water, so that a check about meals is not decided by thirst.
  const node = built.s.infrastructure.nodes[built.sites[0].id];
  node.water[0] = node.capacity[0];
  return {...built, house: built.sites[0]};
};
const booked = (house, week, guests, more = {}) => ({phase: 'booked', week, meals: 'all', guests: guests.map((name, look) => ({name, look})), settled: false, paid: false, served: 0, earned: 0, problems: {}, seen: [], ...more});
const friday17 = (4 * 24 + 17 - 9) * HOUR;

// One part at a time: node scripts/verify-v02-guest-stays.mjs weekend
const only = process.argv[2];
const part = async (name, run) => { if (!only || only === name) await run(); };

// Only an empty finished home can be opened, and then it is no resident's to sleep in.
await part('opening', async () => {
  const {s, house} = hosting(), [first, second] = s.people;
  assert.equal(assignHome(s, first.id, house.id), '');
  assert.match(setGuestPlace(s, house.id, 'all'), /lives here/);
  assignHome(s, first.id, null);
  const before = housingCoverage(s).homes;
  assert.equal(setGuestPlace(s, house.id, 'all'), '');
  assert.equal(toPrepare(s).length, 1);
  assert.match(assignHome(s, second.id, house.id), /completed home/);
  assert(!availableHomes(s).includes(house) && !welcomeHomes(s, 'joana').some(h => h.home === house));
  assert(housingCoverage(s).homes < before, 'its beds no longer count for residents');
  assert.match(moveProject(s, house.id, house.x + 1, house.z), /taking guests/);
  advanceUntil(s, () => house.lodging.ready, {seconds: 2 * DAY, message: 'a resident makes the beds'});
  assert(!s.people.some(r => r.restSite === house.id));
  assert.match(buildingOperatingStatus(s, house).state, /Open to guests|Booked/);
  if (!house.lodging.stay) { assert.equal(setGuestPlace(s, house.id, null), ''); assert.equal(house.lodging, undefined); assert(availableHomes(s).includes(house)); }
  reload(s);
});

// A whole weekend. Money is exactly nights plus the meals that left the stores.
await part('weekend', async () => {
  const {s, house} = hosting({time: friday17 - 9 * HOUR});
  assert.equal(setGuestPlace(s, house.id, 'all'), '');
  house.lodging.ready = true; house.lodging.week = 0;
  const stay = house.lodging.stay = booked(house, 0, ['Lívia', 'Otávio']);
  reload(s);
  advanceUntil(s, () => stay.phase === 'here', {seconds: DAY, message: 'guests arrive'});
  assert(clock(s.time).hour >= 17 && clock(s.time).absoluteDay === 4);
  const start = {x: stay.guests[0].x, z: stay.guests[0].z};
  advance(s, {seconds: 20});
  assert(stayingGuests(s).some(g => g.pose === 'walk') && Math.hypot(stay.guests[0].x - start.x, stay.guests[0].z - start.z) > 3, 'they walk in from the road');
  advanceUntil(s, () => stay.settled, {seconds: 4 * HOUR, message: 'they settle in'});
  assert.equal(house.lodging.ready, false, 'the beds need making again afterwards');
  const waste = Object.values(s.infrastructure.nodes).reduce((n, v) => n + v.water[3], 0);
  advanceUntil(s, () => clock(s.time).hour > 23.5, {seconds: DAY, message: 'night'});
  assert.equal(stayingGuests(s).length, 0, 'asleep indoors');
  let state = reload(s);
  const again = state.projects.find(p => p.id === house.id).lodging.stay;
  assert.equal(again.guests[0].next, stay.guests[0].next, 'a night here survives reloading');
  let meals = s.dining?.guests || 0;
  advanceUntil(s, () => stay.paid, {seconds: 3 * DAY, message: 'they pay and leave'});
  assert.equal(clock(s.time).absoluteDay, 6);
  assert(clock(s.time).hour >= 14 && clock(s.time).hour < 14.6, `leaving at ${clock(s.time).hour}`);
  assert.equal(stay.served, 12, 'two guests, six meals each');
  assert.equal(s.finances.categories.guests, 2 * NIGHTS * NIGHTLY.home + stay.earned);
  assert.equal(s.finances.categories.guests, weekendPrice(house, 2, 'all'));
  assert.equal(stay.earned, 2 * (2 * MEAL_PRICE.breakfast + 2 * MEAL_PRICE.lunch + 2 * MEAL_PRICE.supper));
  assert(s.dining.guests > meals, 'the meals came out of the stores');
  console.log('weekend', JSON.stringify(stay.problems), stay.seen, s.lodging.reviews[0].stars, s.lodging.reviews[0].text, waste);
  assert.equal(s.lodging.reviews.length, 1);
  advanceUntil(s, () => !house.lodging.stay, {seconds: 4 * HOUR, message: 'they walk out'});
  advanceUntil(s, () => house.lodging.ready, {seconds: 2 * DAY, message: 'the beds are made again'});
  reload(s);
});

// Residents eat first, and a promised meal that never comes is not paid for.
await part('hungry', async () => {
  const {s, house} = hosting({time: friday17 - HOUR, food: {}});
  setGuestPlace(s, house.id, 'all'); house.lodging.ready = true; house.lodging.week = 0;
  s.emergencyFood = false; s.money = 0;
  for (const id of ['meals', 'food', 'eggs', 'milk']) foodChange(s, id, -(s.materials[id] || 0));
  const stay = house.lodging.stay = booked(house, 0, ['Marta']);
  advanceUntil(s, () => stay.guests[0].next > 2, {seconds: 6 * HOUR, message: 'supper time passes'});
  assert.equal(stay.served, 0); assert.equal(stay.problems.meal, 1); assert.equal(stay.earned, 0);
});

// No bed by late Friday evening: they go home, pay nothing and say so.
await part('no-bed', async () => {
  const {s, house} = hosting({time: friday17 - HOUR});
  setGuestPlace(s, house.id, 'none'); house.lodging.week = 0;
  const stay = house.lodging.stay = booked(house, 0, ['Renato'], {meals: 'none'});
  s.infrastructure.nodes[house.id].enabled = false; // nobody can work in a building that is switched off
  const odds = bookingOdds(s);
  advanceUntil(s, () => stay.paid, {seconds: 6 * HOUR, message: 'they give up'});
  assert(clock(s.time).hour >= LAST_CHECK_IN);
  assert.equal(s.finances.categories.guests, undefined);
  assert.equal(s.lodging.reviews[0].stars, 1);
  assert(bookingOdds(s) < odds, 'a bad review costs bookings');
  advanceUntil(s, () => !house.lodging.stay, {seconds: 3 * HOUR, message: 'they walk home'});
  reload(s);
});

// Closing with a booking keeps the promise, then gives the home back.
await part('closing', async () => {
  const {s, house} = hosting({time: friday17 - HOUR});
  setGuestPlace(s, house.id, 'none'); house.lodging.ready = true; house.lodging.week = 0;
  house.lodging.stay = booked(house, 0, ['Paula'], {meals: 'none'});
  assert.equal(setGuestPlace(s, house.id, null), '');
  assert(house.lodging && !availableHomes(s).includes(house));
  await skipDays(s, 3, {fast: true, yieldControl: () => {}});
  assert.equal(house.lodging, undefined);
  assert(availableHomes(s).includes(house));
  assert.equal(s.finances.categories.guests, NIGHTS * NIGHTLY.home, 'the same bill under Advance days');
});

// A guest from the wider cast who liked it writes, and the letter waits four weeks.
await part('letters', async () => {
  const {s} = hosting();
  s.lodging = {version: 1, reviews: [], letters: [{id: 'yara', day: clock(s.time).absoluteDay}]};
  assert.deepEqual(guestLetters(s), ['yara']);
  assert(applicants(s).includes('yara'));
  assert.equal(new Set(applicants(s)).size, applicants(s).length);
  s.time += 28 * DAY;
  assert.deepEqual(guestLetters(s), []);
});
// Each further place is booked less often, and the list of a stay is in order.
await part('odds', async () => {
  const {s} = hosting();
  assert(bookingOdds(s, 1) < bookingOdds(s, 0) && bookingOdds(s, 0) < .5);
  ensureCommunity(s).goodwill = 100;
  s.lodging = {version: 1, letters: [], reviews: Array.from({length: 10}, () => ({day: 1, stars: 5, by: '', place: '', text: ''}))};
  assert(bookingOdds(s) > .6 && bookingOdds(s) <= .8);
  for (let i = 1; i < ITINERARY.length; i++) assert(ITINERARY[i].at >= ITINERARY[i - 1].at);
});
// Weeks of ordinary bookings in a tent, saved and reloaded on the way.
await part('weeks', async () => {
  const {s, sites: [tent]} = village({buildings: ['canvas-tent-teal'], money: 10000, food: {meals: 20}});
  assert.equal(setGuestPlace(s, tent.id, 'breakfast'), '');
  let state = s;
  for (let week = 0; week < 5; week++) { await skipDays(state, 7, {fast: true, yieldControl: () => {}}); state = reload(state); }
  assert(state.lodging.reviews.length >= 1, 'someone came within five weeks');
  console.log('tent', state.lodging.reviews.map(r => `${r.stars} ${r.text}`), state.finances.categories.guests);
});
console.log('guest stays: opening, a paid weekend, missed meals, no bed, closing, letters and weeks of bookings');
