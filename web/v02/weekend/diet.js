// What each resident has been eating. A day counts for a food group when they had a helping of it,
// and the days of the last week add up to a score in the way the World Food Programme counts its
// Food Consumption Score. A narrow diet wears on people within days and makes them ill after about
// two months. Sources and simplifications: docs/diet.md.
//
// r.diet = {today: {day, groups}, week: [groups of the last seven finished days], lack: days}.
// `lack` counts days lived on a poor diet; a good day takes several off. Nothing applies in Sandbox.
// This module sits below food-storage.js and meal-evidence.js and must not import either.
import {CROPS} from './crops.js';
import {calendar, HOUR} from './weather.js';

// Weight: how much a day with that group adds to the score. Meat, fish and eggs share one place.
export const DIET = {
  staples: {name: 'Staples', weight: 2, from: 'corn, cassava or sweet potato'},
  pulses: {name: 'Beans', weight: 3, from: 'beans or cowpeas'},
  vegetables: {name: 'Vegetables', weight: 1, from: 'greens, radishes or pumpkin'},
  fruit: {name: 'Fruit', weight: 1, from: 'an orchard, bananas, a quintal or wild fruit'},
  protein: {name: 'Eggs, fish and meat', short: 'eggs or fish', weight: 4, from: 'hens or fishing'},
  dairy: {name: 'Milk', weight: 4, from: 'goats'},
};
export const DIET_GROUPS = Object.keys(DIET);
const PLACE = {eggs: 'protein', seafood: 'protein', meat: 'protein'};
export const dietGroup = group => PLACE[group] || group;
export const BEST_SCORE = Object.values(DIET).reduce((n, g) => n + g.weight * 7, 0);

// Shares by weight of what groceries hold: the basic basket that sets their price (docs/economy-food.md).
export const BASKET = {staples: .32, pulses: .09, vegetables: .18, fruit: .15, meat: .12, dairy: .14};
// A cooked plate from town, as in a prato feito, and the dry food friends pack for the road.
export const TOWN_PLATE = {staples: .5, pulses: .2, vegetables: .12, meat: .18};
export const ROAD_FOOD = {staples: .55, pulses: .25, fruit: .1, meat: .1};
const PLAIN = {eggs: {eggs: 1}, milk: {dairy: 1}, food: BASKET, meals: TOWN_PLATE,
  ...Object.fromEntries(Object.entries(CROPS).map(([id, c]) => [id, {[c.group]: 1}]))};
/** Food groups in one lot, as shares adding to 1. */
export const lotGroups = (id, lot) => lot?.groups || PLAIN[id] || {unspecified: 1};

// Three portions a day weigh about a kilogram each as bought, so this is a helping of 80 g.
export const HELPING = .08;
export const POOR = 21, NARROW = 35;       // score at or below
export const FEW_FRESH = 2;                // days a week with fruit or vegetables
export const JUDGE_AFTER = 3;              // days with meals before anything is said about them; hunger is another matter
export const TIRED_AFTER = 30, ILL_AFTER_LACK = 60, REBUILD = 4;
export const DIET_PACE = .95;
// Fullness after a meal. Up to half a plate of vegetables and fruit is a
// proper meal. More than that fills a stomach but holds little energy, and hunger is back sooner.
const FULL = 90, FILLS = {vegetables: 72, fruit: 80};
export function fullnessOf(plate) {
  if (!plate || plate === true) return FULL;
  const light = Object.keys(FILLS).reduce((n, group) => n + (plate[group] || 0), 0);
  if (light <= .5) return FULL;
  const fills = Object.keys(FILLS).reduce((n, group) => n + (plate[group] || 0) * FILLS[group], 0) / light;
  return FULL - (FULL - fills) * (light - .5) * 2;
}
/** Put lots of one food together as a plate: shares by group. */
export function plateOf(id, lots) {
  const plate = {};
  let total = 0;
  for (const lot of lots) {
    total += lot.n;
    for (const [group, share] of Object.entries(lotGroups(id, lot))) plate[group] = (plate[group] || 0) + share * lot.n;
  }
  for (const group of Object.keys(plate)) plate[group] /= total;
  return plate;
}

const dayOf = s => calendar(s.time).absoluteDay;
const round = n => Math.round(n * 1000) / 1000;
/** Someone ate a portion made of these groups. */
export function noteMeal(s, r, plate) {
  if (s.mode === 'sandbox' || !r || typeof r !== 'object') return;
  closeDay(s, r);
  const {groups} = r.diet.today;
  for (const [name, share] of Object.entries(plate)) {
    const group = dietGroup(name);
    if (DIET[group]) groups[group] = round((groups[group] || 0) + share);
  }
}
const had = (groups, group) => (groups[group] || 0) >= HELPING;
const freshDay = groups => had(groups, 'vegetables') || had(groups, 'fruit');
function closeDay(s, r) {
  const day = dayOf(s), d = r.diet ??= {today: {day, groups: {}}, week: [], lack: 0};
  while (d.today.day < day) {
    d.week.push(d.today.groups);
    if (d.week.length > 7) d.week.shift();
    d.today = {day: d.today.day + 1, groups: {}};
    const week = dietOf(r);
    if (week.known) d.lack = week.poor || !week.fresh ? d.lack + 1 : Math.max(0, d.lack - REBUILD);
  }
}
/** Close finished days. Called once a game hour from wellbeing.js. */
export function dietStep(s) {
  for (const r of s.people) closeDay(s, r);
}

/** Someone's last seven finished days. Fewer days are scaled up to a week. */
export function dietOf(r) {
  const week = r.diet?.week || [], days = {}, scale = week.length ? 7 / week.length : 0;
  let score = 0;
  for (const group of DIET_GROUPS) {
    days[group] = week.filter(g => had(g, group)).length * scale;
    score += days[group] * DIET[group].weight;
  }
  const fresh = week.filter(freshDay).length * scale, known = week.filter(g => Object.keys(g).length).length >= JUDGE_AFTER;
  const poor = known && score <= POOR + 1e-6, narrow = known && score <= NARROW + 1e-6, noFresh = known && fresh <= FEW_FRESH + 1e-6;
  // Missing: eaten on two days a week or fewer.
  return {known, score, days, fresh: !noFresh, poor, narrow, wrong: narrow || noFresh,
    missing: known ? DIET_GROUPS.filter(group => days[group] <= 2 + 1e-6) : []};
}
export const dietTired = r => (r.diet?.lack || 0) >= TIRED_AFTER;
export const dietIll = r => (r.diet?.lack || 0) >= ILL_AFTER_LACK;
/** Yesterday or today brought fruit or vegetables and something with them. */
export const eatingBetter = r => [r.diet?.today.groups, r.diet?.week.at(-1)].some(g => g && freshDay(g) &&
  DIET_GROUPS.filter(group => had(g, group)).length >= 3);

/** The village as a whole: average days a week for each group, and what is short. */
export function villageDiet(s) {
  const all = s.people.map(dietOf).filter(d => d.known), days = {}, n = all.length;
  for (const group of DIET_GROUPS) days[group] = n ? all.reduce((sum, d) => sum + d.days[group], 0) / n : 0;
  // Short for the village: what at least half of the residents miss.
  return {known: n > 0, days, wrong: all.filter(d => d.wrong).length, people: n,
    score: n ? all.reduce((sum, d) => sum + d.score, 0) / n : 0,
    missing: n ? DIET_GROUPS.filter(group => all.filter(d => d.missing.includes(group)).length * 2 >= n) : []};
}
export const dietWord = (score, fresh = true) => score <= POOR ? 'Poor' : score <= NARROW || !fresh ? 'Narrow' : score < 63 ? 'Enough' : 'Varied';

/** How much someone would like this plate today, 0 to about 1: what they have not had yet, and
 *  what the last days lacked, comes first. */
export function appetite(r, plate) {
  const week = r.diet?.week || [], today = r.diet?.today.groups || {};
  let wish = 0;
  for (const [name, share] of Object.entries(plate)) {
    const group = dietGroup(name);
    if (!DIET[group]) continue;
    const recent = week.slice(-3).filter(g => had(g, group)).length / 3;
    wish += Math.min(share, .5) * 2 * (had(today, group) ? 0 : 1 - .5 * recent);
  }
  return Math.min(1, wish);
}

const list = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
export const groupList = groups => list(groups.map(g => DIET[g].short || DIET[g].name.toLowerCase()));
/** One line for a resident's page. */
export function dietLine(r) {
  const d = dietOf(r);
  if (!d.known) return '';
  const lack = r.diet.lack, word = dietWord(d.score, d.fresh);
  return `Diet: ${word.toLowerCase()}${d.missing.length ? `, little or no ${groupList(d.missing)} this week` : ', a bit of everything this week'}.` +
    (dietIll(r) ? ' Two months of this has worn them down.' : dietTired(r) ? ' Weeks of this have left them tired.' : lack >= 7 && d.wrong ? ` ${lack} days short of what a body needs.` : '');
}

const amount = n => Number.isFinite(n) && n >= 0;
const validDay = g => !!g && typeof g === 'object' && Object.entries(g).every(([k, n]) => Object.hasOwn(DIET, k) && amount(n));
export const validDiet = s => s.people.every(({diet: d}) => d === undefined || !!d && Number.isInteger(d.lack) && d.lack >= 0 &&
  Array.isArray(d.week) && d.week.length <= 7 && d.week.every(validDay) &&
  Number.isInteger(d.today?.day) && d.today.day >= 0 && d.today.day <= Math.floor((s.time + 9 * HOUR) / (24 * HOUR) + 1e-7) && validDay(d.today.groups));
