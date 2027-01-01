import {notForTown} from './outside-work.js';
import {isChild} from './family.js';
import {neededAtHome} from './care.js';
import {ELDERS} from '../residents/kin.js';
import {recordDuty,agendaTonight} from './commons.js';
import {counted} from './amounts.js';
import {newcomers} from '../residents/newcomers.js';
import {calendar, DAY, HOUR} from './weather.js';
import {transact} from './finances.js';
import {foodChange, eatMeal} from './food-storage.js';
import {meetingConcern, rememberShared} from './resident-mind.js';
import {holdRoda, rodaStep, spoken, validRoda} from './roda.js';
import {departuresStep} from './departures.js';
import {wellbeingStep, validWellbeing} from './wellbeing.js';
import {profileFor} from './resident-personality.js';
import {brl} from './money.js';
import {countMoment} from './dreams.js';
import {FARMS, FARM_IDS, ensureCommunity, farmsStep, validFarms, helpers, headcount, mostHelpers, guestsFrom, farmNames, lendDays, ateTogether, dayError, dayReturned, handsFor, VISIT_STAY} from './neighbours.js';

// Life with the neighbours: mutirões, courses, festas and the weekly roda.
// Everything here is an event on a day at a place. Who the neighbours are, and
// what the village owes each farm, is in neighbours.js.
// Fees, turnout and work rates are authored estimates; see docs/village-life.md.
export const EVENT_KINDS = {
  mutirao: {name: 'Mutirão', from: 8, to: 16, lunch: 12, weekend: true},
  course: {name: 'Weekend course', from: 9, to: 15, lunch: 12, weekend: true},
  festa: {name: 'Festa', from: 17, to: 21, lunch: 18, weekend: false},
  roda: {name: 'Roda', from: 18, to: 19.5, weekend: true},
  // Called for the same evening whenever the village has something to decide.
  meeting: {name: 'Village meeting', from: 18, to: 18.75, weekend: false},
};
export const COURSES = {
  ...Object.fromEntries(Object.entries({...newcomers,...ELDERS}).map(([id,n])=>[id,n.course])),
  iara: 'Agroecological gardening',
  bento: 'Timber joinery and repairs',
  luz: 'Cooking from the garden',
  caua: 'Small solar systems',
  nina: 'Reading the land',
};
export const COURSE_FEE = 120, COURSE_FEE_NO_LUNCH = 95, COURSE_SEATS = 12, COURSE_GAP_DAYS = 14;
export const FESTA_WOOD = 2, FESTA_CORN = 4;
// One neighbour adds this share of a resident's building pace: they do not know the site.
export const HELPER_PACE = .7;
// People hear of a course from those who took the last one: a first class draws
// COURSE_FIRST to COURSE_FIRST + 3, and each one taught adds a place, up to COURSE_WORD more.
export const COURSE_FIRST = 4, COURSE_WORD = 5;
// Letters from people asking to join: the founders' own circle sends three a week, and each
// kind of gathering with outsiders in the last LETTER_DAYS days adds one.
export const LETTER_DAYS = 30;
const GATHERING_PLACES = ['coreto','square', 'fire-circle', 'community-hall', 'music-gazebo', 'dance-courtyard'];
export const FESTA_PLACES_TEXT = 'Hold a festa at a finished gathering place, fire circle, community hall, music gazebo or forró courtyard.';
export const FESTA_ACTIVITIES = {coreto:'sanfona','music-gazebo':'drum','dance-courtyard':'dance'};

export function eventSiteError(s,id){
  if(s.lodging&&s.projects.find(p=>p.id===id)?.lodging)return 'Stop taking guests here first, in Neighbours.';
  const event=s.community?.events.find(e=>e.site===id && e.phase!=='done');
  if(!event)return '';
  return event.phase==='planned' ? 'Cancel the planned event in Neighbours first.' : 'Wait until the event here ends.';
}
const COURSE_PLACES = ['outdoor-classroom', 'community-hall'];
const SHELTERED = ['coreto','community-hall','music-gazebo'];
// Neighbours on a wet site work at this share of their dry pace.
export const RAIN_PACE = .5;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
// Day and hour from one division, so the hour can never lag the day at midnight.
export function clock(time) {
  const t = time + DAY * 9 / 24, absoluteDay = Math.floor(t / DAY);
  return {absoluteDay, hour: (t - absoluteDay * DAY) / HOUR, month: calendar(time).month};
}

export {ensureCommunity};
export function weeklyLetters(s) {
  const c = s.community, day = clock(s.time).absoluteDay, recent = last => last !== undefined && day - last <= LETTER_DAYS;
  return 3 + Number(recent(c?.lastGuestFestaDay)) + Number(recent(c?.lastCourseDay));
}
const HISTORY_LIMIT = 12;
import {note as fieldNote} from './village-progress.js';
function recordEvent(c, e, text) {
  c.history.unshift({kind: e.kind, day: e.day, text});
  if (c.history.length > HISTORY_LIMIT) c.history.length = HISTORY_LIMIT;
}
const planned = (s, kind, except) => ensureCommunity(s).events.filter(e => e.kind === kind && e.phase === 'planned' && e !== except);
// The most neighbours who would come to a mutirão on a day, over all three farms.
export const maxHelpers = (s, day = clock(s.time).absoluteDay) => mostHelpers(s, day, planned(s, 'mutirao'));
export const maxGuests = () => FARM_IDS.reduce((n, id) => n + FARMS[id].household, 0);
// Share of a building that this many neighbours would add in a dry day's mutirão.
export function mutiraoShare(project, guests, defs) {
  const total = defs[project.key].work, hours = EVENT_KINDS.mutirao.to - EVENT_KINDS.mutirao.from;
  return Math.max(0, Math.min(total * .97 - project.work, hours * HOUR * guests * HELPER_PACE)) / total;
}
const weekend = day => day % 7 >= 5;
export const dayName = day => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][((day % 7) + 7) % 7];
const built = (p, defs) => !!defs[p.key] && !p.removal && !p.natural && !defs[p.key].natural && p.work >= defs[p.key].work;
const kindOf = (p, defs) => defs[p.key]?.kind;
const centre = (p, defs) => {
  const turned = (p.rotation || 0) % 2, [w, d] = p.fieldSize || defs[p.key].size, size = turned ? [d, w] : [w, d];
  return {x: p.x + (size[0] - 1) / 2, z: p.z + (size[1] - 1) / 2, radius: Math.max(...size) / 2 + .9};
};
function random(seed, index, salt) {
  let x = (seed | 0) ^ Math.imul(index | 0, 0x45d9f3b) ^ salt;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

// Places an event of this kind can be held now.
export function eventSites(s, kind, defs) {
  if (kind === 'mutirao') return s.projects.filter(p => defs[p.key] && !p.natural && !defs[p.key].natural && !p.removal &&
    !['road', 'bridge'].includes(p.key) && !p.cultivation && p.work < defs[p.key].work);
  const kinds = kind === 'course' ? COURSE_PLACES : GATHERING_PLACES;
  return s.projects.filter(p => built(p, defs) && (kinds.includes(kindOf(p, defs)) || kinds.includes(p.key)));
}
// The next few days an event of this kind can fall on; today only before it would start.
export function eventDays(s, kind, count = 4) {
  const now = clock(s.time), rule = EVENT_KINDS[kind], days = [];
  for (let day = now.absoluteDay + (now.hour < rule.from - 1 ? 0 : 1); days.length < count; day++)
    if (!rule.weekend || weekend(day)) days.push(day);
  return days;
}
// One-off shifts and favours use the first available departure morning.
export function departureDay(s, r) {
  const {absoluteDay} = calendar(s.time);
  // Compare simulation timestamps directly. Converting back to a fractional
  // hour can put an exact 11:00 just before the cutoff on some days.
  return absoluteDay + Number(s.time >= absoluteDay * DAY + 2 * HOUR || r.lastOutsideDay === absoluteDay);
}
export function teachingOn(s, r, day) {
  return s.community?.events.some(e => e.kind === 'course' && e.teacher === r.id && e.day === day && e.phase !== 'done');
}
export function planError(s, kind, options = {}, defs) {
  const {site, day, teacher} = options;
  const c = ensureCommunity(s), rule = EVENT_KINDS[kind];
  const guests = kind === 'mutirao' && Array.isArray(options.farms) ? headcount(helpers(s, day, {farms: options.farms.filter(id => FARMS[id])}, planned(s, 'mutirao'))) : options.guests || 0;
  if (!rule || kind === 'roda' || kind === 'meeting') return 'Choose a kind of event.';
  if (s.stage !== 'playing') return 'Set up camp first.';
  const place = eventSites(s, kind, defs).find(p => p.id === site);
  if (!place) return kind === 'mutirao' ? 'Choose a building that is still being built.' : kind === 'course' ? 'A course needs a finished outdoor classroom or community hall.' : FESTA_PLACES_TEXT;
  if (!Number.isInteger(day) || !eventDays(s, kind, 12).includes(day)) return rule.weekend ? 'Choose a Saturday or Sunday that has not started.' : 'Choose a day that has not started.';
  if (c.events.some(e => e.phase !== 'done' && e.day === day && e.kind !== 'roda')) return 'Something is already planned for that day.';
  if (kind === 'mutirao') {
    if(mutiraoShare(place,guests,defs)<=0&&guests>=2)return 'Only finishing work remains. Residents can complete it.';
    // Help already asked for counts: every person who comes is a day to return.
    if (options.farms) {
      if (!Array.isArray(options.farms) || !options.farms.length || !options.farms.every(id => FARMS[id])) return 'Choose which farms to ask.';
      const refusal = options.farms.map(id => handsFor(s, id, day, planned(s, 'mutirao').reduce((n, e) => n + (e.farms?.[id] || 0), 0))).find(v => !v.hands);
      if (refusal) return refusal.why;
    } else {
      const most = maxHelpers(s, day);
      if (most < 2) return 'No farm can spare two people that day. Return the days you owe, or choose a day outside their harvest.';
      if (!Number.isInteger(guests) || guests < 2 || guests > most) return `Ask between 2 and ${most} neighbours.`;
    }
  }
  if (kind === 'course') {
    const resident = s.people.find(r => r.id === teacher);
    if (!resident || isChild(s, resident)) return 'Choose who teaches.';
    if (resident.outsideWork?.day === day || ((resident.dayShiftBooked || resident.favourBooked) && departureDay(s, resident) === day))
      return `${resident.name} is booked to work away that morning. Choose another teacher or day.`;
    if (c.lastCourseDay !== undefined && day - c.lastCourseDay < COURSE_GAP_DAYS) return `The region fills one course a fortnight. The next can be on or after day ${c.lastCourseDay + COURSE_GAP_DAYS + 1}.`;
    if (c.events.some(e => e.kind === 'course' && e.phase !== 'done' && Math.abs(e.day - day) < COURSE_GAP_DAYS)) return 'Another course is already announced within a fortnight.';
  }
  if (kind === 'festa' && options.farms && !(Array.isArray(options.farms) && options.farms.every(id => FARMS[id]))) return 'Choose which farms to invite.';
  if (kind === 'festa' && !options.farms && guests) return 'Choose which farms to invite.';
  return '';
}
export function planEvent(s, kind, options, defs) {
  const error = planError(s, kind, options, defs);
  if (error) return error;
  const c = ensureCommunity(s), {site, day, guests = 0, teacher} = options;
  // A mutirão or festa records who is coming from which farm; `guests` is their number.
  const farms = kind === 'mutirao' ? helpers(s, day, options.farms ? {farms: options.farms} : {guests}, planned(s, 'mutirao'))
    : kind === 'festa' ? guestsFrom(s, day, options.farms) : null;
  c.events.push({id: c.nextId++, kind, site, day, guests: farms ? headcount(farms) : 0, ...(farms && headcount(farms) ? {farms} : {}), phase: 'planned', ...(kind==='festa'&&options.host?{host:options.host}:{}), ...(kind === 'course' ? {teacher} : {})});
  fieldNote(s,'gathering',EVENT_KINDS[kind].name+' planned for Day '+(day+1)+'.');
  return '';
}
export function cancelEvent(s, id, say) {
  const c = ensureCommunity(s), event = c.events.find(e => e.id === id);
  if (!event || event.phase !== 'planned') return false;
  // Calling it off with a day's notice costs nothing. On the day the helpers have already
  // left their own work, and the day they gave up is owed all the same.
  const late = event.guests > 0 && clock(s.time).absoluteDay >= event.day;
  if (late && event.kind === 'mutirao') lendDays(s, event.farms, n => `${counted(n, 'person', 'people')} set out for your mutirão, and it was called off that morning.`);
  c.events = c.events.filter(e => e !== event);
  fieldNote(s,'gathering',EVENT_KINDS[event.kind].name+' called off.');
  say?.(s, `${EVENT_KINDS[event.kind].name} called off${late ? event.kind === 'mutirao' ? '. The neighbours had already set out, and their day is still owed' : '. The neighbours had already set out' : ''}.`);
  return true;
}
// A resident goes to work on a neighbour's land for a day. Booked like a day shift,
// for one farm: `r.favourBooked` holds its id.
export function favourError(s, r, farm) {
  ensureCommunity(s);
  if (!s.people.includes(r)) return 'Choose a resident.';
  if (r.favourBooked || r.outsideWork || r.dayShiftBooked) return `${r.name} is already booked.`;
  const kept = notForTown(s, r) || neededAtHome(s, r);
  if (kept) return kept;
  const error = dayError(s, farm);
  if (error) return error;
  if (teachingOn(s, r, departureDay(s, r))) return `${r.name} will be teaching that morning. Choose another resident.`;
  return '';
}
export function bookFavour(s, r, farm) {
  if (favourError(s, r, farm)) return false;
  r.favourBooked = farm; return true;
}
// Until they set out, a booked day can be called off like a day shift.
export function cancelFavour(s, r) {
  if (!s.people.includes(r) || !r.favourBooked) return false;
  delete r.favourBooked;
  r.outsideWorkBlocked = null;
  return true;
}
export function settleFavour(s, r, farm, say) {
  ensureCommunity(s);
  const balance = dayReturned(s, farm, r);
  rememberShared(s, r, `Spent a day working at ${FARMS[farm].name}. They fed us well and sent their thanks.`);
  say(s, `${r.name} is back from a day’s work at ${FARMS[farm].name}. ${balance}`);
}

const running = s => (s.community?.events || []).filter(e => e.phase === 'running');
// The gathering a resident should walk to now, if any.
export function gatheringFor(s, r) {
  for (const e of running(s)) {
    if (e.kind === 'mutirao' || !e.centre) continue;
    if (e.kind === 'course' && e.teacher !== r.id) continue;
    // Children come to the party, not to the meeting.
    if (e.kind !== 'festa' && isChild(s, r)) continue;
    const venue=e.kind==='festa' && s.projects.find(p=>p.id===e.site);
    const performance=FESTA_ACTIVITIES[venue?.key];
    return {id: e.id, centre: e.centre, venue:performance?venue:null,
      label: e.kind === 'course' ? `Teaching ${COURSES[r.id].toLowerCase()}` : e.kind === 'festa' ? `At the ${e.title || 'festa'}` : e.kind === 'meeting' ? 'At the village meeting' : 'Sitting in the roda',
      animation: performance ? 'dance' : e.kind === 'roda' || e.kind === 'meeting' ? 'fire-sit' : 'chat'};
  }
  return null;
}
// Called while a resident is present at a gathering.
export function attend(s, r, id, dt) {
  const e = running(s).find(e => e.id === id);
  if (!e) return false;
  if(e.kind==='festa')e.host??=r.id;
  const duty=e.kind==='course'?'teaching':e.host===r.id?'hosting':null;
  if(r.needTask)r.needTask.duty=duty;
  if(duty){
    recordDuty(s,r,duty,dt);
    if(r.workday)r.workday.time+=dt;
  }
  if (e.kind === 'course') {e.taught = (e.taught || 0) + dt;}
  else {
    // A renewed visit or a save during the party must never serve the same friend twice.
    e.present ??= {};
    if (e.kind === 'festa' && !Object.hasOwn(e.present, r.id)) {
      if (!e.here && !Object.keys(e.present).length) prepareFire(s, e);
      if (feed(s, 1, r)) {
        e.friendsFed = (e.friendsFed || 0) + 1;
        r.lastMealAt = s.time;
        r.needs.hunger = Math.max(r.needs.hunger, 90);
        r.needs.bladder = Math.max(0, r.needs.bladder - 5);
        r.needs.bowels = Math.max(0, r.needs.bowels - 4);
      }
    }
    e.present[r.id] = (e.present[r.id] || 0) + dt;
  }
  return true;
}
// Neighbours and course participants at an event, and callers from a farm, for drawing.
// A row is where the person stands: {key, look, x, z, facing, pose}. `arrive` is the seconds
// until they are due there, while they are still on their way up the track; visitors.js
// walks them in, and walks them home once their row is gone. With `defs`, people are
// listed from WALK_IN before an event starts, so that they reach it on the hour.
export const WALK_IN = HOUR * .75;
const NAMES = {acude: ['Cida', 'Dona Lourdes']};
export function communityVisitors(s, defs) {
  const visitors = [], c = s.community, now = clock(s.time);
  if (!c) return visitors;
  for (const e of c.events) {
    const rule = EVENT_KINDS[e.kind], running = e.phase === 'running';
    let arrive = 0, count = e.here, centre_ = e.centre;
    if (!running) {
      if (!defs || e.phase !== 'planned' || e.day !== now.absoluteDay || !(e.guests > 0) || !['mutirao', 'festa'].includes(e.kind)) continue;
      arrive = (rule.from - now.hour) * HOUR;
      const place = s.projects.find(p => p.id === e.site);
      if (arrive > WALK_IN || arrive <= 0 || !place || !defs[place.key]) continue;
      count = e.guests; centre_ = centre(place, defs);
    }
    if (!centre_ || !count) continue;
    const dance=e.kind==='festa' && FESTA_ACTIVITIES[s.projects.find(p=>p.id===e.site)?.key];
    // Whose people these are, in the order the farms were asked.
    const from = Object.entries(e.farms || {}).flatMap(([id, n]) => Array.from({length: n}, (_, i) => [id, i]));
    for (let k = 0; k < count; k++) {
      const a = (k + .5) * Math.PI * 2 / count + e.id, ring = e.kind === 'course' ? Math.max(.9, centre_.radius - 1.9) + (k % 2) * .45 : centre_.radius + (k % 2) * .5; // a class sits under the roof
      const [farm, i] = from[k] || [];
      visitors.push({key: `${e.id}:${k}`, look: farm ? FARMS[farm].looks[i % FARMS[farm].looks.length] : (e.id * 7 + k) % 6, x: centre_.x + Math.sin(a) * ring, z: centre_.z + Math.cos(a) * ring,
        facing: {x: centre_.x, z: centre_.z}, ...(farm ? {farm} : {}), ...(arrive ? {arrive: arrive + k * 1.5} : {}),
        pose: dance ? 'dance' : e.kind === 'mutirao' ? (k % 3 ? 'work' : 'carry') : e.kind === 'course' ? 'listen' : 'chat'});
    }
  }
  for (const v of c.visits || []) {
    const place = s.projects.find(p => p.id === v.site), arrive = v.at - s.time;
    if (!place || arrive > WALK_IN) continue;
    visitors.push({key: `visit:${v.at}:${v.crop}`, look: FARMS[v.farm].looks[0], name: NAMES[v.farm]?.[0], farm: v.farm, x: place.x - .7, z: place.z - .7,
      facing: {x: place.x, z: place.z}, ...(arrive > 0 ? {arrive} : {}), pose: 'chat'});
  }
  return visitors;
}

// Guests eat as the friends do: a portion of whatever the stores hold, oldest first.
function feed(s, people, resident=false) {
  if (s.mode === 'sandbox') return people;
  let served = 0;
  while (served < people && eatMeal(s,undefined,false,resident)) served++;
  return served;
}
// A friends-only festa uses its supplies when the first person arrives.
function prepareFire(s, e) {
  const june = clock(s.time).month === 5;
  if (s.mode === 'sandbox') { e.fire = true; e.corn = june; return; }
  if ((s.wood || 0) >= FESTA_WOOD) { foodChange(s, 'wood', -FESTA_WOOD, undefined, 'festa bonfire'); e.fire = true; }
  if (june && (s.materials.corn || 0) >= FESTA_CORN) { foodChange(s, 'corn', -FESTA_CORN, undefined, 'festa junina'); e.corn = true; }
}
function start(s, e, defs, say) {
  const c = ensureCommunity(s), place = s.projects.find(p => p.id === e.site), rule = EVENT_KINDS[e.kind];
  const fail = (text, cameAnyway) => {
    if (cameAnyway && e.kind === 'mutirao') lendDays(s, e.farms, n => `${counted(n, 'person', 'people')} came for a mutirão that could not happen.`);
    e.phase = 'done';
    recordEvent(c, e, text); say(s, text);
  };
  // Before there is anywhere to sit, the village talks things over at camp.
  if (e.kind === 'meeting' && !place && e.at) {
    e.phase = 'running'; e.until = s.time + (rule.to - Math.max(rule.from, clock(s.time).hour)) * HOUR;
    e.centre = {x: e.at.x, z: e.at.z, radius: 1.6};
    say(s, 'The friends are gathering at camp to decide together.');
    return;
  }
  if (!place || (e.kind === 'mutirao' ? place.work >= defs[place.key].work : !built(place, defs)))
    return fail(`${rule.name} called off: ${e.kind === 'mutirao' ? 'the building is already finished' : 'the place is not ready'}.${e.guests ? e.kind === 'mutirao' ? ' The neighbours had set out for nothing, and their day is still owed.' : ' The neighbours had set out for nothing.' : ''}`, true);
  if(e.kind==='mutirao'&&mutiraoShare(place,e.guests,defs)<=0)
    return fail('Only finishing work remains. Neighbours stayed home.',false);
  e.phase = 'running'; e.until = s.time + (rule.to - Math.max(rule.from, clock(s.time).hour)) * HOUR;
  e.centre = centre(place, defs);
  if (e.kind === 'mutirao') { e.here = e.guests; e.worked = 0; say(s, `Mutirão: ${e.guests} neighbours from ${farmNames(e.farms)} have come to work on the ${defs[place.key].name.toLowerCase()}.`); }
  if (e.kind === 'course') {
    c.lastCourseDay = e.day;
    const teacher = s.people.find(r => r.id === e.teacher);
    e.here = clamp(Math.round(COURSE_FIRST + Math.min(COURSE_WORD, c.coursesHeld || 0) + random(s.landSeed, e.day, 0x2f1) * 3), 2, COURSE_SEATS);
    say(s, `${counted(e.here,'person has','people have')} arrived for ${teacher.name}’s course, ${COURSES[e.teacher].toLowerCase()}.`);
  }
  if (e.kind === 'festa') {
    const june = clock(s.time).month === 5;
    e.title = june ? 'festa junina' : 'festa'; e.here = e.guests;
    // Rain keeps half of each household at home unless the festa is under a roof.
    if (s.rain && e.guests && !SHELTERED.includes(place.key)) {
      e.rained = true;
      for (const id of Object.keys(e.farms)) e.farms[id] = Math.floor(e.farms[id] / 2);
      e.here = e.guests = headcount(e.farms);
    }
    if (e.here) prepareFire(s, e);
    say(s, `The ${e.title} has begun${e.guests ? ` with ${e.guests} neighbours from ${farmNames(e.farms)}` : ''}${e.fire ? ', around a fire' : ''}.${e.rained ? ' It is raining, and half the neighbours stayed home.' : ''}`);
  }
  if (e.kind === 'roda') say(s, 'The friends are sitting down for the weekly roda.');
  if (e.kind === 'meeting') say(s, `The friends are sitting down at the ${defs[place.key].name.toLowerCase()} to decide together.`);
}
function finish(s, e, defs, say) {
  const c = ensureCommunity(s), place = s.projects.find(p => p.id === e.site);
  let text;
  if (e.kind === 'mutirao') {
    lendDays(s, e.farms, n => e.worked ? `${counted(n, 'person', 'people')} worked at your mutirão${e.unfed ? ', and some went home without lunch' : ''}.` : `${counted(n, 'person', 'people')} came to a mutirão with nothing to build with.`);
    if(!e.worked){
      e.phase='done';
      const note=`Mutirão ended without progress. The neighbours gave up their day for nothing, and the village owes ${counted(e.guests,'day')} all the same.`;
      recordEvent(c,e,note);say(s,note);return;
    }
    const hours = e.worked / HOUR, share = place && defs[place.key] ? e.worked / defs[place.key].work : 0;
    text = `Mutirão over: ${counted(e.guests,'neighbour')} gave ${counted(hours,'hour')} of work${share >= .01 ? `, ${Math.round(share * 100)}% of the building` : ''}${e.wet > HOUR ? ', slowed by rain' : ''}${e.unfed ? `; ${e.unfed} went home hungry` : ''}. The village owes ${Object.entries(e.farms || {}).map(([id, n]) => `${FARMS[id].name} ${counted(n, 'day')}`).join(', ')}.`;
    for (const r of s.people) rememberShared(s, r, `Neighbours came for a mutirão. ${profileFor(r).traits.includes('Reserved') ? 'So many hands; it was good, and a lot.' : 'Many hands made the day feel light.'}`);
  }
  if (e.kind === 'course') {
    const teacher = s.people.find(r => r.id === e.teacher), length = (EVENT_KINDS.course.to - EVENT_KINDS.course.from) * HOUR;
    const taught = (e.taught || 0) / length;
    if (taught < .4) {
      text = `The course fell apart: ${teacher?.name || 'the teacher'} was there for only ${Math.round(taught * 100)}% of it. Fees were returned.`;
    } else {
      const lunches=e.fed||0,total=lunches*COURSE_FEE+(e.here-lunches)*COURSE_FEE_NO_LUNCH;
      const paid = transact(s, total, 'courses', `${COURSES[e.teacher]}: ${e.here} participants`);
      c.coursesHeld = (c.coursesHeld || 0) + 1;
      text = 'Course finished. '+e.here+' participants, '+lunches+' lunches. Village income was '+brl(paid||total)+'.';
      if (teacher) countMoment(teacher, 'taught');
      if (teacher) rememberShared(s, teacher, `Taught ${COURSES[e.teacher].toLowerCase()} to ${counted(e.here,'person','people')}. They asked good questions.`);
    }
  }
  if (e.kind === 'festa') {
    const served = (e.friendsFed || 0) + (e.fed || 0);
    const attendance = Object.keys(e.present || {}).length + e.here;
    const hungry = attendance - served;
    if (attendance) c.lastFestaDay = e.day;
    if (e.guests) { ateTogether(s, e.farms, hungry <= 0); if (hungry <= 0) c.lastGuestFestaDay = e.day; }
    text = `The ${e.title} is over${e.guests ? `: ${e.guests} neighbours came from ${farmNames(e.farms)}` : ''}.`;
    if (!attendance) text += ' Nobody came.';
    else if (hungry > 0) text += ` Only ${served} of ${attendance} people ate.`;
    if (e.guests && hungry <= 0) text += ' They ate at your table and will remember it.';
    for (const r of s.people) if (e.present?.[r.id] > HOUR / 2) countMoment(r, 'festas');
    for (const r of s.people) if (e.present?.[r.id] > HOUR / 2) rememberShared(s, r, `The ${e.title}${e.fire ? ' by the fire' : ''}. ${profileFor(r).temperament.socialAt >= 45 ? 'I did not want it to end.' : 'I stayed longer than I meant to.'}`);
  }
  if (e.kind === 'roda') {
    const present = s.people.filter(r => e.present?.[r.id] > HOUR / 6);
    const said = spoken(s, present);
    const followUp=(c.minutes?.said||[]).map(line=>{
      const resident=s.people.find(r=>r.id===line.id);
      return {...line,open:!!(resident&&meetingConcern(s,resident,line.topic))};
    });
    c.minutes = {day:e.day,present:present.map(r=>r.id),said,followUp};
    if (present.length > 1) holdRoda(s, c, present, {say, note: fieldNote});
    text = said.length>6 ? `Roda: ${present.length} friends attended. ${said.length} concerns are recorded in the minutes.` : present.length < 2 ? 'The roda did not happen this week: the friends were at work, away or asleep.'
      : `Roda: ${present.length} friends sat together. ${said.length ? said.map(v => `${s.people.find(r => r.id === v.id).name}: “${v.text}”`).join(' ') : 'Nobody had a worry to raise.'}`;
  }
  // Whoever sat down for ten minutes has a say in what the village decides
  // (commons.js reads this on the next tick).
  if (e.kind === 'roda' || e.kind === 'meeting') {
    const seated = s.people.filter(r => e.present?.[r.id] > HOUR / 6);
    if (s.commons) s.commons.session = {present: seated.map(r => r.id)};
    if (e.kind === 'meeting') text = seated.length ? `Village meeting: ${counted(seated.length,'friend')} sat together.` : 'Nobody came to the village meeting.';
  }
  fieldNote(s,'gathering',text.slice(0,400),s.people.filter(r=>e.present?.[r.id]>HOUR/6).map(r=>r.id).slice(0,20));
  if(e.here>0&&(e.kind!=='course'||e.taught>=.4*(EVENT_KINDS.course.to-EVENT_KINDS.course.from)*HOUR))c.guestsHosted=(c.guestsHosted||0)+e.here;
  e.phase = 'done'; delete e.centre; delete e.here; delete e.present;
  recordEvent(c, e, text);
  say(s, text);
}

// `api.ready(project)` says whether a site's materials have all been carried to it.
export function communityStep(s, dt, defs, api) {
  if (s.stage !== 'playing') return;
  const c = ensureCommunity(s), now = clock(s.time), voices = {say: api.say, note: fieldNote};
  departuresStep(s, c, voices);
  wellbeingStep(s, defs, voices);
  farmsStep(s, api.say);
  // The seed bank's morning call: packets change hands when Cida reaches the seed house.
  for (const v of c.visits) if (!v.done && s.time >= v.at) { v.done = true; api.visit?.(s, v); }
  if (c.visits.some(v => s.time >= v.at + VISIT_STAY)) c.visits = c.visits.filter(v => s.time < v.at + VISIT_STAY);
  if (c.roda && weekend(now.absoluteDay) && now.absoluteDay % 7 === 6 && c.lastRodaDay !== now.absoluteDay && now.hour >= EVENT_KINDS.roda.from && now.hour < EVENT_KINDS.roda.to &&
      !c.events.some(e => e.phase === 'running')) {
    const place = eventSites(s, 'festa', defs)[0];
    c.lastRodaDay = now.absoluteDay;
    if (place) { c.lastMeetingDay = now.absoluteDay; c.events.push({id: c.nextId++, kind: 'roda', site: place.id, day: now.absoluteDay, guests: 0, phase: 'planned'}); }
  }
  // Anything new for the group to decide brings everyone together that evening.
  // Sunday's roda hears it instead when there is one.
  if (agendaTonight(s) && c.lastMeetingDay !== now.absoluteDay && now.hour >= EVENT_KINDS.meeting.from && now.hour < EVENT_KINDS.meeting.from + .25 &&
      !c.events.some(e => e.phase === 'running' || e.kind === 'roda')) {
    const place = eventSites(s, 'festa', defs)[0], camp = api.camp?.();
    c.lastMeetingDay = now.absoluteDay;
    if (place || camp) c.events.push({id: c.nextId++, kind: 'meeting', site: place ? place.id : 0, ...(place ? {} : {at: {x: camp.x, z: camp.z}}), day: now.absoluteDay, guests: 0, phase: 'planned'});
  }
  for (const e of c.events) {
    const rule = EVENT_KINDS[e.kind];
    if (e.phase === 'planned') {
      if (now.absoluteDay > e.day || (now.absoluteDay === e.day && now.hour >= rule.to)) { e.phase = 'done'; fieldNote(s,'gathering',rule.name+' missed.'); recordEvent(c, e, `${rule.name} missed.`); }
      else if (now.absoluteDay === e.day && now.hour >= rule.from) start(s, e, defs, api.say);
    }
    if (e.phase !== 'running') continue;
    if (e.kind === 'mutirao') {
      const place = s.projects.find(p => p.id === e.site), total = place && defs[place.key]?.work;
      // Neighbours stop short of the last touches: the friends finish their own building.
      if (place && api.ready(place) && place.work < total * .97) {
        const add = Math.min(total * .97 - place.work, dt * e.here * HELPER_PACE * (s.rain ? RAIN_PACE : 1));
        place.work += add; e.worked += add;
        if (s.rain) e.wet = (e.wet || 0) + dt;
      }
    }
    if (rule.lunch !== undefined && e.fed === undefined && now.hour >= rule.lunch) {
      if(e.kind==='mutirao'&&!e.worked){e.until=s.time;e.fed=0;e.here=0;}
      else e.fed = feed(s, e.here);
      if (e.kind === 'mutirao' && e.fed < e.here) { e.unfed = e.here - e.fed; e.here = e.fed; api.say(s, `There was lunch for only ${e.fed} of the neighbours. ${e.unfed} went home.`); }
    }
    if (s.time >= e.until) finish(s, e, defs, api.say);
  }
  if (c.events.some(e => e.phase === 'done')) c.events = c.events.filter(e => e.phase !== 'done');
  rodaStep(s, c, voices);
}
export function validCommunity(s, defs) {
  const c = s.community;
  if (c === undefined) return true;
  if (!c || c.version !== 2 ||
      typeof c.roda !== 'boolean' || !Number.isInteger(c.nextId) || c.nextId < 1 || !Array.isArray(c.events) || c.events.length > 40 || !Array.isArray(c.history) || c.history.length > HISTORY_LIMIT) return false;
  if (['lastCourseDay', 'lastFestaDay', 'lastGuestFestaDay', 'lastRodaDay', 'coursesHeld'].some(k => c[k] !== undefined && !Number.isInteger(c[k]))) return false;
  if (!c.history.every(h => h && EVENT_KINDS[h.kind] && Number.isInteger(h.day) && typeof h.text === 'string' && h.text.length <= 900)) return false;
  if (c.minutes !== undefined && !(c.minutes && Number.isInteger(c.minutes.day) && Array.isArray(c.minutes.present) && Array.isArray(c.minutes.said) &&
      c.minutes.said.every(v => v && s.people.some(r => r.id === v.id) && typeof v.text === 'string' && v.text.length <= 300))) return false;
  if (!validWellbeing(s) || !validRoda(s) || !validFarms(s)) return false;
  if (!s.people.every(r => r.favourBooked === undefined || !!FARMS[r.favourBooked])) return false;
  return c.events.every(e => e && EVENT_KINDS[e.kind] && Number.isInteger(e.id) && e.id > 0 && e.id < c.nextId && Number.isInteger(e.day) && e.day >= 0 &&
    Number.isInteger(e.guests) && e.guests >= 0 && e.guests <= 14 &&
    (e.farms === undefined ? !e.guests : e.farms && typeof e.farms === 'object' && ['mutirao', 'festa'].includes(e.kind) && headcount(e.farms) === e.guests &&
      Object.entries(e.farms).every(([id, n]) => FARMS[id] && Number.isInteger(n) && n >= 0 && n <= FARMS[id].household)) && ['planned', 'running'].includes(e.phase) && (s.projects.some(p => p.id === e.site && defs[p.key]) || e.kind === 'meeting' && e.at && Number.isFinite(e.at.x) && Number.isFinite(e.at.z)) &&
    (e.kind !== 'course' || s.people.some(r => r.id === e.teacher)) &&
    (e.phase !== 'running' || (Number.isFinite(e.until) && e.until <= s.time + DAY && e.centre && ['x', 'z', 'radius'].every(k => Number.isFinite(e.centre[k])))) &&
    (e.present === undefined || (e.present && typeof e.present === 'object' && !Array.isArray(e.present) &&
      Object.entries(e.present).every(([id,time]) => s.people.some(r => r.id === id) && Number.isFinite(time) && time >= 0))) &&
    (e.friendsFed === undefined || (Number.isInteger(e.friendsFed) && e.friendsFed >= 0 && e.friendsFed <= Object.keys(e.present || {}).length)) &&
    ['here', 'fed', 'unfed', 'worked', 'taught', 'wet'].every(k => e[k] === undefined || (Number.isFinite(e[k]) && e[k] >= 0)));
}
