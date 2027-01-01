import {familyLetter,withThem} from './family-ui.js';
import {grownUps,partyBeds,townWorker} from './family.js';
import {platesADay} from './family.js';
import {renderCommons} from './commons-ui.js';
import {whenHeard} from './commons.js';
import {portrait} from './roda-display.js';
import {MOVING_DAYS,applicants,welcomeHomes,welcomeResident,deferArrival,setGuestPlace} from './simulation.js';
import {MEAL_PLANS,NIGHTLY,ARRIVE,LEAVE,bookingOdds,guestBeds,guestPlaces,guestStatus,isTent,openPlaces,openingError,rating,stayedOn,weekendPrice} from './guest-stays.js';
import {CAST,names,connections} from '../residents/roster.js';
import {newcomers} from '../residents/newcomers.js';
import {PROFILES} from './resident-personality.js';
import {choicesFor, choiceLabel, choose} from './roda-choices.js';
import {lookAround} from './newcomer-visit.js';
import {leftBefore} from './departures.js';
import {villageMood} from './wellbeing.js';
import {illustrate} from './ui-art.js';
import {DAY} from './weather.js';
import {pageSections} from './almanac-sections.js';
import {brl} from './money.js';
import {projectLabel} from './project-names.js';
import {foodReserve} from './food-storage.js';
import {
  ensureCommunity, planEvent, planError, cancelEvent, eventSites, eventDays, bookFavour, cancelFavour, favourError,
  FESTA_PLACES_TEXT, weeklyLetters, dayName, clock, mutiraoShare, HELPER_PACE, EVENT_KINDS, COURSES, COURSE_FEE, COURSE_FEE_NO_LUNCH, COURSE_SEATS, FESTA_WOOD,
} from './village-life.js';

import {FARMS, FARM_IDS, farmOf, busyWith, handsFor, helpers, headcount, guestsFrom, farmNames, daysOwed, daysOwedToVillage} from './neighbours.js';

// The Neighbours screen: what is coming up, what the village owes, and the
// three things the friends can call. Every figure comes from village-life.js.
const el = (tag, text, parent, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  parent?.append(node);
  return node;
};
const dayText = (s, day) => {
  const ahead = day - clock(s.time).absoluteDay;
  return `${dayName(day)}${ahead === 0 ? ', today' : ahead === 1 ? ', tomorrow' : `, in ${ahead} days`}`;
};
const hours = kind => `${String(EVENT_KINDS[kind].from).padStart(2, '0')}:00–${Math.floor(EVENT_KINDS[kind].to)}:${EVENT_KINDS[kind].to % 1 ? '30' : '00'}`;
const choices = new Map();
// Someone who moved away and writes again, told from their own profile.
const returning = id => ({origin: 'Lived here before', role: PROFILES[id].role, course: COURSES[id], wish: PROFILES[id].desire, letter: ''});
export function openFestaPlanner(site,open,eventId){
  choices.set('festa-site',site);
  open('neighbours',{section:'festa'});
  const target=document.querySelector(eventId?`[data-booking="${eventId}"]`:'[data-neighbour="festa-site"]');
  target?.scrollIntoView({block:'center'});
  target?.focus({preventScroll:true});
}

export function neighbourStats(s) {
  const c = ensureCommunity(s);
  return [['Days of work you owe', daysOwed(s)], ['Days owed to you', daysOwedToVillage(s)], ['Planned', c.events.filter(e => e.phase === 'planned' && e.kind !== 'roda').length]];
}
import {followFood,suggestion,acknowledge} from './village-progress.js';
export function renderNeighbours(s, screen, defs, {notify, refresh, say, open, ready = () => true}) {
  const c = ensureCommunity(s), focused = document.activeElement?.dataset?.neighbour;
  screen.replaceChildren();
  const again = () => {
    const before=screen.firstElementChild;
    refresh();
    if(screen.firstElementChild===before)renderNeighbours(s,screen,defs,{notify,refresh,say,open,ready});
  };
  const card = (title, hint = '') => { const section = el('section', undefined, screen, 'day-shift neighbour-card'); el('h3', title, section).dataset.hint = hint; return section; };
  const picker = (parent, label, key, options) => {
    const wrap = el('label', label, parent), select = el('select', undefined, wrap);
    select.dataset.neighbour = key;
    for (const [value, text] of options) select.add(new Option(text, value));
    if (options.some(([value]) => String(value) === String(choices.get(key)))) select.value = choices.get(key);
    else if (options.length) choices.set(key, options[0][0]);
    select.onchange = () => { choices.set(key, select.value); again(); };
    return select;
  };
  const call = (parent, key, label, kind, options) => {
    const error = planError(s, kind, options, defs), button = el('button', label, parent);
    button.type = 'button'; button.dataset.neighbour = key; button.disabled = !!error;
    if (error) el('p', error, parent, 'neighbour-blocked');
    button.onclick = () => {
      const failed = planEvent(s, kind, options, defs);
      if(!failed&&kind==='festa')acknowledge(s,suggestion(s));
      notify(failed || `${EVENT_KINDS[kind].name} set for ${dayText(s, options.day)}.`);
      again();
    };
  };
  const siteOptions = kind => eventSites(s, kind, defs).map(p => [p.id, kind === 'mutirao' ? `${projectLabel(p, defs)} · ${Math.floor(p.work / defs[p.key].work * 100)}% built` : projectLabel(p, defs)]);
  const dayOptions = kind => eventDays(s, kind).map(day => [day, dayText(s, day)]);
  const meals = foodReserve(s), unlimited = s.mode === 'sandbox';

  // Which farms to ask, kept between redraws. Everyone is asked until the player says otherwise.
  const farmPicker = (parent, key, label, line) => {
    const chosen = choices.get(key) || new Set(FARM_IDS), box = el('fieldset', undefined, parent, 'farm-picker');
    choices.set(key, chosen);
    el('legend', label, box);
    for (const id of FARM_IDS) {
      const {text, off} = line(id), row = el('label', undefined, box), tick = el('input', undefined, row);
      tick.type = 'checkbox'; tick.dataset.neighbour = `${key}-${id}`; tick.disabled = !!off; tick.checked = !off && chosen.has(id);
      row.append(` ${FARMS[id].name} · ${text}`);
      tick.onchange = () => { tick.checked ? chosen.add(id) : chosen.delete(id); again(); };
    }
    return FARM_IDS.filter(id => chosen.has(id));
  };
  const balance = id => {
    const owed = farmOf(s, id).owed;
    return owed > 0 ? `You owe them ${owed === 1 ? 'a day' : owed + ' days'} of work` : owed < 0 ? `They owe you ${owed === -1 ? 'a day' : -owed + ' days'} of work` : 'Nothing owed either way';
  };

  const farms = card('The farms along the road', 'neighbours');
  farms.classList.add('neighbour-farms');
  const day = clock(s.time).absoluteDay;
  for (const id of FARM_IDS) {
    const farm = FARMS[id], f = farmOf(s, id), busy = busyWith(id, day), row = el('article', undefined, farms, 'neighbour-farm');
    row.dataset.farm = id;
    el('strong', farm.name, row);
    el('p', `${farm.people} · ${farm.keeps} · ${farm.walk} minutes on foot`, row);
    el('p', balance(id) + (f.letDown ? ' · They will not lend hands until it is returned' : '') + '.', row, f.owed > 0 ? 'farm-owed' : undefined);
    if (f.ask) el('p', `They are ${f.ask.why} until Day ${f.ask.until + 1} and ask for ${f.ask.days === 1 ? 'a day' : f.ask.days + ' days'} of work${f.ask.owed ? ' from what you owe' : '. They would owe you for it'}.`, row, 'farm-ask');
    else if (busy) el('p', `They are ${busy.what} until Day ${busy.until + 1}.`, row);
    if (f.log[0]) el('p', `Day ${f.log[0].day + 1} · ${f.log[0].text}`, row, 'farm-memory');
    const going = s.people.filter(r => r.favourBooked === id || r.outsideWork?.farm === id);
    if (going.length) el('p', `${going.map(r => r.name).join(' and ')} ${going.some(r => r.outsideWork) ? (going.length === 1 ? 'is' : 'are') + ' there today or on the way' : (going.length === 1 ? 'is' : 'are') + ' booked to go'}.`, row);
    for (const r of going.filter(r => r.favourBooked)) {
      const cancel = el('button', `Keep ${r.name} here`, row); cancel.type = 'button'; cancel.dataset.neighbour = `keep-${r.id}`;
      cancel.onclick = () => { if (cancelFavour(s, r)) notify(`${r.name} stays.`); again(); };
    }
    if (f.owed > 0 || f.ask) {
      const who = picker(row, 'Who goes', 'favour-' + id, s.people.filter(r => townWorker(s, r)).map(r => [r.id, r.name]));
      const resident = s.people.find(r => r.id === who.value), error = favourError(s, resident, id);
      const send = el('button', `Send ${resident.name} for a day`, row); send.type = 'button'; send.dataset.neighbour = 'send-' + id; send.disabled = !!error;
      if (error) el('p', error, row, 'neighbour-blocked');
      send.onclick = () => { if (bookFavour(s, resident, id)) notify(`${resident.name} will walk over the next morning they are rested and free, and be away for a working day, unpaid.`); again(); };
    }
  }

  const coming = card('Coming up');
  coming.classList.add('neighbour-summary');
  const planned = c.events.filter(e => !['roda','meeting'].includes(e.kind) || e.phase === 'running');
  if (!planned.length) coming.querySelector('h3').textContent='No upcoming events';
  for (const e of planned) {
    const place = s.projects.find(p => p.id === e.site), row = el('p', undefined, coming);
    row.dataset.booking=e.id;
    row.tabIndex=-1;
    const who = e.kind === 'course' ? `${s.people.find(r => r.id === e.teacher)?.name} teaches ${COURSES[e.teacher].toLowerCase()}` : e.guests ? `${e.guests === 1 ? '1 neighbour' : e.guests + ' neighbours'} from ${farmNames(e.farms)}` : 'friends only';
    el('strong', `${EVENT_KINDS[e.kind].name} · ${e.phase === 'running' ? 'happening now' : `${dayText(s, e.day)}, ${hours(e.kind)}`}`, row);
    row.append(` · ${place ? projectLabel(place, defs) : e.at ? 'Camp' : 'place removed'} · ${who}`);
    if (e.phase === 'planned') {
      const cancel = el('button', 'Call it off', coming); cancel.type = 'button'; cancel.dataset.neighbour = `cancel-${e.id}`;
      cancel.onclick = () => { cancelEvent(s, e.id, say); again(); };
    }
  }

  const mutirao = card('Call a mutirão', 'mutirao');
  el('p', `Weekend · ${hours('mutirao')} · Neighbours help with one building. Have its materials on site and lunch at noon. Every person who comes is a day of work to return to their farm.`, mutirao);
  if (!siteOptions('mutirao').length) el('p', 'There is no building under construction to work on.', mutirao, 'neighbour-blocked');
  else {
    const site = picker(mutirao, 'Building', 'mutirao-site', siteOptions('mutirao')), day = picker(mutirao, 'Day', 'mutirao-day', dayOptions('mutirao'));
    const booked = id => c.events.filter(e => e.kind === 'mutirao' && e.phase === 'planned').reduce((n, e) => n + (e.farms?.[id] || 0), 0);
    const asked = farmPicker(mutirao, 'mutirao-farm', 'Farms to ask', id => {
      const {hands, why} = handsFor(s, id, Number(day.value), booked(id));
      return hands ? {text: `${hands === 1 ? '1 person' : hands + ' people'} can come · ${balance(id).toLowerCase()}`} : {text: why, off: true};
    }).filter(id => handsFor(s, id, Number(day.value), booked(id)).hands);
    const arriving = headcount(helpers(s, Number(day.value), {farms: asked}, c.events.filter(e => e.kind === 'mutirao' && e.phase === 'planned'))), count = {value: arriving};
    el('p', !arriving ? 'Nobody is asked yet.' : unlimited ? 'Sandbox stores always have lunch for them.' : `Lunch for ${arriving}: ${meals} portions of food in stores now. You will owe ${arriving} days of work.`, mutirao);
    const chosen = s.projects.find(p => p.id === Number(site.value)), share = mutiraoShare(chosen, Number(count.value), defs);
    if (arriving) el('p', `${count.value} neighbours for a dry day would add about ${share < .005 ? 'less than 1' : Math.round(share * 100)}% of this building. Each works at ${Math.round(HELPER_PACE * 100)}% of a resident’s pace, half that in rain, and they leave the last touches to the friends.`, mutirao);
    if (!ready(chosen)) el('p','Still waiting for materials. They must arrive before the work party can begin.',mutirao,'neighbour-blocked');
    call(mutirao, 'mutirao-call', 'Call the mutirão', 'mutirao', {site: Number(site.value), day: Number(day.value), farms: asked});
  }

  const course = card('Offer a weekend course', 'course');
  el('p', `Weekend · ${hours('course')} · One resident teaches instead of working that day. Up to ${COURSE_SEATS} visitors pay ${brl(COURSE_FEE)} each with lunch or ${brl(COURSE_FEE_NO_LUNCH)} without. Word of a good class brings more people to the next. The region fills one course every two weeks.`, course);
  if (!siteOptions('course').length) el('p', 'A course needs a finished outdoor classroom or community hall.', course, 'neighbour-blocked');
  else {
    const site = picker(course, 'Place', 'course-site', siteOptions('course')), day = picker(course, 'Day', 'course-day', dayOptions('course'));
    const teacher = picker(course, 'Teacher', 'course-teacher', grownUps(s).map(r => [r.id, `${r.name} · ${COURSES[r.id]}`]));
    call(course, 'course-call', 'Announce the course', 'course', {site: Number(site.value), day: Number(day.value), teacher: teacher.value});
  }

  const festa = card('Hold a festa', 'festa');
  el('p', `Evening · ${hours('festa')} · Residents eat on arrival. Neighbours eat at 18:00. Allow one portion each and ${FESTA_WOOD} pieces of timber for the bonfire.`, festa);
  const hosting=el('details',undefined,festa);
  el('summary','Dancing, rainy days and festa junina',hosting);
  el('p','The gazebo and courtyard host dancing. Only the gazebo and community hall keep full attendance in rain. Elsewhere half the guests stay home. In June, add 4 kg of sweet corn for festa junina.',hosting);
  if (!siteOptions('festa').length) el('p', FESTA_PLACES_TEXT, festa, 'neighbour-blocked');
  else {
    const site = picker(festa, 'Place', 'festa-site', siteOptions('festa')), day = picker(festa, 'Day', 'festa-day', dayOptions('festa'));
    const invited = farmPicker(festa, 'festa-farm', 'Farms to invite', id => {
      const busy = busyWith(id, Number(day.value));
      return busy ? {text: `They are ${busy.what} and will stay home`, off: true} : {text: `${FARMS[id].household} people`};
    });
    const count = {value: headcount(guestsFrom(s, Number(day.value), invited))};
    el('p', unlimited ? 'Sandbox stores always have food for everyone.' : `Allow up to ${s.people.length + Number(count.value)} portions. You have ${meals} in stores.`, festa);
    const host=s.commons?picker(festa,'Host','festa-host',grownUps(s).filter(r=>!r.farewell&&!r.wellbeing?.ill).map(r=>[r.id,r.name])):null;
    call(festa, 'festa-call', 'Set the festa', 'festa', {site: Number(site.value), day: Number(day.value), farms: invited,host:host?.value});
  }

  const stays = card('Guests for the weekend', 'guests');
  const clockText = h => `${String(h).padStart(2, '0')}:00`, stars = rating(s), hosts = openPlaces(s, defs);
  el('p', `Friday ${clockText(ARRIVE.hour)} to Sunday ${clockText(LEAVE.hour)} · Guests sleep in a home or canvas tent that nobody lives in. Each pays ${brl(NIGHTLY.home)} a night in a home or ${brl(NIGHTLY.tent)} in a tent, plus the meals you serve.`, stays);
  const chance = Math.round(bookingOdds(s, Math.max(0, hosts.filter(p => p.lodging.open).length - 1)) * 100);
  el('p', `${stars === null ? 'No reviews yet' : `${stars.toFixed(1)} of 5 stars from ${s.lodging.reviews.length} review${s.lodging.reviews.length === 1 ? '' : 's'}`} · About ${chance} weekends in 100 get booked${hosts.length > 1 ? ' for the last place you opened' : ''}.`, stays);
  const mealOptions = Object.entries(MEAL_PLANS).map(([id, plan]) => [id, plan.name]);
  for (const p of hosts) {
    const box = el('div', undefined, stays, 'roda-booking guest-place'), message = el('div', undefined, box), status = guestStatus(s, p);
    el('strong', `${projectLabel(p, defs)} · ${status.state}`, message);
    el('p', status.reason, message);
    if (!p.lodging.open) { el('p', 'It goes back to the residents when these guests have left.', message); continue; }
    const key = 'guest-meals-' + p.id;
    choices.set(key, p.lodging.meals);
    const plan = picker(box, p.lodging.stay ? 'Meals for the next booking' : 'Meals', key, mealOptions);
    plan.onchange = () => { choices.set(key, plan.value); notify(setGuestPlace(s, p.id, plan.value) || 'Meals updated for new bookings.'); again(); };
    const stop = el('button', 'Stop taking guests', box);
    stop.type = 'button'; stop.dataset.neighbour = 'cancel-guests-' + p.id;
    stop.onclick = () => { notify(setGuestPlace(s, p.id, null) || (p.lodging ? 'No new bookings. The guests who booked will still come.' : 'This place is for residents again.')); again(); };
  }
  const spare = guestPlaces(s, defs).filter(p => !p.lodging), spareNow = spare.filter(p => !openingError(s, p, defs));
  if (!spareNow.length) el('p', !spare.length && hosts.length ? 'Every spare place is open to guests.' : `You need a finished home or canvas tent that nobody lives in.${spare.length ? ' ' + projectLabel(spare[0], defs) + ': ' + openingError(s, spare[0], defs) : ''}`, stays, 'neighbour-blocked');
  else {
    const place = picker(stays, 'Place', 'guest-place', spareNow.map(p => [p.id, `${projectLabel(p, defs)} · ${guestBeds(p, defs)} beds${isTent(p) ? ' · tent' : ''}`]));
    const plan = picker(stays, 'Meals', 'guest-meals', mealOptions), chosen = spareNow.find(p => p.id === Number(place.value));
    if (!unlimited) el('p', `A full weekend pays up to ${brl(weekendPrice(chosen, guestBeds(chosen, defs), plan.value))}. Residents cannot sleep there while it is open to guests.`, stays);
    const start = el('button', 'Open to guests', stays);
    start.type = 'button'; start.dataset.neighbour = 'guests-open';
    start.onclick = () => { notify(setGuestPlace(s, chosen.id, plan.value) || `${projectLabel(chosen, defs)} is open to guests. A resident will make up the beds.`); again(); };
  }
  if (s.lodging?.reviews.length) {
    const said = el('details', undefined, stays);
    el('summary', 'What guests wrote', said);
    for (const r of s.lodging.reviews.slice(0, 5)) el('p', `Day ${r.day + 1} · ${r.by}, ${r.place} · ${r.stars} of 5 · “${r.text}”`, said);
  }

  const weekly=card('The weekly roda','roda');
  weekly.classList.add('roda-weekly');
  const top=el('div',undefined,weekly,'roda-bar');
  top.append(weekly.querySelector('h3'));
  el('span','Sunday · 18:00',top);
  const roda=renderCommons(s,weekly,again,notify);
  function reply(key,label,action){
    const button=el('button',label,roda);
    button.type='button';
    button.dataset.neighbour=key;
    button.onclick=()=>{action();again();};
  }
  if(c.agenda?.length)el('h4','What residents raised',roda);
  if(!c.agenda?.length&&!c.minutes&&!s.commons?.queue.length)
    el('p','Friends who are free meet at a gathering place on Sundays. Answer their concerns before someone decides to leave.',roda,'roda-caption');
  const toggle = el('button', `Weekly roda: ${c.roda ? 'on' : 'off'}`, top); toggle.type = 'button'; toggle.dataset.neighbour = 'roda'; toggle.setAttribute('aria-pressed', String(c.roda));
  toggle.onclick = () => { c.roda = !c.roda; again(); };
  for (const item of c.agenda || []) {
    const who = s.people.find(r => r.id === item.speaker), others = item.backers.map(id=>names[id]).filter(Boolean);
    const box = el('article', undefined, roda, 'roda-question');
    if(!who)continue;
    const speaker=el('div',undefined,box,'roda-voice');
    portrait(speaker,who.id);
    const copy=el('div',undefined,speaker);
    el('strong', who.name + (others.length ? ' · with ' + (others.length > 3 ? others.length + ' others' : others.join(', ')) : ''), copy);
    el('p', '“' + item.text + '”', copy);
    if (item.choice) { el('p', 'Agreed · ' + choiceLabel(item.choice), box); continue; }
    const options=el('div',undefined,box,'roda-remedies');
    for (const option of choicesFor(s, item, defs)) {
      const entry=el('div',undefined,options);
      const button = el('button', option.label, entry);
      button.type = 'button'; button.dataset.neighbour = `roda-${item.topic}-${option.id}`; button.disabled = !!option.error;
      el('p', option.error || option.effect, entry, option.error ? 'neighbour-blocked' : undefined);
      button.onclick = () => { notify(choose(s, item, option.id, defs) || (option.id === 'leave' ? 'Left for another week.' : `Agreed: ${option.label.toLowerCase()}.`)); again(); };
    }
  }
  for (const a of c.agreements || []) {
    const left = Math.max(1, Math.ceil((a.until - s.time) / DAY));
    el('p', `${a.promise ? '' : 'In force · '}${choiceLabel(a.choice)} · ${left} day${left === 1 ? '' : 's'} left`, roda);
  }
  if (c.minutes) {
    el('strong', `Last roda · ${c.minutes.present.length} present`, roda);
    if (!c.minutes.said.length) el('p', 'Nobody had a worry to raise.', roda);
    for(const line of c.minutes.followUp||[]){
      const who=s.people.find(r=>r.id===line.id);
      if(!who)continue;
      el('p',(line.open?'Still open':'No longer raised')+' · '+who.name+' · '+line.text,roda);
    }
    for(const line of c.minutes.said){
      if(c.agenda?.some(item=>item.topic===line.topic))continue;
      const who=s.people.find(r=>r.id===line.id);
      if(!who)continue;
      el('p',who.name+' · “'+line.text+'”',roda);
      const [view,label]=line.topic==='food'?['food','Check food reserves']:
        line.topic==='diet'?['food','See what people eat']:
        ['water','wash'].includes(line.topic)?['water','Review water and sanitation']:
        line.topic==='rest'?['finances','Review work schedules']:['directory','Find leisure spaces'];
      if(line.topic==='food'&&!s.fieldNotes?.concern)
        reply('follow-food','Check tomorrow’s pantry together',()=>followFood(s,line.id));
      if(open)el('button',label,roda).onclick=()=>open(view);
    }
  }

  const j=s.fieldNotes, concern=j?.concern;
  if(concern){
    const who=s.people.find(r=>r.id===concern.speaker);
    el('p',(who?.name||names[concern.speaker])+(concern.met!==undefined?' · On Day '+(concern.met+1)+' we had enough in store for a day. How are things now?':' · Let’s check at midnight for three portions per person.'),roda);
    if(concern.met===undefined){
      const latest=j.days.at(-1);
      if(latest&&concern.review!==undefined)el('p','Last midnight · '+latest.food+' portions for '+latest.people+' people. Today’s estimate is '+platesADay(s)+'.',roda);
    }
    reply('close-food','Close this conversation',()=>{delete j.concern;});
  }
  const offer=suggestion(s);
  if(offer){
    const speaker=s.people.find(r=>r.id===offer.speaker);
    const lines={
      pantry:'I’ve been thinking about what we said at the roda. Could we share a meal when there’s enough?',
      orchard:'There’s been fruit from the orchard in our stores. I’d like to sit down with everyone sometime.',
      welcome:'I’m getting to know my way around. Could we bring everyone together one evening?'
    };
    el('p',speaker.name+' · “'+lines[offer.id]+'”',roda);
    const booked=c.events.some(e=>e.kind==='festa'&&e.phase!=='done');
    el('p',booked?'There’s already a festa on the calendar.':!siteOptions('festa').length?FESTA_PLACES_TEXT:
      !unlimited&&meals<s.people.length?'There isn’t enough for everyone in stores. Check Food before inviting guests.':
      'Allow one portion per person. Attendance depends on who is free.',roda);
    if(!booked)el('button','Consider a festa',roda).onclick=()=>{
      screen.querySelector('[data-page-section="festa"]')?.click();
      festa.scrollIntoView({block:'center'});
      (festa.querySelector('select')||screen.querySelector('[data-page-section="festa"]'))?.focus({preventScroll:true});
    };
    reply('leave-offer','Leave it there',()=>acknowledge(s,offer));
  }
  const invite=card('Welcome a neighbour', 'invitations');
  const pool=applicants(s);
  const full=CAST.every(id=>s.people.some(r=>r.id===id));
  el('p',s.people.filter(r=>CAST.includes(r.id)).length+' / '+CAST.length+' residents'+(s.people.some(r=>!CAST.includes(r.id))?' and '+s.people.filter(r=>!CAST.includes(r.id)).length+' of their family':'')+' · '+(full?'All residents have joined.':
    unlimited?'Invite anyone with a free bed.':'Up to '+weeklyLetters(s)+(weeklyLetters(s)===1?' letter arrives':' letters arrive')+' each Monday. A festa with neighbours or a course in the last month brings one more each. They look around before accepting and move in '+(s.commons?'at least ':'')+MOVING_DAYS+' days later. Village mood is '+Math.round(villageMood(s))+' of 100.'),invite);
  const reviewButton=parent=>{
    const b=el('button','See what the village is deciding',parent);
    b.type='button';
    b.onclick=()=>{
      screen.querySelector('[data-page-section=roda]').click();
      screen.querySelector('[data-roda-tab=meeting]')?.click();
      screen.querySelector('[data-proposal],.community-agreement select')?.focus();
    };
  };
  for(const a of c.arrivals||[]){
    const booking=el('div',undefined,invite,'roda-booking');
    const message=el('div',undefined,booking);
    el('strong',names[a.id]+' is moving in on Day '+(a.day+1)+(partyBeds(s,a.id)>1?' with '+withThem(s,a.id)+'. '+partyBeds(s,a.id)+' beds are kept for them.':(withThem(s,a.id)?' with '+withThem(s,a.id):'')+'. A bed is kept for them.'),message);
    if(a.reason)el('p',a.reason,message,'roda-warning');
    if(s.commons){
      if(s.commons.queue.some(p=>p.type==='delay'&&p.args[0]===a.id))reviewButton(booking);
      else{
        const delay=el('button','Propose a week later',booking);
        delay.type='button';
        delay.onclick=()=>{notify(deferArrival(s,a.id));again();};
      }
    }
  }
  if(s.commons?.queue.some(p=>p.type==='welcome')){
    const box=el('div',undefined,invite,'roda-booking');
    const pending=s.commons.queue.filter(p=>p.type==='welcome');
    el('p','For the village to decide · '+pending.map(p=>names[p.args[0]]).join(', ')+'. '+whenHeard(s)+'. No beds reserved yet.',box);
    reviewButton(box);
  }
  if(!pool.length&&!full)el('p','You’ve welcomed everyone who wrote this week.',invite);
  if(pool.length){
    const id=picker(invite,'Letters','candidate',pool.map(id=>[id,names[id]+' · '+(newcomers[id]??PROFILES[id]).role])).value;
    const person=newcomers[id]??returning(id),letter=el('article',undefined,invite,'application-letter');
    const portrait=el('img',undefined,letter);
    portrait.width=120;portrait.height=90;
    illustrate(portrait,id);
    el('strong',names[id]+' · '+person.origin,letter);
    const stayed=stayedOn(s,id);
    el('p','“'+(stayed!==undefined?'I spent a weekend with you and went home on Day '+(stayed+1)+'. I keep thinking about it. Could I come and live there?':leftBefore(s,id)?'I’ve missed you all. If things are better, I’d like to come home.':person.letter)+'”',letter);
    const family=familyLetter(s,id);
    if(family)el('p',family,letter,'letter-family').dataset.hint='families';
    el('p',person.role+' · '+person.course,letter);
    el('p','My hope · '+person.wish,letter);
    for(const [a,b,text] of connections){
      const friend=a===id?b:b===id?a:null;
      if(friend&&s.people.some(p=>p.id===friend))el('p','I know '+names[friend]+'. '+text,letter);
    }
    const homes=welcomeHomes(s,id);
    const delay=s.commons?Number(picker(invite,'Time after acceptance','arrival-'+id,[0,7,14,28].map(n=>[n,(MOVING_DAYS+n)+' days'])).value):0;
    const visit=lookAround(s,id,delay);
    if(visit.checks.length){
      const visitCard=el('div',undefined,invite,'roda-visit');
      el('strong',visit.blockers.length?names[id]+' would not move in yet':names[id]+' likes what they see',visitCard);
      for(const check of visit.checks)el('p',(check.ok?'✓ ':'✗ ')+check.text,visitCard,check.ok?undefined:'neighbour-blocked');
    }
    if(!homes.length)el('p','Open a reachable home with '+(partyBeds(s,id)>1?partyBeds(s,id)+' spare beds':'a spare bed')+' to invite '+names[id]+'.',invite,'neighbour-blocked');
    else{
      const bed=picker(invite,'Choose a bed · friends and similar bedtimes first','bed-'+id,
        homes.map(({home,mates,free},i)=>[home.id,(i?'':'Suggested · ')+projectLabel(home,defs)+' · '+free+' free'+
          (mates.length?' · with '+mates.map(m=>m.name).join(', '):'')]));
      if(s.commons)el('p','Welcoming someone sends a proposal to the roda. A bed is reserved only after acceptance.',invite);
      const accept=el('button','Welcome '+names[id],invite);
      accept.type='button';accept.dataset.neighbour='welcome';accept.disabled=visit.blockers.length>0||!!s.commons?.queue.some(p=>p.type==='welcome'&&p.args[0]===id);
      accept.onclick=()=>{
        const error=welcomeResident(s,id,Number(bed.value),delay);
        notify(error||(unlimited?names[id]+' has joined the village.':names[id]+' accepted and will move in about a month from now.'));
        again();
      };
    }
  }
  // Keep the village-wide calendar after the active activity, so its
  // controls remain visible on a short desktop display.
  screen.append(coming);
  if(!screen.dataset.section&&(s.foundingPending||s.commons?.queue.length))screen.dataset.section='roda';
  pageSections(screen,'Community activities',[
    ['farms','The farms',farms],['mutirao','Mutirão',mutirao],['course','Weekend course',course],
    ['festa','Festa',festa],['guests','Weekend guests',stays],['roda','Weekly roda',weekly],['invite','Invitations',invite]
  ]);
  const navHeight=screen.querySelector('.almanac-sections').offsetHeight;
  if(navHeight)weekly.style.setProperty('--roda-offset',navHeight+'px');
  if (c.history.length) {
    el('h3', 'Lately', screen);
    for (const entry of c.history.slice(0, 6)) el('p', `${dayName(entry.day)} · ${entry.text}`, screen);
  }
  if (focused) {
    const target=screen.querySelector(`[data-neighbour="${focused}"]`);
    (target && !target.disabled ? target : screen.querySelector('[data-page-section][aria-pressed=true]'))?.focus({preventScroll:true});
  }
}
