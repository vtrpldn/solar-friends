// How life here has been treating each resident. Passing needs live in
// resident-needs.js; this module remembers the ones that keep going unmet.
//
// Once a game hour every resident at home gains an hour of strain for each
// problem they are living with, and loses one for each that is fine.
// The roda (roda.js) turns lasting strain into a choice for the player. Strain
// can also make someone ill, and people who are ignored week after week may go
// (departures.js). Nothing here applies in Sandbox.
// Thresholds are authored estimates; see docs/village-life.md.
import {COMMUNITY} from '../library/community-defs.js';
import {foodPortions} from './food-storage.js';
import {waterReserve} from './basic-needs.js';
import {HOUR, DAY, calendar} from './weather.js';
import {profileFor} from './resident-personality.js';
import {tendedProjects} from './wild-land.js';
import {healthMood,healthPace} from './health.js';
import {DIET_PACE,TIRED_AFTER,dietIll,dietLine,dietOf,dietStep,dietTired,eatingBetter} from './diet.js';

export const TOPICS = ['food', 'water', 'wash', 'rest', 'social', 'fun', 'home', 'place', 'diet'];
// A tent, a quiet evening or the same pot every day is tolerable for a long time. These sour the mood
// and come up at the roda, but nobody leaves over them alone.
export const COMFORTS = ['home', 'place', 'diet'];
export const STRAIN_LIMIT = 96, SPEAK_UP = 6;
const WEIGHT = {food: 30, water: 30, wash: 20, rest: 20, social: 15, fun: 15, home: 12, place: 8, diet: 12};
export const TENT_DAYS = 60, QUIET_DAYS = 30;
export const ILL_PACE = .6, EASY_PACE = .85, LOW_PACE = .9;
// Hours of proper food, water and rest that clear an illness: a day or two for
// thirst, two for hunger, two or three for a stomach bug and about a week for a cold.
// Resting counts half as much again. Sources: docs/people-times.md.
const RECOVERY = {food: 56, water: 36, wash: 64, rest: 200, diet: 300}, ILLNESS_GAP = 45 * DAY;
const ILL_AFTER = {food: 24, water: 14, wash: 72, rest: 48};
const ILL_REASON = {food: 'too many missed meals', water: 'not drinking enough', wash: 'going too long without a wash', rest: 'working without enough rest', diet: 'two months on a narrow diet'};

export const inStory = s => s.mode !== 'sandbox' && s.stage === 'playing';
export const wellbeing = r => r.wellbeing ??= {strain: {}, ignored: 0};
export const strainOf = (r, topic) => r.wellbeing?.strain[topic] || 0;

export function agreement(s, topic, choice) {
  return s.community?.agreements?.find(a => a.topic === topic && (!choice || a.choice === choice) && a.until > s.time);
}
const agreed = (s, choice) => !!s.community?.agreements?.some(a => a.choice === choice && a.until > s.time);

export const venues = (s, defs) => tendedProjects(s, defs).filter(p => COMMUNITY[p.key]?.leisure && !p.removal && p.work >= defs[p.key].work);

// What is wrong right now, for one resident.
function troubles(s, r, village) {
  const n = r.needs;
  return {
    food: n.hunger < 25 || village.pantry,
    water: n.hydration < 30 || village.dry,
    wash: n.hygiene < 25 || Math.min(n.bladder, n.bowels) < 15,
    rest: r.energy < 30 && !r.sleepUntil && !r.tentPhase,
    social: n.social < 30,
    fun: n.fun < 25,
    home: village.day >= TENT_DAYS && r.home == null,
    place: village.day >= QUIET_DAYS && village.quiet,
    diet: dietOf(r).wrong,
  };
}

const minds = (r, topic) => profileFor(r).interests.some(v => (topic === 'home' ? ['home', 'books'] : topic === 'diet' ? ['food', 'growing'] : ['community', 'stories']).includes(v));
function sample(s, defs, say, note) {
  dietStep(s);
  const village = {
    pantry: foodPortions(s) < s.people.length,
    dry: waterReserve(s).empty,
    quiet: !venues(s, defs).length,
    day: calendar(s.time).absoluteDay,
  };
  for (const r of s.people) {
    // Meals, water and company come with a day in town.
    if (r.outsideWork?.phase === 'away' || r.action === 'town') continue;
    const w = wellbeing(r), now = troubles(s, r, village);
    for (const topic of TOPICS) {
      // Comforts wear on people slowly: about a week to be worth raising.
      // Some mind more than others.
      const gain = COMFORTS.includes(topic) ? minds(r, topic) ? .06 : .045 : 1, value = strainOf(r, topic);
      const next = now[topic] ? Math.min(STRAIN_LIMIT, value + gain) : Math.max(0, value - (COMFORTS.includes(topic) ? 2 : 1));
      if (next) w.strain[topic] = Math.round(next * 1000) / 1000; else delete w.strain[topic];
    }
    if (w.ill) {
      const cared = r.needs.hunger >= 30 && r.needs.hydration >= 35 && r.energy >= 30 && (w.ill.cause !== 'diet' || eatingBetter(r));
      const resting = !!(r.sleepUntil || r.tentPhase === 'inside' || agreed(s, 'easy'));
      w.ill.care = Math.max(0, w.ill.care + (cared ? resting ? 1.5 : 1 : -.5));
      if (w.ill.care >= RECOVERY[w.ill.cause]) {
        if (w.ill.cause === 'diet') r.diet.lack = Math.min(r.diet.lack, TIRED_AFTER - 1);
        delete w.ill; w.wellSince = s.time;
        say(s, `${r.name} is feeling better.`);
      }
    } else if (s.people.filter(p => p.wellbeing?.ill).length < Math.max(1, Math.floor(s.people.length / 2)) && (w.wellSince === undefined || s.time - w.wellSince >= ILLNESS_GAP)) {
      // An empty pantry worries people. Only their own hunger or thirst makes them ill.
      const acute = {food: r.needs.hunger < 25, water: r.needs.hydration < 30, wash: now.wash, rest: now.rest};
      const cause = Object.keys(ILL_AFTER).find(topic => acute[topic] && strainOf(r, topic) >= ILL_AFTER[topic]) || (dietIll(r) ? 'diet' : undefined);
      if (cause) {
        w.ill = {cause, since: s.time, care: 0};
        const text = `${r.name} has fallen ill after ${ILL_REASON[cause]}. ${cause === 'diet' ? 'Fruit or vegetables with other food every day' : 'Meals, water and rest'} will bring them round.`;
        say(s, text); note(s, 'meeting', text, [r.id]);
      }
    }
  }
}

// Called from a slow step. Samples on the hour, so a longer step gives the same result.
export function wellbeingStep(s, defs, {say, note}) {
  if (!inStory(s)) return;
  const hour = Math.floor(s.time / HOUR + 1e-7);
  s.wellbeingHour ??= hour;
  if (s.wellbeingHour === hour) return;
  s.wellbeingHour = hour;
  sample(s, defs, say, note);
}

// 0 to 100, always worked out from the conditions above.
export function mood(s, r) {
  if (s.mode === 'sandbox') return 80;
  const w = r.wellbeing;
  if (!w) return 80 - healthMood(s, r);
  let value = 80;
  for (const topic of TOPICS) value -= Math.min(24, strainOf(r, topic)) / 24 * WEIGHT[topic];
  if (w.ill) value -= 10;
  value -= healthMood(s, r);
  if (w.heardUntil > s.time) value += 10;
  return Math.max(0, Math.min(100, value - Math.min(3, w.ignored) * 7));
}
export const moodLabel = (s, r) => {
  if (r.wellbeing?.leaving) return 'Thinking about leaving';
  const value = mood(s, r);
  return value >= 70 ? 'Content' : value >= 50 ? 'Getting by' : value >= 30 ? 'Unhappy' : 'Very unhappy';
};
export const villageMood = s => s.people.reduce((sum, r) => sum + mood(s, r), 0) / Math.max(1, s.people.length);

// Share of the usual working pace.
export function workPace(s, r) {
  if (!inStory(s)) return 1;
  return (r.wellbeing?.ill ? ILL_PACE : 1) * healthPace(s, r) * (agreed(s, 'easy') ? EASY_PACE : 1) * (r.wellbeing && mood(s, r) < 30 ? LOW_PACE : 1) * (dietTired(r) && !r.wellbeing?.ill ? DIET_PACE : 1);
}
export const tirePace = s => inStory(s) && agreed(s, 'easy') ? .55 : 1;
// How low a need gets before someone stops for it, while an agreement runs.
export function breakThreshold(s, r, need, usual) {
  if (!inStory(s)) return usual;
  if (need === 'hygiene' && agreed(s, 'wash')) return Math.max(usual, 50);
  if (need === 'social' && agreed(s, 'company')) return Math.max(usual, profileFor(r).temperament.socialAt);
  if (need === 'fun' && agreed(s, 'play')) return usual + 15;
  return usual;
}
export const waterAhead = s => inStory(s) && agreed(s, 'haul');

const FEELS = {
  food: 'worried about food', water: 'worried about water', wash: 'short of chances to wash or use a toilet', rest: 'worn out',
  social: 'lonely', fun: 'missing some fun', home: 'tired of sleeping in a tent', place: 'wishing there were somewhere to unwind',
  diet: 'tired of eating the same things',
};
export const troublesOf = r => TOPICS.filter(topic => strainOf(r, topic) >= SPEAK_UP).sort((a, b) => strainOf(r, b) - strainOf(r, a));
// Lines for the resident's profile.
export function wellbeingLines(s, r) {
  if (s.mode === 'sandbox') return [];
  const w = r.wellbeing, lines = [moodLabel(s, r)], worries = troublesOf(r);
  if (worries.length) lines[0] += ' · ' + worries.slice(0, 3).map(topic => FEELS[topic]).join(', ');
  if (w?.ill) lines.push(`Ill after ${ILL_REASON[w.ill.cause]}. Works at ${ILL_PACE * 100}% pace. ${Math.round(Math.min(1, w.ill.care / RECOVERY[w.ill.cause]) * 100)}% recovered.`);
  if (w?.leaving) lines.push(`Will decide on Day ${w.leaving.decide + 1}. They want to see something done about feeling ${FEELS[w.leaving.topic]}.`);
  else if (w?.ignored) lines.push('Has raised a problem at the roda without an answer.');
  if (w?.heardUntil > s.time) lines.push('Feels listened to.');
  const diet = dietLine(r);
  if (diet) lines.push(diet);
  return lines;
}
export const feeling = topic => FEELS[topic];

const amount = n => Number.isFinite(n) && n >= 0;
export function validWellbeing(s) {
  if (s.wellbeingHour !== undefined && (!Number.isInteger(s.wellbeingHour) || s.wellbeingHour < 0 || s.wellbeingHour > Math.floor(s.time / HOUR + 1e-7))) return false;
  return s.people.every(({wellbeing: w}) => {
    if (w === undefined) return true;
    if (!w || typeof w !== 'object' || !w.strain || typeof w.strain !== 'object' || Array.isArray(w.strain)) return false;
    if (!Object.entries(w.strain).every(([topic, n]) => TOPICS.includes(topic) && amount(n) && n <= STRAIN_LIMIT)) return false;
    if (!Number.isInteger(w.ignored) || w.ignored < 0) return false;
    if (w.wellSince !== undefined && (!amount(w.wellSince) || w.wellSince > s.time)) return false;
    if (w.heardUntil !== undefined && !amount(w.heardUntil)) return false;
    if (w.ill !== undefined && !(w.ill && Object.hasOwn(RECOVERY, w.ill.cause) && amount(w.ill.since) && w.ill.since <= s.time && amount(w.ill.care))) return false;
    return w.leaving === undefined || !!(w.leaving && TOPICS.includes(w.leaving.topic) && Number.isInteger(w.leaving.since) && Number.isInteger(w.leaving.decide));
  });
}
