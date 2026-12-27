// The answers a player can give at the roda, and what each one does.
// Most run for a week. A promise is only kept when the thing asked for is there.
import {gate} from './commons.js';
import {wellbeing} from './wellbeing.js';
import {eventSites, eventDays, planEvent, planError, clock} from './village-life.js';
import {requestDayShift, dayShiftOffer, setOutsideWork} from './outside-work.js';
import {foodPolicy, KITCHEN_KINDS} from './food-policy.js';
import {foodPortions} from './food-storage.js';
import {brl} from './money.js';
import {DAY} from './weather.js';

const finished = (s, defs, test) => s.projects.some(p => !p.natural && !p.removal && defs[p.key] && p.work >= defs[p.key].work && test(p));
const festaPlan = (s, defs) => {
  const site = eventSites(s, 'festa', defs)[0];
  // The first evening with nothing else on it.
  const day = eventDays(s, 'festa', 7).find(day => !planError(s, 'festa', {site: site?.id, day, guests: 0}, defs));
  return {site: site?.id, day, guests: 0};
};
const earners = s => s.people.filter(r => !r.wellbeing?.ill && !r.farewell && dayShiftOffer(s, r).available)
  .sort((a, b) => dayShiftOffer(s, b).pay - dayShiftOffer(s, a).pay || b.energy - a.energy).slice(0, 2);

const CHOICES = {
  cook: {
    label: 'Cook ahead', effect: () => 'Kitchens keep two days of fresh meals ready from now on, as far as ingredients allow.',
    error: (s, defs) => finished(s, defs, p => KITCHEN_KINDS.includes(defs[p.key].kind)) ? '' : 'Needs a finished kitchen or camp kitchen.',
    apply: s => { const p = foodPolicy(s); p.automatic = true; p.freshDays = Math.max(2, p.freshDays); },
  },
  stock: {
    label: 'Buy more groceries', effect: () => 'Automatic purchases come on and aim for three days of food. This costs savings.',
    error: s => s.emergencyFood !== false && (s.foodReserveDays ?? 1.5) >= 3 && s.foodPurchaseBudget === undefined ? 'You already buy three days of food ahead.' : '',
    apply: s => { s.emergencyFood = true; s.foodReserveDays = Math.max(3, s.foodReserveDays ?? 1.5); delete s.foodPurchaseBudget; },
  },
  shift: {
    label: 'Work in town', effect: s => { const who = earners(s); return `${who.map(r => r.name).join(' and ')} each take a day in town and bring home about ${brl(who.reduce((n, r) => n + dayShiftOffer(s, r).pay, 0))} together.`; },
    error: s => earners(s).length ? '' : 'Nobody is free to take a shift.',
    apply: s => { for (const r of earners(s)) requestDayShift(s, r); },
  },
  haul: {
    label: 'Keep the tanks fuller', effect: () => 'For a week, residents fetch water sooner and fill every drinking tank to half as much again.',
    apply: s => { for (const n of Object.values(s.infrastructure?.nodes || {})) if (n.maintainFresh !== undefined) n.maintainFresh = true; },
  },
  wash: {
    label: 'Make time to wash', effect: () => 'For a week, people stop to wash sooner, and full toilet tanks are emptied automatically. Uses more water.',
    apply: s => { for (const n of Object.values(s.infrastructure?.nodes || {})) if (n.maintainSanitation !== undefined) n.maintainSanitation = true; },
  },
  easy: {
    label: 'An easier week', effect: () => 'For a week, everyone works 15% slower and tires about half as fast. The ill recover sooner.',
  },
  home_shifts: {
    label: 'Stop weekday shifts', effect: s => `${s.people.filter(r => r.outsideJobEnabled).map(r => r.name).join(', ')} will stay in the village. Wages stop.`,
    error: s => s.people.some(r => r.outsideJobEnabled) ? '' : 'Nobody works regular shifts in town.',
    apply: s => { for (const r of s.people) if (r.outsideJobEnabled) setOutsideWork(s, r, false); },
  },
  festa: {
    label: 'Hold a small festa', effect: s => `Friends only, on the next free evening. Allow ${s.people.length} portions. You have ${foodPortions(s)}.`,
    error: (s, defs) => { const plan = festaPlan(s, defs); return plan.day === undefined ? planError(s, 'festa', {...plan, day: eventDays(s, 'festa', 1)[0]}, defs) : foodPortions(s) < s.people.length ? 'There is not a portion for everyone in stores.' : ''; },
    apply: (s, defs) => planEvent(s, 'festa', festaPlan(s, defs), defs),
  },
  company: {label: 'Stop work to talk', effect: () => 'For a week, people pause their work for a conversation much sooner.'},
  play: {label: 'Free afternoons', effect: () => 'For a week, people break for something they enjoy sooner. Work slows a little.'},
  promise_home: {label: 'Promise them a home', promise: 90, effect: () => 'They will wait three months for a permanent bed. A broken promise hurts more than no answer.'},
  promise_place: {label: 'Promise somewhere to unwind', promise: 30, effect: () => 'They will wait a month for a leisure place such as a hammock. A broken promise hurts.'},
  leave: {label: 'Not this week', effect: () => 'Nothing changes. They will remember.'},
};
const OFFERED = {
  food: ['cook', 'stock', 'shift'], water: ['haul', 'shift'], wash: ['wash', 'easy'], rest: ['easy', 'home_shifts'],
  social: ['festa', 'company'], fun: ['play', 'festa'], home: ['promise_home'], place: ['promise_place', 'festa'],
};
export const choiceLabel = id => CHOICES[id]?.label || id;

export function choicesFor(s, item, defs) {
  return [...OFFERED[item.topic], 'leave'].map(id => {
    const choice = CHOICES[id], error = choice.error?.(s, defs) || '';
    return {id, label: choice.label, error, effect: error ? '' : choice.effect(s)};
  });
}
export const undecided = s => (s.community?.agenda || []).filter(item => !item.choice);

export function choose(s, item, id, defs) {
  const c = s.community, offered = c?.agenda?.includes(item) && !item.choice && choicesFor(s, item, defs).find(v => v.id === id);
  if (!offered) return 'This has already been settled.';
  if (offered.error) return offered.error;
  if(s.commons&&['home_shifts','shift','easy'].includes(id)){
    const pending=gate(s,'remedy',[item.topic,id],id==='haul'?['water','work']:id==='stock'?['spending']:['work'],CHOICES[id].label);
    if(pending)return pending;
  }
  const choice = CHOICES[id], failed = choice.apply?.(s, defs);
  if (typeof failed === 'string' && failed) return failed;
  item.choice = id;
  if (id === 'leave') return '';
  const askers = [item.speaker, ...item.backers];
  // The one answer in force for a topic is the latest one.
  c.agreements = (c.agreements || []).filter(a => a.topic !== item.topic);
  c.agreements.push({topic: item.topic, choice: id, askers, day: clock(s.time).absoluteDay, until: s.time + (choice.promise || 6.5) * DAY, ...(choice.promise ? {promise: true} : {})});
  for (const r of s.people) if (askers.includes(r.id)) {
    const w = wellbeing(r);
    w.heardUntil = s.time + 7 * DAY; w.ignored = Math.max(0, w.ignored - 1);
    // An answer buys someone with notice more time to see it work.
    if (w.leaving?.topic === item.topic) w.leaving.answered = true;
  }
  return '';
}
