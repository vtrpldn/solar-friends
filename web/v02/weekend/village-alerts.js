// A condition can last hours. Read the current problem, independently of the
// action log and without running a planner or modifying the save.
import {onFoot} from './resident-control.js';
import {PROJECTS, PROCESSES, MATERIALS, storageCapacity, storedMaterials} from './simulation.js';
import {powerShortages,waterReserve, basicNeeds, waitingForSanitation} from './basic-needs.js';
import {foodReserve} from './food-storage.js';
import {gridDown, outageText} from './grid-outages.js';
import {lightOnly} from './infrastructure.js';
import {lineOffer} from './utility-lines.js';
import {farmAlerts} from './farm-alerts.js';
import {nodeIndex, tendedProjects} from './wild-land.js';
import {wasteWarnings} from './session-ui.js';
import {toiletOpen} from './sanitation.js';
import {spendableMoney} from './procurement-budget.js';
import {savingsLast, weekAhead} from './money-ahead.js';
import {bankLoans, weeklyDue} from './resident-money.js';
import {brl} from './money.js';
import {counted} from './amounts.js';
import {activeTrips, purchaseQuantity} from './trip-state.js';
import {equipmentSummary} from './equipment.js';
import {projectLabel} from './project-names.js';
import {stalledRepairs} from './service-alerts.js';
import {pickupFare} from './physical-trade.js';
import {clock} from './village-life.js';
import {HOUR} from './weather.js';
import {undecided} from './roda-choices.js';
import {ARRIVE, openPlaces} from './guest-stays.js';
import {trackWorks} from './track-works.js';
import {hurtOf, laidUp, needsClinic, unwellText} from './health.js';
import {careText} from './health-ui.js';
import {stuckDecision} from './commons-policy.js';

const names = residents => residents.map(r => r.name).join(', ');

export function storageProblem(s, sites = tendedProjects(s, PROJECTS)) {
  const free = storageCapacity(s) - storedMaterials(s);
  const waiting = activeTrips(s).filter(t => t.spaceNeeded > 0)
    .map(t => ({name: 'car ' + (t.vehicle + 1), spaces: t.spaceNeeded}));
  if (s.delivery?.status === 'Delivery waiting: storage full') {
    const spaces = Math.ceil(purchaseQuantity(s.delivery, MATERIALS) - free);
    if (spaces > 0) waiting.push({name: 'the supplier truck', spaces});
  }
  if (waiting.length) {
    const {name, spaces} = waiting.sort((a, b) => a.spaces - b.spaces)[0];
    return {title: 'Delivery waiting for space', urgent: true,
      detail: 'Free ' + spaces + ' storage space' + (spaces === 1 ? '' : 's') + ' to unload ' + name + '. The cargo is still on board.'};
  }
  const blocked = s.operations?.some(o => !o.done && o.status?.startsWith('Storage full')) ||
    sites.some(p => p.removal?.status?.startsWith('Make storage space'));
  if (blocked || free <= 0) return {title: blocked ? 'Storage is blocking work' : 'Stores are full', urgent: !!blocked,
    detail: 'Use or sell supplies, or build more storage for harvests and deliveries.'};
}

// Early enough for a few more shifts in town to change the outcome.
const WARN_DAYS = 21;
// The week ahead takes a look through every store and bed, and changes slowly: once a game hour is plenty, unless money comes or goes.
const outlooks = new WeakMap();
function daysOfSavings(s) {
  const money = spendableMoney(s);
  let seen = outlooks.get(s);
  if (!seen || seen.money !== money || s.time < seen.time || s.time - seen.time >= HOUR)
    outlooks.set(s, seen = {time: s.time, money, days: savingsLast(weekAhead(s, PROJECTS, PROCESSES, MATERIALS))});
  return seen.days;
}

export function villageAlerts(s, needs) {
  if (s.stage !== 'playing' || s.arrivalAnimating || !s.infrastructure?.nodes) return [];
  const alerts = [];
  // `delay` is how long a problem must last before it is news: long enough for residents to deal
  // with what they always deal with. `keys` name what must last (these people, this site), so that
  // five short waits in a row are not taken for one long one. `brief` marks a passing wait.
  const add = (id, urgent, title, detail, action, screen, options, delay = 0, {keys, brief} = {}) => {
    alerts.push({id, severity: urgent ? 'urgent' : 'warning', title, detail, action, screen, options, delay, ...(keys && {keys}), ...(brief && {brief})});
  };
  const nodes = nodeIndex(s.infrastructure).live;
  const sites = tendedProjects(s, PROJECTS);
  const findSite = id => sites.find(p => p.id === id);
  const label = id => {
    const p = findSite(id);
    return p ? projectLabel(p, PROJECTS, s) : id === 0 ? 'Camp' : 'River';
  };
  const story = s.mode !== 'sandbox';
  // A plan the village is still to talk over needs nothing from the player.
  // Only one it turned down, or could not start, does.
  const stuck=story&&s.commons?.queue.find(p=>stuckDecision(p));
  if(stuck)add('council',false,'The village did not go ahead',stuck.label+' · '+stuck.status,'See why','neighbours',{section:'roda',decision:true});
  if(story&&!s.commons&&s.foundingPending)add('founding',false,'Our agreement','The friends want to settle what they keep back, what needs asking and what they work toward.','Sit down with them','neighbours',{section:'roda'});
  // Residents see to their own hunger and thirst. The one you walk as waits for you.
  const {low, empty, thirsty, litres} = waterReserve(s, nodes);
  if (low || thirsty.length) {
    const problem = empty ? 'No drinking water' : thirsty.length ? 'Residents are thirsty' : 'Low drinking water';
    const amount = empty ? 'Each drink needs 0.5 L in one tank.' : low ? litres.toFixed(1) + ' L left, under six hours at current use.' : '';
    const who = thirsty.length ? names(thirsty) + (thirsty.length === 1 ? ' needs' : ' need') + ' a drink.' : '';
    add('water', empty || thirsty.length, problem, [who, amount,
      low ? 'Carry water to a tank or check the pumps.' : 'Check the path to a stocked tank.'].filter(Boolean).join(' '),
      'Review water', 'water', {filter: low ? 'attention' : 'all'}, low || thirsty.some(onFoot) ? 0 : 60, low ? {} : {keys: thirsty.map(r => r.id)});
  }
  needs ??= basicNeeds(s);
  const status = id => needs.find(n => n.id === id).status;
  if (story && s.people.length) {
    const portions = foodReserve(s);
    const hungry = s.people.filter(r => r.outsideWork?.phase !== 'away' && r.needs?.hunger < 15 && r.needTask?.kind !== 'hunger');
    if (!portions || hungry.length || status('food') === 'watch') {
      const problem = !portions ? 'No ready food' : hungry.length ? 'Residents are hungry' : 'Less than a day of food';
      const amount = portions + ' ready portion' + (portions === 1 ? '' : 's') + '.';
      const hint = hungry.length && portions ? 'Check access to food stores.' : 'Check kitchen supplies, incoming food and the grocery budget in Food.';
      add('food', !portions || hungry.length, problem, (hungry.length ? names(hungry) + (hungry.length === 1 ? ' needs' : ' need') + ' a meal. ' : '') + amount + ' ' + hint,
        'Review food', 'food', undefined, portions && hungry.length && !hungry.some(onFoot) ? 60 : 0, portions && hungry.length ? {keys: hungry.map(r => r.id)} : {});
    }
  }
  // A working camp latrine and residents briefly waiting their turn are normal.
  const service = new Set(s.operations?.filter(o => !o.done && o.water?.service).map(o => o.site));
  const tanks = nodes.filter(n => wasteWarnings(n).length || n.id === 0 && n.capacity[3] && !toiletOpen(n));
  const tank = tanks.find(n => !service.has(n.id));
  const blocked = status('sanitation') === 'alert';
  if (tank || blocked) {
    const waiting = s.people.filter(r => r.outsideWork?.phase !== 'away' && waitingForSanitation(r));
    const site = tank || tanks[0];
    const text = site && (wasteWarnings(site).join(' · ') || 'Latrine needs service');
    const toilet = !waiting.length || waiting.some(r => r.needs.bladder < 30 || r.needs.bowels < 30);
    const automatic = tank && tank.maintainSanitation !== false;
    const hint = tank ? automatic ? 'Residents have not started emptying it. Queue a collection to put it first.' : 'Queue a waste collection.'
      : site ? 'A collection is queued, but nobody has finished it yet.'
      : toilet ? 'Every toilet is taken or out of reach. Another toilet would shorten the queue.'
      : 'Washing takes fresh water at camp or in a building, and room for the greywater.';
    // Emptying a tank is routine: under a minute of simulation, the walk there, and whatever its collector
    // was finishing, or the rest of the night. So is a queue for the latrine after breakfast, which
    // clears within the hour. It becomes news when nobody has it in hand, or when it drags on.
    const delay = tank && !automatic ? 0 : waiting.length ? 1.5 * HOUR : (tank ? 3 : 4) * HOUR;
    const who = waiting.length ? names(waiting) + (waiting.length === 1 ? ' is waiting. ' : ' are waiting. ') : '';
    const title = blocked ? !toilet ? 'Nowhere to wash' : waiting.length ? 'Waiting for a toilet' : 'No toilet in service' : 'Waste tank filling';
    add('sanitation', blocked, title,
      who + (site ? label(site.id) + ' · ' + text + '. ' : '') + hint,
      'Review sanitation', 'water', {siteId: site?.id, filter: site ? 'attention' : 'all'}, delay,
      {keys: waiting.length ? waiting.map(r => 'r' + r.id) : ['site' + site?.id], brief: !site});
  }
  if (status('power') === 'alert') {
    const cut = s.infrastructure.grid.enabled && gridDown(s);
    // A table or a coop beyond the cables is only dark in the evening. Its own panel says so.
    const short = powerShortages(s,nodes).filter(n => cut || !lightOnly(n.kind) || !lineOffer(s, n.id, 'power'));
    const site = short.sort((a,b) => a.power - b.power)[0];
    const apart = site && !cut && !!lineOffer(s, site.id, 'power');
    if (site) add('power', !apart, cut ? 'Power cut' : apart ? 'No power line' : 'Power shortage', label(site.id) + (site.demand>0?' receives '+Math.round((site.power||0)*100)+'% of demand.':' has work waiting for electricity.') + (short.length > 1 ? ' ' + short.length + ' buildings affected.' : '') + (cut ? ' The grid is ' + outageText(s) + '. Mark essentials and keep a battery backup for the next one.' : apart ? ' Run a cable, build generation nearby or switch it off.' : ' Check cables and supply.'),
      'Check power', 'power', {siteId: site.id, filter: 'attention'}, cut ? 0 : apart ? HOUR : 30, {brief: !(site.demand>0)});
  }
  if (story) {
    const storage = storageProblem(s, sites);
    if (storage) add('storage', storage.urgent, storage.title, storage.detail, 'Review stores', 'resources', undefined, storage.urgent ? 60 : HOUR);
    alerts.push(...farmAlerts(s));
    if (spendableMoney(s) === 0)
      add('funds', false, 'No spending money', weeklyDue(s) ? 'Contributions arrive on Sunday. Until then, borrow or sell surplus stock.' : 'Book a town shift or sell surplus stock to pay for new purchases.',
        'See finances', 'finances', {section: 'cash'});
    else if (daysOfSavings(s) <= WARN_DAYS)
      add('funds', false, 'Savings are running out', `At this pace they last about ${counted(daysOfSavings(s), 'day')}. ${weeklyDue(s) ? 'Raise the weekly contribution, borrow' : 'Set more weekday shifts in town'} or sell surplus stock.`,
        'See finances', 'finances', {section: 'cash'}, HOUR);
    const late = bankLoans(s).find(l => l.late !== undefined);
    if (late) add('loan', false, 'A loan instalment is late', brl(late.monthly / 100) + ' is owed to the credit cooperative. A fine and late interest are added until savings can pay it.',
      'See the loan', 'finances', {section: 'shares'});
    const cars = s.upkeep?.vehicles.filter(v => v.condition <= 10).length;
    if (cars && !s.deliveryOnly)
      add('cars', cars === 2, cars === 2 ? 'Both cars are out of service' : 'A car is out of service',
        'Check the maintenance budget and spare parts to restore town pickups.', 'Review upkeep', 'finances', {section: 'budgets'});
    const repairs = stalledRepairs(s, MATERIALS, {fare: id => pickupFare(s, id, MATERIALS)});
    if (repairs) {
      const {job, count, hint} = repairs;
      add('repairs', false, count === 1 ? 'A repair is waiting for parts' : count + ' repairs are waiting for parts',
        (job.vehicle === undefined ? label(job.target) : 'Car ' + (job.vehicle + 1)) + ' · ' + hint, 'Review budgets', 'finances', {section: 'budgets'}, HOUR);
    }
    const broken = Object.keys(s.equipment?.wear || {}).filter(id => {
      const {owned, broken, repairing} = equipmentSummary(s, id);
      return owned && owned === broken && !repairing;
    });
    if (broken.length) add('equipment', false, 'Equipment needs repair',
      broken.map(id => MATERIALS[id].name).join(', ') + ' · No working spares left. Queue a repair at a workshop.',
      'Review repairs', 'crafting', {section: 'repair'});
  }
  // Making the beds is routine. It is news only when guests are due the same day.
  const today = clock(s.time), unmade = s.lodging && openPlaces(s, PROJECTS).find(p => p.lodging.stay && !p.lodging.stay.settled && !p.lodging.stay.paid &&
    !p.lodging.ready && today.absoluteDay % 7 === ARRIVE.weekday && today.hour >= 12);
  if (unmade) add('guests', false, 'Guests are due and the beds are not made',
    label(unmade.id) + ' needs a resident for an hour or so. Without beds the guests go home unpaid.', 'See guests', 'neighbours', {section: 'guests'});
  if (story) {
    const leaving = s.people.find(r => r.wellbeing?.leaving && !r.farewell), waiting = undecided(s);
    if (leaving) add('leaving', true, leaving.name + ' is thinking about leaving',
      'They will decide on Day ' + (leaving.wellbeing.leaving.decide + 1) + ' unless things get better.', 'See what they need', 'neighbours', {section: 'roda'});
    else if (waiting.length) add('roda', false, waiting.length === 1 ? 'The roda has a question for you' : 'The roda has ' + waiting.length + ' questions for you',
      names(waiting.map(item => s.people.find(r => r.id === item.speaker))) + ' asked for a decision before next Sunday.', 'Answer', 'neighbours', {section: 'roda'});
    const hurt = s.people.filter(r => hurtOf(r) && (laidUp(r) || needsClinic(s, r)));
    if (hurt.length) add('hurt', false, hurt.length === 1 ? hurt[0].name + ' is hurt' : hurt.length + ' residents are hurt',
      hurt.map(r => `${r.name}: ${unwellText(r).toLowerCase()}, ${careText(s, r)}`).join(' · ') + '.', 'See who needs care', 'people');
    const ill = s.people.filter(r => r.wellbeing?.ill);
    if (ill.length) add('illness', false, ill.length === 1 ? ill[0].name + ' is ill' : ill.length + ' residents are ill',
      names(ill) + (ill.length === 1 ? ' works' : ' work') + (ill.every(r => r.wellbeing.ill.cause === 'diet') ? ' slowly until there is fruit or vegetables with other food every day.' : ' slowly until rested, fed and watered.'), 'Check needs', ill.some(r => ['food', 'rest', 'diet'].includes(r.wellbeing.ill.cause)) ? 'food' : 'water');
  }
  if (story && s.delivery?.gate && !s.delivery.gate.done || trackWorks(s).some(j => j.kind === 'gravel' && j.status?.startsWith('Needs'))) {
    const gate = s.delivery?.gate && !s.delivery.gate.done;
    add('track', false, gate ? 'Delivery left at the gate' : 'Road work needs stone',
      gate ? 'The track was too soft for the truck. Residents are barrowing the load in. Drains and gravel keep the next one moving.'
        : trackWorks(s).find(j => j.kind === 'gravel').status + '.', 'See the track', 'track', undefined, gate ? 0 : HOUR);
  }
  const stranded = sites.filter(p => p.noAccessUntil > s.time && !p.removal && !p.natural && !PROJECTS[p.key].natural);
  if (stranded.length) {
    const p = stranded[0];
    add('access', false, stranded.length === 1 ? 'Work site out of reach' : stranded.length + ' work sites out of reach',
      label(p.id) + ' · Residents will retry tomorrow. Check the path and leave space beside the building.',
      'Inspect site', 'inspect', {siteId: p.id});
  }
  const gathering = s.community?.events.find(e => {
    if (e.kind !== 'mutirao' || e.phase !== 'planned') return false;
    const p = findSite(e.site);
    return !p || p.work >= PROJECTS[p.key].work;
  });
  if (gathering) add('mutirao', false, 'Mutirão has no work left',
    'The planned build no longer needs help. ' + (clock(s.time).absoluteDay < gathering.day
      ? 'Cancel before the day, or the neighbours’ day is still owed.' : 'The neighbours have already set out.'),
    'Review event', 'neighbours', {section: 'mutirao'});
  return alerts;
}

// One incident per cause, even as counts, text and affected sites change.
// A brief return to normal can otherwise announce the same tank every minute.
// Only the banner has a cooldown. The list always reflects current conditions.
export function watchAlerts(saved, now=0) {
  let active = [], resolved = [], lastTime=now;
  const pending = new Map(), announced = new Map(), continuing = new Map();
  // Restore timing only. Titles, actions and destinations always come from
  // live conditions. Resolved history intentionally belongs to this session.
  const started = (keys, time) => new Map(keys.map(k => [k, time]));
  const validTime=t=>Number.isFinite(t)&&t>=0&&t<=now;
  const validLevel=level=>level==='warning'||level==='urgent';
  if(Array.isArray(saved))for(const row of saved.slice(0,32)){
    if(typeof row?.id!=='string'||!row.id.length||row.id.length>48)continue;
    if(validTime(row.since)&&validLevel(row.severity))continuing.set(row.id,row);
    const keys=Array.isArray(row.keys)?row.keys.slice(0,32).filter(k=>Array.isArray(k)&&typeof k[0]==='string'&&validTime(k[1])):[];
    if(keys.length)pending.set(row.id,new Map(keys));
    else if(validTime(row.pending))pending.set(row.id,started([''],row.pending));
    if(validTime(row.last)&&validLevel(row.level))announced.set(row.id,{time:row.last,severity:row.level});
  }

  function observe(observed, time) {
    if(time<lastTime){
      active=[]; resolved=[]; pending.clear(); announced.clear(); continuing.clear();
    }
    lastTime=time;
    const previous = new Map(active.map(a => [a.id, a]));
    const current = new Set(observed.map(a => a.id));
    for (const id of pending.keys()) if (!current.has(id)) pending.delete(id);
    for (const a of active) if (!current.has(a.id)) {
      resolved.unshift({title: a.title, time, id: a.id, since: a.since});
      resolved.length = Math.min(resolved.length, 12);
    }
    const fresh = new Set();
    active = [];
    for (const a of observed) {
      const old = previous.get(a.id) || continuing.get(a.id);
      // Each cause keeps its own start. One that went away and came back starts again.
      const keys = (a.keys || ['']).map(String), before = pending.get(a.id);
      const waits = new Map(keys.map(k => [k, before?.get(k) ?? time]));
      pending.set(a.id, waits);
      if (!old && a.delay && time - Math.min(...waits.values()) < a.delay) continue;
      active.push({...a, since: old?.since ?? time});
      const last = announced.get(a.id);
      const cooled = !last || time - last.time >= HOUR;
      const escalation = a.severity === 'urgent' && (old?.severity ?? last?.severity) === 'warning';
      if ((!old && cooled) || (escalation && (cooled || last?.severity !== 'urgent'))) {
        fresh.add(a.id);
        announced.set(a.id, {time, severity: a.severity});
      }
    }
    continuing.clear();
    active.sort((a,b) => Number(b.severity === 'urgent') - Number(a.severity === 'urgent') || a.since - b.since);
    return {active, resolved: [...resolved], fresh: active.filter(a => fresh.has(a.id))};
  }
  observe.snapshot=()=>{
    const rows=new Map();
    for(const [id,waits] of pending)rows.set(id,{id,pending:Math.min(...waits.values()),...(!waits.has('')&&{keys:[...waits]})});
    for(const {id,since,severity} of [...continuing.values(),...active])rows.set(id,{...rows.get(id),id,since,severity});
    for(const [id,last] of announced)if(lastTime-last.time<HOUR){
      rows.set(id,{...rows.get(id),id,last:last.time,level:last.severity});
    }
    return [...rows.values()];
  };
  return observe;
}
