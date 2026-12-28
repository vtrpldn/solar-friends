import {counted} from './amounts.js';
import {calendar, DAY, HOUR} from './weather.js';
import {stormOn} from './storms.js';

// The three farms along the road. They are households with their own land and
// their own year, not a score: what the village has with each of them is a
// count of days of work lent and returned, and a short memory of what happened.
// People, crops and the months of their heavy work are authored for a smallholding
// district of south-east Brazil; see docs/village-life.md.
//   hands      adults who can give a day of work
//   household  everyone who would come to a festa
//   walk       minutes on foot to their gate, one way
//   busy       [month, first day, last day, what they are doing]: nobody can be
//              spared for a mutirão then, and they ask for hands themselves
//   looks      who is drawn (visitors.js)
export const FARMS = {
  'boa-vista': {name: 'Sítio Boa Vista', people: 'Dona Zefa, Seu Raimundo and their two sons', keeps: 'Dairy cows and a field of corn',
    hands: 4, household: 6, walk: 25, looks: [0, 3, 1, 4, 2, 5],
    busy: [[1, 5, 18, 'cutting corn for silage'], [8, 8, 17, 'planting corn']], fences: true},
  acude: {name: 'Sítio do Açude', people: 'Dona Lourdes and her daughter Cida', keeps: 'Beans, cowpeas and the district’s seed bank',
    hands: 2, household: 3, walk: 15, looks: [2, 5, 1], seeds: true,
    busy: [[0, 10, 21, 'pulling and threshing beans'], [4, 6, 17, 'bringing in the dry-season beans']]},
  'beija-flor': {name: 'Chácara Beija-Flor', people: 'Tião, Marta and Marta’s brother Nando', keeps: 'Cassava, pumpkins and a flour house',
    hands: 3, household: 4, walk: 35, looks: [4, 1, 3, 0],
    busy: [[3, 9, 18, 'bringing in the pumpkins'], [6, 4, 17, 'making farinha']]},
};
export const FARM_IDS = Object.keys(FARMS);
// What each farm has over, in kilograms or litres a week (village material ids), for the
// swap corner. A crop is plentiful for SPARE_WEEKS weeks from the end of its harvest.
const SPARE = {'boa-vista': {milk: 6, corn: 4}, acude: {beans: 4, cowpea: 3}, 'beija-flor': {cassava: 6, pumpkin: 5}};
const HARVESTS = {'boa-vista': {corn: 0}, acude: {beans: 0, cowpea: 1}, 'beija-flor': {pumpkin: 0, cassava: 1}};
export const SPARE_WEEKS = 8;
// A storm this strong brings down fence on open pasture (storms.js calls it "A storm").
export const FENCE_STORM = .55, FENCE_DAYS = 4;
const LOG = 4;
const today = s => calendar(s.time).absoluteDay;
const dayAt = day => calendar((day * 24 - 9 + 12) * HOUR);

// The village's dealings with everyone outside it; village-life.js adds its events to this.
export function ensureCommunity(s) {
  const c = s.community ??= {version: 2, roda: true, nextId: 1, events: [], history: []};
  ensureFarms(c);
  return c;
}
function ensureFarms(c) {
  c.farms ??= Object.fromEntries(FARM_IDS.map(id => [id, {owed: 0, log: []}]));
  c.visits ??= [];
  return c.farms;
}
export const farmOf = (s, id) => ensureCommunity(s).farms[id];
function remember(s, id, text) {
  const f = farmOf(s, id);
  f.log.unshift({day: today(s), text});
  if (f.log.length > LOG) f.log.length = LOG;
}

// What a farm is busy with on a day, from its own calendar.
export function busyWith(id, day) {
  const {month, day: date} = dayAt(day);
  const now = FARMS[id].busy.find(([m, from, to]) => m === month && date + 1 >= from && date + 1 <= to);
  return now ? {what: now[3], until: day + now[2] - (date + 1)} : null;
}
// Who could come by on a day and what they could bring: {id, name, look, busy, spare}.
// The same all day. A farm in its heavy weeks stays home; a crop just brought in is doubled.
export function farmsOn(day) {
  return FARM_IDS.map(id => {
    const spare = {};
    for (const [item, n] of Object.entries(SPARE[id])) {
      const harvest = HARVESTS[id][item], fresh = harvest !== undefined &&
        Array.from({length: SPARE_WEEKS * 7}, (_, i) => day - 1 - i).some(d => busyWith(id, d)?.what === FARMS[id].busy[harvest][3] && !busyWith(id, d + 1));
      spare[item] = fresh ? n * 2 : n;
    }
    return {id, name: FARMS[id].name, look: FARMS[id].looks[0], busy: !!busyWith(id, day), spare};
  });
}
// A swap is even, so nothing is owed for it; the farm only remembers that it happened.
export function swapped(s, id, given, got) {
  if (FARMS[id]) remember(s, id, `Swapped ${got} for ${given} at your swap corner.`);
}
// Days of work the village owes all the farms together, and the days owed to it.
export const daysOwed = s => FARM_IDS.reduce((n, id) => n + Math.max(0, s.community?.farms?.[id]?.owed || 0), 0);
export const daysOwedToVillage = s => FARM_IDS.reduce((n, id) => n + Math.max(0, -(s.community?.farms?.[id]?.owed || 0)), 0);

// A farm lends each of its hands once to people it hardly knows. Once a day has
// been returned, or the family has eaten at the village's table, it lends twice over.
export const lendLimit = (s, id) => FARMS[id].hands * (farmOf(s, id).known ? 2 : 1);
// How many of a farm's people would come to a mutirão on a day, and if none, why.
export function handsFor(s, id, day, booked = 0) {
  const farm = FARMS[id], f = farmOf(s, id), busy = busyWith(id, day);
  if (busy) return {hands: 0, why: `They are ${busy.what} until Day ${busy.until + 1}.`};
  if (f.letDown) return {hands: 0, why: `They asked for the ${counted(f.owed, 'day')} you owe them and nobody came. Return them first.`};
  const room = lendLimit(s, id) - f.owed - booked;
  if (room <= 0) return {hands: 0, why: `You owe them ${counted(f.owed + booked, 'day')} of work${booked ? ', counting help already asked for' : ''}. Return some first.`};
  return {hands: Math.min(farm.hands, room), why: ''};
}
// Who would come if these farms were asked, or the first `guests` people that can be found.
export function helpers(s, day, {farms, guests} = {}, planned = []) {
  const out = {};
  let left = farms ? Infinity : guests || 0;
  const order = farms ? FARM_IDS.filter(id => farms.includes(id)) : [...FARM_IDS].sort((a, b) => farmOf(s, a).owed - farmOf(s, b).owed);
  for (const id of order) {
    const booked = planned.reduce((n, e) => n + (e.farms?.[id] || 0), 0);
    const n = Math.min(left, handsFor(s, id, day, booked).hands);
    if (n > 0) { out[id] = n; left -= n; }
  }
  return out;
}
export const headcount = farms => Object.values(farms || {}).reduce((n, v) => n + v, 0);
export const mostHelpers = (s, day, planned = []) => headcount(helpers(s, day, {farms: FARM_IDS}, planned));
// Households that would come to a festa: everyone invited, unless their own work keeps them home.
export function guestsFrom(s, day, farms = []) {
  return Object.fromEntries(FARM_IDS.filter(id => farms.includes(id) && !busyWith(id, day)).map(id => [id, FARMS[id].household]));
}
export const farmNames = farms => {
  const names = Object.keys(farms || {}).map(id => FARMS[id]?.name).filter(Boolean);
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0] || '';
};

// Each person who came gave a day, whether or not the village made use of it.
export function lendDays(s, farms, text) {
  for (const [id, n] of Object.entries(farms || {})) {
    farmOf(s, id).owed += n;
    remember(s, id, text(n));
  }
}
export function ateTogether(s, farms, fed) {
  for (const id of Object.keys(farms || {})) {
    if (fed) farmOf(s, id).known = true;
    remember(s, id, fed ? 'Came to your festa and ate at your table.' : 'Came to your festa and went home hungry.');
  }
}

// Returning a day, or giving one ahead. A farm takes help it will be able to repay.
export function dayError(s, id) {
  const farm = FARMS[id], f = farm && farmOf(s, id);
  if (!farm) return 'Choose a farm.';
  const going = s.people.filter(r => r.favourBooked === id || r.outsideWork?.farm === id).length;
  if (f.owed - going <= -farm.hands) return `${farm.name} already owes you ${counted(-f.owed + going, 'day')}, counting people on their way. They will not take more than they can return.`;
  return '';
}
export function dayReturned(s, id, r) {
  const farm = FARMS[id], f = farmOf(s, id);
  f.owed -= 1;
  f.known = true;
  if (f.ask) { f.ask.days -= 1; if (f.ask.days <= 0) delete f.ask; }
  if (f.owed <= 0) delete f.letDown;
  remember(s, id, `${r.name} gave them a day of work.`);
  return f.owed > 0 ? `The village still owes ${farm.name} ${counted(f.owed, 'day')}.` : f.owed < 0 ? `${farm.name} now owes the village ${counted(-f.owed, 'day')}.` : `The village and ${farm.name} are even.`;
}

// Seeds come from the seed bank at Açude. Cida walks them over the next morning,
// and collects what is given back the same way.
export const SEED_FARM = 'acude', VISIT_HOUR = 7.5, VISIT_STAY = HOUR / 3;
// Packets to give back for two borrowed: the seed bank asks strangers for one more.
export const seedReturn = s => farmOf(s, SEED_FARM).seedsBack ? 2 : 3;
export function seedsReturned(s, crop) {
  farmOf(s, SEED_FARM).seedsBack = true;
  remember(s, SEED_FARM, `You gave back the ${crop} seeds you borrowed.`);
}
export function nextVisit(s) {
  const {absoluteDay, hour} = calendar(s.time);
  return ((absoluteDay + (hour < VISIT_HOUR - .5 ? 0 : 1)) * 24 - 9 + VISIT_HOUR) * HOUR;
}
export function bookVisit(s, visit) {
  const at = nextVisit(s);
  ensureCommunity(s).visits.push({farm: SEED_FARM, at, ...visit});
  return at;
}

// Once a day: a farm in its heavy weeks, or with fence down after a storm, asks for hands.
// What it asks is the days it is owed, or one day as a favour it will return.
function ask(s, id, until, why, say) {
  const farm = FARMS[id], f = farmOf(s, id);
  if (f.ask) return;
  const days = f.owed > 0 ? Math.min(f.owed, 2) : 1;
  f.ask = {until, days, why, owed: f.owed > 0};
  say(s, f.owed > 0
    ? `${farm.name} is ${why} and asks for ${counted(days, 'day')} of the work you owe them. Send someone from Neighbours.`
    : `${farm.name} is ${why} and could use a day of help. They would owe you one.`);
}
export function farmsStep(s, say) {
  const c = ensureCommunity(s), day = today(s);
  if (c.farmDay === day) return;
  c.farmDay = day;
  for (const id of FARM_IDS) {
    const farm = FARMS[id], f = c.farms[id];
    if (f.ask && day > f.ask.until) {
      // Only a debt left unpaid when it was called in is held against the village.
      if (f.ask.owed && f.owed > 0) {
        f.letDown = true;
        remember(s, id, `Asked for the days you owe while ${f.ask.why}. Nobody came.`);
        say(s, `${farm.name} finished ${f.ask.why} without the days you owe them. They will not lend hands again until those are returned.`);
      }
      delete f.ask;
    }
    const busy = busyWith(id, day);
    if (busy && !busyWith(id, day - 1)) ask(s, id, busy.until, busy.what, say);
    if (farm.fences && !busy) {
      const storm = stormOn(s, day - 1);
      if (storm && storm.severity >= FENCE_STORM) ask(s, id, day + FENCE_DAYS - 1, 'mending fence the storm brought down', say);
    }
  }
}

export function validFarms(s) {
  const c = s.community, farms = c?.farms;
  if (farms === undefined) return c?.visits === undefined;
  const now = today(s);
  if (!farms || typeof farms !== 'object' || Object.keys(farms).length !== FARM_IDS.length || !Array.isArray(c.visits) || c.visits.length > 12) return false;
  if (c.farmDay !== undefined && (!Number.isInteger(c.farmDay) || c.farmDay > now)) return false;
  if (!c.visits.every(v => v && v.farm === SEED_FARM && Number.isFinite(v.at) && v.at <= s.time + 2 * DAY && ['lend', 'collect'].includes(v.kind) &&
      typeof v.crop === 'string' && Number.isInteger(v.packets) && v.packets > 0 && v.packets <= 3 && s.projects.some(p => p.id === v.site) &&
      (v.done === undefined || v.done === true))) return false;
  return FARM_IDS.every(id => {
    const f = farms[id];
    return f && Number.isInteger(f.owed) && Math.abs(f.owed) <= 60 && Array.isArray(f.log) && f.log.length <= LOG &&
      f.log.every(l => l && Number.isInteger(l.day) && l.day <= now && typeof l.text === 'string' && l.text.length <= 200) &&
      ['known', 'letDown', 'seedsBack'].every(k => f[k] === undefined || f[k] === true) &&
      (f.ask === undefined || (f.ask && Number.isInteger(f.ask.until) && Number.isInteger(f.ask.days) && f.ask.days > 0 && f.ask.days <= 2 &&
        typeof f.ask.why === 'string' && f.ask.why.length <= 80 && typeof f.ask.owed === 'boolean'));
  });
}
