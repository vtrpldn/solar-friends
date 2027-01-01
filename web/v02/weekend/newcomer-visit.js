// An applicant looks around before accepting a bed. The essentials decide
// whether they come.
import {companions, partyPlates, platesADay} from './family.js';
import {calendar} from './weather.js';
import {foodReserve} from './food-storage.js';
import {basicNeeds, drinkingLitres} from './basic-needs.js';
import {villageMood, strainOf, SPEAK_UP} from './wellbeing.js';
import {leftBefore} from './departures.js';
import {amount} from './amounts.js';

// [{id, ok, text}] for the things every applicant checks, and the ones not met.
export function lookAround(s, id, delayDays=0) {
  if (s.mode === 'sandbox') return {checks: [], blockers: []};
  const due=calendar(s.time).absoluteDay+30+delayDays;
  const coming = [id, ...(s.community?.arrivals||[]).filter(a=>a.id!==id&&(a.day??0)<=due).map(a=>a.id)];
  const next = s.people.length + coming.reduce((n,who)=>n+1+companions(s,who).length,0), food = foodReserve(s), water = drinkingLitres(s);
  const plates = Math.ceil(platesADay(s) + coming.reduce((n,who)=>n+partyPlates(s,who),0) - 1e-6);
  const sanitation = basicNeeds(s).find(item => item.id === 'sanitation');
  const feeling = villageMood(s), going = s.people.find(r => r.wellbeing?.leaving || r.farewell);
  const checks = [
    {id: 'food', ok: food >= plates, text: `A day of food for ${next}: needs ${plates} portions, you have ${food}`},
    {id: 'water', ok: water >= next * 3, text: `Drinking water for ${next}: needs ${next * 3} L, you have ${amount(water)} L`},
    {id: 'toilet', ok: sanitation.status !== 'alert', text: 'A toilet they can use' + (sanitation.status === 'alert' ? ': ' + sanitation.summary.toLowerCase() : '')},
    {id: 'mood', ok: feeling >= 50 && !going, text: going ? `Contented residents: ${going.name} is thinking about leaving` : `Contented residents: mood is ${Math.round(feeling)} of 100`},
  ];
  const past = leftBefore(s, id);
  if (past) {
    const still = s.people.some(r => strainOf(r, past.topic) >= SPEAK_UP);
    checks.push({id: 'past', ok: !still, text: 'What drove them away put right'});
  }
  return {checks, blockers: checks.filter(c => !c.ok)};
}
// Empty when they would accept a bed today.
export function visitRefusal(s, id, name, delayDays=0) {
  const {blockers} = lookAround(s, id, delayDays);
  return blockers.length ? `${name} wants to see this first. ${blockers.map(b => b.text).join('. ')}.` : '';
}
