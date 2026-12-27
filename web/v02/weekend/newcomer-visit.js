// An applicant looks around before accepting a bed. The essentials decide
// whether they come. One thing close to their heart decides how they arrive.
import {foodReserve} from './food-storage.js';
import {basicNeeds, drinkingLitres} from './basic-needs.js';
import {profileFor} from './resident-personality.js';
import {villageMood, wellbeing, strainOf, SPEAK_UP} from './wellbeing.js';
import {tendedProjects} from './wild-land.js';
import {eventSites} from './village-life.js';
import {leftBefore} from './departures.js';
import {amount} from './amounts.js';
import {DAY} from './weather.js';

const GROWING = ['garden', 'orchard', 'quintal', 'grove', 'coffee', 'greenhouse', 'seed-house'];
const HOPES = {
  growing: ['something growing', (s, defs, built) => built.some(p => p.cultivation || GROWING.includes(p.key))],
  food: ['a kitchen in use', (s, defs, built) => built.some(p => ['kitchen', 'camp-kitchen'].includes(p.key))],
  nature: ['woods left standing', s => s.projects.filter(p => p.natural || p.key === 'wild-tree').length >= 40],
  making: ['a workshop to share', (s, defs, built) => built.some(p => ['workshop', 'shed'].includes(p.key))],
  home: ['proper homes, not only tents', (s, defs, built) => built.filter(p => defs[p.key].kind === 'home').length >= 2],
  community: ['a place to gather', (s, defs) => eventSites(s, 'roda', defs).length > 0],
  stories: ['a place to gather', (s, defs) => eventSites(s, 'roda', defs).length > 0],
  learning: ['somewhere to teach', (s, defs, built) => built.some(p => ['outdoor-classroom', 'community-hall', 'reading-room'].includes(p.key))],
  books: ['somewhere to read', (s, defs, built) => built.some(p => ['reading-room', 'garden-bench', 'community-hall'].includes(p.key))],
};

// [{id, ok, text}] for the things every applicant checks, then `hope`.
export function lookAround(s, id, defs) {
  if (s.mode === 'sandbox') return {checks: [], blockers: [], hope: null};
  const next = s.people.length + 1, food = foodReserve(s), water = drinkingLitres(s);
  const sanitation = basicNeeds(s).find(item => item.id === 'sanitation');
  const feeling = villageMood(s), going = s.people.find(r => r.wellbeing?.leaving || r.farewell);
  const checks = [
    {id: 'food', ok: food >= next * 3, text: `A day of food for ${next}: needs ${next * 3} portions, you have ${food}`},
    {id: 'water', ok: water >= next * 3, text: `Drinking water for ${next}: needs ${next * 3} L, you have ${amount(water)} L`},
    {id: 'toilet', ok: sanitation.status !== 'alert', text: 'A toilet they can use' + (sanitation.status === 'alert' ? ': ' + sanitation.summary.toLowerCase() : '')},
    {id: 'mood', ok: feeling >= 50 && !going, text: going ? `Contented residents: ${going.name} is thinking about leaving` : `Contented residents: mood is ${Math.round(feeling)} of 100`},
  ];
  const past = leftBefore(s, id);
  if (past) {
    const still = s.people.some(r => strainOf(r, past.topic) >= SPEAK_UP);
    checks.push({id: 'past', ok: !still, text: 'What drove them away put right'});
  }
  const built = tendedProjects(s, defs).filter(p => !p.removal && !p.natural && p.work >= defs[p.key].work);
  const [text, test] = HOPES[profileFor({id}).interests[0]] || HOPES.community;
  return {checks, blockers: checks.filter(c => !c.ok), hope: {text, met: !!test(s, defs, built)}};
}
// Empty when they would accept a bed today.
export function visitRefusal(s, id, name, defs) {
  const {blockers} = lookAround(s, id, defs);
  return blockers.length ? `${name} wants to see this first. ${blockers.map(b => b.text).join('. ')}.` : '';
}
export function settleIn(s, r, defs) {
  if (s.mode === 'sandbox') return;
  if (lookAround(s, r.id, defs).hope?.met) wellbeing(r).heardUntil = s.time + 14 * DAY;
}
