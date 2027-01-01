// The weekly roda turns lasting problems into choices for the player.
//
// Anyone can raise anything they have been living with (wellbeing.js). One
// person speaks for each problem and the others who share it stand behind them.
// The player answers in Neighbours; roda-choices.js holds the answers and what
// they do. Silence is an answer too: after enough ignored rodas someone whose
// problem is still there gives notice, and then may leave. Nobody stays a month
// where there is no food or water. Anything else gets a month of rodas and a month's notice.
// This module never imports village-life.js, which calls it.
import {grownUps, leavesWith} from './family.js';
import {inStory, wellbeing, strainOf, agreement, TOPICS, COMFORTS, SPEAK_UP} from './wellbeing.js';
import {meetingConcern, concernText} from './resident-mind.js';
import {keeperOf} from './resident-personality.js';
import {calendar, DAY} from './weather.js';
import {CAST} from '../residents/roster.js';

export const QUESTIONS = 3, LEAVE_STRAIN = 20, STAY_STRAIN = 10;
export const DEPARTURE_GAP_DAYS = 30, SMALLEST_VILLAGE = 3, RETURN_WEEKS = 12;
const pressing = topic => topic === 'food' || topic === 'water';
export const patience = topic => pressing(topic) ? 2 : 4;
export const noticeDays = topic => pressing(topic) ? 7 : 30;
// Worries a whole village shares are said once, however many people have them.
const SHARED = ['food', 'water', ...COMFORTS];
const day = s => calendar(s.time).absoluteDay;
const name = (s, id) => s.people.find(r => r.id === id)?.name;

// What people say at the roda, passing worries included.
export function spoken(s, present) {
  const heard = new Set(), said = [];
  for (const r of present) {
    const worry = meetingConcern(s, r);
    if (!worry || SHARED.includes(worry.topic) && heard.has(worry.topic)) continue;
    heard.add(worry.topic); said.push({id: r.id, ...worry});
  }
  return said;
}

// A live deliberation is neither silence nor a fulfilled promise. A failed
// proposal or a proposal awaiting player action still needs help.
function awaitingReplies(s,topic){
  return s.commons?.queue.some(p=>p.type==='remedy'&&p.args[0]===topic&&!p.failure&&
    (!p.results||Object.values(p.results).includes('Awaiting replies')));
}

function settle(s, c) {
  for (const item of c.agenda || []) {
    const askers = [item.speaker, ...item.backers].map(id => s.people.find(r => r.id === id)).filter(Boolean);
    for (const r of askers) {
      const w = wellbeing(r);
      if (strainOf(r, item.topic) < SPEAK_UP) w.ignored = 0;
      else if ((!item.choice || item.choice === 'leave')&&!awaitingReplies(s,item.topic)) w.ignored++;
    }
  }
}

// Close last week's questions and open this week's. `present` speak first.
export function holdRoda(s, c, present, {say, note}) {
  if (!inStory(s)) return;
  const today = day(s);
  settle(s, c);
  c.lastAskedDay = today;
  // When several people feel the same, a different one speaks each week.
  const week = Math.floor(today / 7), turn = r => (s.people.indexOf(r) + week) % s.people.length, adults = grownUps(s);
  const agenda = [], spoke = new Set();
  for (const topic of TOPICS) {
    // An answer still in force has bought some time.
    if (agreement(s, topic)) continue;
    const strain = r => strainOf(r, topic);
    const worried = adults.filter(r => strain(r) >= SPEAK_UP && !r.farewell);
    if (!worried.length && ['food', 'water'].includes(topic)) {
      const keeper = keeperOf(adults, topic);
      if (keeper && !keeper.farewell && meetingConcern(s, keeper, topic)) worried.push(keeper);
    }
    if (!worried.length) continue;
    worried.sort((a, b) => Number(present.includes(b)) - Number(present.includes(a)) ||
      Number(spoke.has(a)) - Number(spoke.has(b)) || Math.round((strain(b) - strain(a)) / 6) || turn(a) - turn(b));
    const [speaker, ...others] = worried;
    spoke.add(speaker);
    agenda.push({topic, speaker: speaker.id, backers: others.map(r => r.id), text: concernText(topic, speaker), day: today, weight: strain(speaker) * (COMFORTS.includes(topic) ? .3 : 1)});
  }
  agenda.sort((a, b) => b.weight - a.weight);
  c.agenda = agenda.slice(0, QUESTIONS).map(({weight, ...item}) => item);
  if (c.agenda.length) say(s, `${c.agenda.map(item => name(s, item.speaker)).filter((v, i, all) => all.indexOf(v) === i).join(', ')} asked for a decision. Answer in Neighbours, under Weekly roda.`);
  giveNotice(s, c, today, say, note);
}

function giveNotice(s, c, today, say, note) {
  const adults = grownUps(s);
  if (adults.length <= SMALLEST_VILLAGE || s.people.some(r => r.wellbeing?.leaving || r.farewell)) return;
  if (c.departed?.some(d => today - d.day < DEPARTURE_GAP_DAYS)) return;
  let going;
  for (const r of adults) {
    // A family leaves together, and only when enough people stay.
    if (s.people.some(p => p !== r && p.partner !== r.id && leavesWith(s, p).includes(r)) ||
      adults.length - leavesWith(s, r).filter(p => adults.includes(p)).length < SMALLEST_VILLAGE) continue;
    const ignored = r.wellbeing?.ignored || 0;
    const topic = TOPICS.filter(t => ignored >= patience(t) && !COMFORTS.includes(t) && !agreement(s, t) && !awaitingReplies(s,t)).sort((a, b) => strainOf(r, b) - strainOf(r, a))[0];
    const strain = topic ? strainOf(r, topic) : 0;
    if (strain >= LEAVE_STRAIN && (!going || strain > going.strain)) going = {r, topic, strain};
  }
  if (!going) return;
  const {r, topic} = going;
  r.wellbeing.leaving = {topic, since: today, decide: today + noticeDays(topic)};
  const party = leavesWith(s, r).slice(1).map(p => p.name);
  const text = `${r.name} is thinking about leaving${party.length ? `, and would take ${party.join(' and ')} along` : ''}. “${concernText(topic, r)}” They will decide on Day ${r.wellbeing.leaving.decide + 1}.`;
  say(s, text); note(s, 'meeting', text, [r.id]);
}

function stay(s, r, say, note) {
  const w = wellbeing(r);
  delete w.leaving; w.ignored = 0; w.heardUntil = s.time + 7 * DAY;
  const text = `${r.name} has decided to stay.`;
  say(s, text); note(s, 'meeting', text, [r.id]);
}

// Agreements run out and people with notice make up their minds.
export function rodaStep(s, c, {say, note}) {
  if (!inStory(s)) return;
  const {absoluteDay: today, hour} = calendar(s.time);
  // Without a roda this Sunday, whoever is struggling comes to find you anyway.
  // The hour matches the gathering's end, so a roda under way is never doubled.
  if (today % 7 === 6 && hour >= 20 && c.lastAskedDay !== today) holdRoda(s, c, [], {say, note});
  if (c.agreements?.length) {
    const open = [];
    for (const a of c.agreements) {
      const askers = a.askers.map(id => s.people.find(r => r.id === id)).filter(Boolean);
      const waiting = askers.filter(r => strainOf(r, a.topic) >= SPEAK_UP);
      if (a.promise && !waiting.length) {
        for (const r of askers) { const w = wellbeing(r); w.ignored = 0; w.heardUntil = s.time + 7 * DAY; }
        say(s, a.topic === 'home' ? 'The promise made at the roda was kept. Everyone who asked has a home.' : a.topic === 'diet' ? 'The promise made at the roda was kept. There is a bit of everything on the table.' : 'The promise made at the roda was kept. There is somewhere to unwind.');
      } else if (a.until > s.time) open.push(a);
      else if (a.promise) {
        for (const r of waiting) wellbeing(r).ignored++;
        say(s, `The promise made at the roda has run out. ${waiting.map(r => r.name).join(', ')} still ${waiting.length === 1 ? 'waits' : 'wait'}.`);
      }
    }
    if (open.length !== c.agreements.length) c.agreements = open;
  }
  for (const r of s.people) {
    const leaving = r.wellbeing?.leaving;
    if (!leaving || r.farewell) continue;
    if (strainOf(r, leaving.topic) < SPEAK_UP) { stay(s, r, say, note); continue; }
    if (today < leaving.decide || hour < 8 || hour >= 16) continue;
    if (strainOf(r, leaving.topic) < STAY_STRAIN) stay(s, r, say, note);
    else if (!leaving.extended && leaving.answered) {
      leaving.extended = true; leaving.decide = today + (pressing(leaving.topic) ? 7 : 14);
      say(s, `${r.name} will give it until Day ${leaving.decide + 1}.`);
    } else {
      r.farewell = {since: s.time, topic: leaving.topic};
      r.outsideJobEnabled = false;
      delete r.dayShiftBooked; delete r.favourBooked;
      say(s, `${r.name} is saying goodbye and walking to the road.`);
    }
  }
}

const integer = n => Number.isInteger(n) && n >= 0;
export function validRoda(s) {
  const c = s.community;
  if (!c) return true;
  const known = id => s.people.some(r => r.id === id), list = v => v === undefined || Array.isArray(v) && v.length <= 24;
  if (![c.agenda, c.agreements, c.departed].every(list) || c.lastAskedDay !== undefined && !integer(c.lastAskedDay)) return false;
  const text = v => typeof v === 'string' && v.length <= 300;
  const {arrivals} = c;
  if (arrivals !== undefined && !(Array.isArray(arrivals) && new Set(arrivals.map(a => a?.id)).size === arrivals.length &&
    arrivals.every(a => a && CAST.includes(a.id) && !known(a.id) && [a.home, a.day, a.week, a.waits ?? 0].every(integer)))) return false;
  return (c.agenda || []).every(i => i && TOPICS.includes(i.topic) && known(i.speaker) && Array.isArray(i.backers) && i.backers.every(known) && text(i.text) && integer(i.day) && (i.choice === undefined || text(i.choice))) &&
    (c.agreements || []).every(a => a && TOPICS.includes(a.topic) && text(a.choice) && Array.isArray(a.askers) && a.askers.every(known) && integer(a.day) && Number.isFinite(a.until) && (a.promise === undefined || typeof a.promise === 'boolean')) &&
    (c.departed || []).every(d => d && text(d.id) && integer(d.day) && !known(d.id) && TOPICS.includes(d.topic)) &&
    s.people.every(r => r.farewell === undefined || !!(r.farewell && TOPICS.includes(r.farewell.topic) && Number.isFinite(r.farewell.since) && r.farewell.since <= s.time));
}
