import {counted} from './amounts.js';
import {calendar, DAY} from './weather.js';
import {foodPortions, foodChange, eatMeal} from './food-storage.js';

// What the neighbours' opinion is worth away from events: prices, seed terms,
// letters from people who want to join, and the favours neighbours ask for.
// Tier 2 is ordinary acquaintance, where a new village starts, and changes nothing.
export const TIERS = [
  {from: 0, price: .9, letters: 1, seeds: 0},
  {from: 15, price: 1, letters: 2, seeds: 3},
  {from: 35, price: 1, letters: 3, seeds: 3},
  {from: 60, price: 1.05, letters: 4, seeds: 2},
  {from: 80, price: 1.1, letters: 5, seeds: 2},
];
export function goodwillTier(s) {
  const goodwill = s.community?.goodwill ?? 40;
  return TIERS.findLastIndex(t => goodwill >= t.from);
}
const terms = s => TIERS[goodwillTier(s)];
export const weeklyLetters = s => terms(s).letters;
// Only people who know the village pay more: the produce stall and the café.
export const priceFactor = s => terms(s).price;
// Packets to give back for two borrowed. Zero means nobody will lend.
export const seedReturn = s => terms(s).seeds;
export function goodwillPerks(s) {
  const t = terms(s), percent = Math.round((t.price - 1) * 100);
  return [
    percent ? `The town produce stall and café pay ${Math.abs(percent)}% ${percent > 0 ? 'more' : 'less'} for what you sell.` : 'The town produce stall and café pay their usual prices.',
    t.seeds ? `Borrow 2 seed packets and give back ${t.seeds}.` : 'Nobody will lend seeds until goodwill reaches 15.',
    `Up to ${t.letters} ${t.letters === 1 ? 'person writes' : 'people write'} each Monday asking to join.`,
  ];
}
export function nextTier(s) { return TIERS[goodwillTier(s) + 1]?.from; }

// A neighbour's request: something small the village can spare, for goodwill.
// Saying no or letting it lapse costs nothing.
export const REQUEST_DAYS = 4, REQUEST_EVERY = 9;
const REQUESTS = {
  meals: {goodwill: 5, amount: s => Math.max(4, s.people.length), text: n => `Our kitchen flooded. Could you spare ${n} portions of food?`, give: n => `Give ${n} portions`},
  timber: {goodwill: 4, amount: () => 4, text: n => `A fence came down and the cattle are out. Do you have ${n} pieces of timber?`, give: n => `Give ${n} pieces of timber`},
  hands: {goodwill: 4, amount: () => 1, text: () => 'We are short of hands for the harvest. Could someone come for a day?', give: () => 'Promise a day of work'},
};
const KINDS = Object.keys(REQUESTS);
const today = s => calendar(s.time).absoluteDay;
export function requestText(request) { return REQUESTS[request.kind].text(request.amount); }
export function requestAction(request) { return REQUESTS[request.kind].give(request.amount); }
export const requestReward = request => REQUESTS[request.kind].goodwill;
export function requestError(s) {
  const c = s.community, r = c?.request;
  if (!r) return 'Nobody is asking for anything now.';
  if (s.mode === 'sandbox') return '';
  if (r.kind === 'meals' && foodPortions(s) < r.amount) return `You have ${counted(foodPortions(s),'portion')} in stores.`;
  if (r.kind === 'timber' && (s.wood || 0) < r.amount) return `You have ${Math.floor(s.wood || 0)} pieces of timber.`;
  if (r.kind === 'hands' && c.owed >= 2) return 'You already owe the neighbours two days of work.';
  return '';
}
export function answerRequest(s) {
  const error = requestError(s);
  if (error) return error;
  const c = s.community, r = c.request;
  if (s.mode !== 'sandbox') {
    if (r.kind === 'meals') for (let i = 0; i < r.amount; i++) eatMeal(s,undefined,false,'donation');
    if (r.kind === 'timber') foodChange(s, 'wood', -r.amount, undefined, 'help for a neighbour');
  }
  if (r.kind === 'hands') c.owed++;
  c.goodwill = Math.min(100, c.goodwill + requestReward(r));
  delete c.request;
  return '';
}
export function declineRequest(s) { delete s.community?.request; }
export function requestStep(s, say) {
  const c = s.community, day = today(s);
  if (!c) return;
  c.askedDay ??= day;
  if (c.request && day > c.request.until) {
    delete c.request;
    say(s, 'The neighbours found help elsewhere.');
  }
  // People who keep their distance do not ask.
  if (c.request || day - c.askedDay < REQUEST_EVERY || goodwillTier(s) === 0) return;
  c.askedDay = day;
  const kind = KINDS[Math.floor(day / REQUEST_EVERY) % KINDS.length];
  c.request = {kind, amount: REQUESTS[kind].amount(s), until: day + REQUEST_DAYS};
  say(s, `A neighbour asks: “${requestText(c.request)}” Answer in Neighbours.`);
}
export function validRequest(s) {
  const c = s.community, r = c?.request;
  if (c?.askedDay !== undefined && (!Number.isInteger(c.askedDay) || c.askedDay < 0 || c.askedDay > today(s))) return false;
  return r === undefined || !!r && Object.hasOwn(REQUESTS, r.kind) && Number.isInteger(r.amount) && r.amount > 0 && r.amount <= 30 &&
    Number.isInteger(r.until) && r.until >= 0 && r.until <= today(s) + REQUEST_DAYS;
}
