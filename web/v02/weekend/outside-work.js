import {gate} from './commons.js';
import {newcomers} from '../residents/newcomers.js';
import { brl } from "./money.js";
import {equipmentSummary, finishBikeRide} from './equipment.js';
import {activeTrips} from './trip-state.js';
import {loadMarketBasket, settleExports} from './physical-trade.js';
import {awayMeal} from './meal-evidence.js';
import {returnUnsoldFood} from './food-storage.js';
import {recordMoney, transact} from './finances.js';
import {spendableMoney} from './procurement-budget.js';
import {ECONOMY_REFERENCE, tripEstimate} from './economy-reference.js';
import {clearDowntime} from './resident-downtime.js';
import {calendar, DAY, HOUR} from './weather.js';
import {roadExit} from './road-layout.js';
import {settleFavour, departureDay, teachingOn} from './village-life.js';
import {FARMS} from './neighbours.js';
import {laidUp, needsClinic, needsStitches, hurtOf} from './health.js';
import {keeps, sharing, takeWage, treat} from './resident-money.js';

// Campinas, 2026. See docs/economy-work.md for the construction agreement,
// October Novo Caged hiring wages and assumptions for occasional paid shifts.
const DAY_SHIFT_HOURS = 8;
export const FULL_DAY_HOURS = DAY_SHIFT_HOURS;
const WORKDAYS_PER_MONTH = 22;
const SP_WAGE_FACTOR = 2722.55 / 2420.63;
function contract(name, monthlyPay) {
  const hours = 4;
  const pay = Math.round(monthlyPay * hours / (WORKDAYS_PER_MONTH * DAY_SHIFT_HOURS));
  return {name, hours, pay};
}
export const OUTSIDE_JOBS = {
  // New roles use the existing four-hour game pay bands.
  ...Object.fromEntries(Object.entries(newcomers).map(([id,n])=>[id,{name:n.job,hours:4,pay:n.pay}])),
  iara: contract('Plant nursery assistant', 2279.97 * SP_WAGE_FACTOR),
  bento: contract('Carpentry repairs', 2801.98),
  luz: contract('Community café cook', 2016.61 * SP_WAGE_FACTOR),
  caua: contract('Solar installation assistant', 2552.37),
  nina: contract('Environmental education tutor', 2559.28 * SP_WAGE_FACTOR),
};
export const COMMUTE_FARE = 2 * 6; // Two Bilhete Único Comum fares, outside the transfer window.
const BUS_KMH = 20;
const BUS_WAIT_MINUTES = 6; // Each way.

function shiftHours(job, fullDay) {
  return fullDay ? DAY_SHIFT_HOURS : job.hours;
}

function shiftPay(job, fullDay) {
  return job.pay * shiftHours(job, fullDay) / job.hours;
}

const CYCLING_KMH = 15;
function canCycle(s) {
  return s.worldSettings?.town !== 'remote' && s.materials?.bicycle > 0 && equipmentSummary(s, 'bicycle').available > 0;
}
// `farm` is a neighbouring farm reached on foot.
function commuteMinutes(s, bicycle, farm) {
  if (farm) return FARMS[farm]?.walk ?? 25;
  const {km} = tripEstimate(s.worldSettings?.town);
  if (bicycle) return km / CYCLING_KMH * 60;
  return km / BUS_KMH * 60 + 2 * BUS_WAIT_MINUTES;
}
// The wait, the nurse and the doctor: an estimate, docs/health.md.
export const CLINIC_HOURS = 2, AMBULANCE_MINUTES = 30;
const clinicDuration = (s, work) => (CLINIC_HOURS + (work.ambulance ? AMBULANCE_MINUTES / 60 + commuteMinutes(s) / 120 : commuteMinutes(s) / 60)) * HOUR;
function shiftDuration(s, job, work) {
  if (work.clinic) return clinicDuration(s, work);
  return (shiftHours(job, work.fullDay) + commuteMinutes(s, work.bicycle, work.farm) / 60) * HOUR;
}

// The away interval includes both halves of the commute and the shift.
function marketArrival(s, job, work) {
  return work.until - (shiftHours(job, work.fullDay) + commuteMinutes(s, work.bicycle) / 120) * HOUR;
}

export function setOutsideWork(s, r, enabled) {
  // Turning on a job after the morning departure window cannot lose today's pay.
  if(enabled&&!r.outsideJobEnabled&&s.commons&&calendar(s.time).hour>=11)
    r.reviewedShift=calendar(s.time).absoluteDay;
  r.outsideJobEnabled = !!enabled;
  return true;
}

export function outsideWorkText(r) {
  const job = OUTSIDE_JOBS[r.id];
  const schedule = r.outsideJobEnabled ? 'Scheduled on weekday mornings when rested and free.' : 'Weekday shifts are off.';
  const current = r.outsideWork ? ' The current shift finishes on return.' : '';
  const pay = shiftPay(job, r.outsideFullDay);
  return `${job.name} · ${shiftHours(job, r.outsideFullDay)} hours · ${brl(pay)} gross per weekday shift. A ${brl(COMMUTE_FARE)} bus round trip leaves ${brl(pay - COMMUTE_FARE)}. The employer can advance the fare. Cycling saves the fare on shorter trips. Meals, drinking water and toilet breaks are provided at work. ${schedule}${current}`;
}

function departureBlocker(s, r) {
  if (r.action === 'town') return 'Finishing a town trip.';
  if (laidUp(r)) return 'Resting in bed until they are better.';
  // A completed batch can enter the return phase one tick before its worker
  // takes the first load. Keep that physical handoff with the worker.
  if(r.canoe)return 'Fishing offshore. Wait for the canoe to return.';
  const operation = r.operation && s.operations?.find(op => op.id === r.operation && !op.done);
  if (r.unpack?.phase==='carry' || r.cargo || (operation?.phase === 'return' && !operation.returningToSite) ||
      (operation?.phase === 'deliver' && !operation.water?.stagedAt) ||
      (r.action === 'service' && r.walk.length)) return 'Finishing a delivery.';
  if (r.tentPhase || r.sleepUntil || r.energy < 65) return 'Needs to rest before leaving.';
  if (r.needTask || ['bladder', 'bowels', 'hydration'].some(key => r.needs[key] < 20)) {
    return 'Taking care of personal needs before leaving.';
  }
  return '';
}

function departureMorning(s, r, {absoluteDay}) {
  // The simulation starts at 09:00. Use the same cutoff as the booking.
  return s.time >= absoluteDay * DAY - HOUR && departureDay(s, r) === absoluteDay;
}

export function atTownJob(r) {
  return r.outsideWork?.phase === 'away';
}

// Keep teachers out of town pickups too. A remote trip can outlast the class.
export function dayShiftDue(s, r) {
  const today = calendar(s.time);
  return (!!(r.dayShiftBooked || r.favourBooked) && departureMorning(s, r, today)) ||
    !!teachingOn(s, r, today.absoluteDay);
}

export function dayShiftOffer(s, r) {
  const {absoluteDay} = calendar(s.time);
  const work = r.outsideWork;
  const job = OUTSIDE_JOBS[r.id];
  const fullDay = !work || work.fullDay;
  const day = work?.day ?? departureDay(s, r);
  // Offers quote current availability. The first resident to leave gets the bicycle.
  const favour = r.favourBooked || work?.favour;
  const bicycle = work ? !!work.bicycle : !favour && canCycle(s);
  const offer = {job: job.name, hours: shiftHours(job, fullDay), pay: shiftPay(job, fullDay),
    fare: bicycle ? 0 : COMMUTE_FARE, day, bicycle, travelMinutes: commuteMinutes(s, bicycle, work?.farm || r.favourBooked)};

  if (work?.clinic) {
    return {...offer, status: 'clinic', available: false, job: 'Health post', pay: 0, fare: work.ambulance ? 0 : COMMUTE_FARE, reason: 'At the health post in town.'};
  }
  if (favour) {
    return {...offer, status: 'favour', available: false, job: 'A day at ' + FARMS[work?.farm || r.favourBooked].name, pay: 0, fare: 0,
      reason: work ? 'Giving a day of work at ' + FARMS[work.farm].name + '.' : 'Already booked for a day at ' + FARMS[r.favourBooked].name + '.'};
  }
  if (work) {
    const reason = {
      outbound: bicycle ? 'Walking to the entrance to cycle to work.' : 'Walking to the bus for work.',
      away: 'Working in town. Wages are paid on return.',
      inbound: 'Returning to camp to collect wages.',
    }[work.phase];
    return {...offer, status: work.phase, available: false, reason};
  }
  if (s.mode === 'sandbox' || s.stage !== 'playing') {
    return {...offer, status: 'unavailable', available: false, reason: 'Day shifts are available after setting up camp in Story.'};
  }
  const when = day === absoluteDay ? 'today' : 'tomorrow';
  if (teachingOn(s, r, day)) {
    return {...offer, status: r.dayShiftBooked ? 'queued' : 'unavailable', available: false,
      reason: `${r.name} is teaching ${when}. ${r.dayShiftBooked ? 'The shift will wait for the next free morning.' : 'Choose another resident or change the course in Neighbours.'}`};
  }
  if (r.dayShiftBooked) {
    const blocker = dayShiftDue(s, r) && (departureBlocker(s, r) || r.outsideWorkBlocked);
    return {...offer, status: 'queued', available: false,
      reason: `Queued for ${when}, 08:00–11:00. ${blocker || 'Leaves when rested and free.'} Missed shifts carry over to the next morning.`};
  }
  return {...offer, status: 'available', available: true, reason: `Can leave ${when} from 08:00 until 11:00 if rested and free.`};
}

export function requestDayShift(s, r) {
  if (!s.people.includes(r) || !dayShiftOffer(s, r).available) return false;
  if(s.commons?.assigned.includes(r.id)&&gate(s,'dayShift',[r.id],['work','water'],
    r.name+' · book one full shift while on the water rota'))return false;
  r.dayShiftBooked = true;
  r.outsideWorkBlocked = null;
  return true;
}

export function cancelDayShift(s, r) {
  if (!s.people.includes(r) || !r.dayShiftBooked) return false;
  delete r.dayShiftBooked;
  r.declinedShift = calendar(s.time).absoluteDay;
  r.outsideWorkBlocked = null;
  return true;
}

export function startOutsideWork(s, r, route) {
  if ((!r.dayShiftBooked && !r.outsideJobEnabled && !r.favourBooked) || r.outsideWork || (s.mode === 'sandbox' && !r.favourBooked) || s.stage !== 'playing') return;
  const clock = calendar(s.time);
  if (!departureMorning(s, r, clock) || (!r.dayShiftBooked && !r.favourBooked && clock.absoluteDay % 7 >= 5) || departureBlocker(s, r)) return;
  // Work can roll over after a missed bus. Protect a scheduled course on that day too.
  if (teachingOn(s, r, clock.absoluteDay)) return;
  const exit = {...roadExit(s)};
  const path = route(s, r, exit);
  if (!path) {
    r.outsideWorkBlocked = 'No walking route to the entrance.';
    return;
  }
  // A day given to a neighbouring farm: they walk there, and nobody is paid.
  const favour = !!r.favourBooked;
  const bicycle = !favour && canCycle(s);
  const bus = !favour && !bicycle;
  const fareDue = bus && spendableMoney(s) < COMMUTE_FARE;
  if (bus && !fareDue) transact(s, -COMMUTE_FARE, 'commuting', `${r.name}: round-trip bus fare`);
  r.outsideWork = {phase: 'outbound', day: clock.absoluteDay, exit, fareDue};
  if (bicycle) r.outsideWork.bicycle = true;
  if (favour) {
    r.outsideWork.fullDay = true;
    r.outsideWork.favour = true;
    r.outsideWork.farm = r.favourBooked;
    delete r.favourBooked;
  } else if (r.dayShiftBooked) {
    r.outsideWork.fullDay = true;
    delete r.dayShiftBooked;
  } else if (r.outsideFullDay) r.outsideWork.fullDay = true;
  if (!favour) loadMarketBasket(s, r.outsideWork);
  r.lastOutsideDay = clock.absoluteDay;
  r.outsideWorkBlocked = null;
  clearDowntime(r);
  r.job = null;
  r.operation = null;
  r.linkJob = null;
  delete r.removalJob;
  r.workSpot = null;
  r.supplyGoal = null;
  r.restSite = null;
  r.needBlocked = null;
  r.lookAt = null;
  for (const job of s.upkeep?.jobs || []) {
    if (job.person === r.id && !job.done) delete job.person;
  }
  r.walk = path;
  r.target = roadExit(s);
  r.action = 'walk';
  return true;
}

// The public health post stitches and treats for nothing. A deep cut goes at once, an infected one in
// the morning. They take the bus by day; at night, or with no money for the fare, the ambulance comes.
export function startClinicTrip(s, r, route, say) {
  if (r.outsideWork || s.mode === 'sandbox' || s.stage !== 'playing' || !needsClinic(s, r)) return false;
  if (r.cargo || r.canoe || r.action === 'town' || r.tentPhase || r.needTask || r.errand?.goods?.length || r.stockRun?.picked) return false;
  const {hour, absoluteDay} = calendar(s.time), day = hour >= 5 && hour < 20;
  if (!day && !needsStitches(s, r)) return false;
  const exit = {...roadExit(s)}, path = route(s, r, exit);
  if (!path) return false;
  const ambulance = !day || spendableMoney(s) < COMMUTE_FARE, why = needsStitches(s, r) ? 'a deep cut' : 'an infected cut';
  if (!ambulance) transact(s, -COMMUTE_FARE, 'commuting', `${r.name}: bus to the health post`);
  for (const job of s.upkeep?.jobs || []) if (job.person === r.id && !job.done) delete job.person;
  clearDowntime(r);
  Object.assign(r, {job: null, operation: null, linkJob: null, workSpot: null, supplyGoal: null, needBlocked: null, lookAt: null, restSite: null, sleepUntil: null, walk: path, target: roadExit(s), action: 'walk'});
  delete r.removalJob; delete r.errand; delete r.stockRun; delete r.resumeSleepUntil; delete r.dayShiftBooked;
  r.outsideWork = {phase: 'outbound', day: absoluteDay, exit, clinic: true, ...(ambulance ? {ambulance: true} : {})};
  r.lastOutsideDay = absoluteDay;
  say(s, `${r.name} is going to the health post${ambulance ? ' by ambulance' : ''} with ${why}.`);
  return true;
}
function treated(s, r, say) {
  const hurt = hurtOf(r);
  r.outsideWork = null;
  r.action = 'idle';
  if (!hurt) return;
  // Stitched if they got there in time; cleaned, covered and given what an infection needs either way.
  if (hurt.deep && !hurt.stitched && s.time - hurt.since < DAY) hurt.stitched = s.time;
  if (hurt.infected) hurt.treated = s.time;
  hurt.dressed = s.time;
  hurt.covered = true;
  say(s, `${r.name} is back from the health post ${hurt.stitched === s.time ? 'with stitches' : 'with antibiotics and a clean dressing'}. Treatment there is free.`);
}

export function outsideWorkStep(s, r, dt, go, say, format) {
  const work = r.outsideWork;
  const job = OUTSIDE_JOBS[r.id];
  if (work.phase === 'outbound') {
    r.action = 'walk';
    if (go(s, r, work.exit)) {
      work.phase = 'away';
      work.until = s.time + shiftDuration(s, job, work);
      r.action = 'outside';
    }
  } else if (work.phase === 'away') {
    r.action = 'outside';
    if(!work.clinic&&!work.mealProvided&&s.time>=work.until-shiftDuration(s,job,work)/2){
      awayMeal(s,r);
      work.mealProvided=true;
    }
    r.energy = Math.max(25, r.energy - dt * .04);
    for (const key of ['hunger', 'bladder', 'bowels', 'hydration']) r.needs[key] = Math.max(55, r.needs[key]);
    if (work.exports && !work.tradeSettled && s.time >= marketArrival(s, job, work)) {
      settleExports(s, work, transact, format);
      if (work.tradeSettled) {
        const paid = s.trade.orders.reduce((sum, o) => sum + (work.exports.includes(o.id) && o.status === 'sold' ? o.cents : 0), 0);
        if (paid) say(s, `${r.name} sold spare produce for ${brl(paid / 100)} on the way to work.`);
      }
    }
    if (s.time >= work.until) {
      work.phase = 'inbound';
      r.action = 'walk';
    }
  } else {
    r.action = 'walk';
    if (!go(s, r, s.stock)) return;
    if (work.clinic) { treated(s, r, say); return; }
    if (work.favour) {
      r.outsideWork = null;
      r.action = 'idle';
      settleFavour(s, r, work.farm, say);
      return;
    }
    if (work.exports) returnUnsoldFood(s, work);
    if (work.bicycle) finishBikeRide(s, commuteMinutes(s, true) / 60 * HOUR);
    const gross = shiftPay(job, work.fullDay);
    const paid = gross - (work.fareDue ? COMMUTE_FARE : 0);
    // The village paid the bus fare, so it gets that back before anything is kept.
    const net = Math.round((gross - (work.bicycle ? 0 : COMMUTE_FARE)) * 100), own = keeps(s, net), wage = gross - own / 100;
    const description = `${r.name}: ${job.name}`;
    if (own && own === net) {
      // Every real above the fare is theirs. An employer that withheld the fare settled it already.
      if (!work.fareDue && !work.bicycle) transact(s, COMMUTE_FARE, 'commuting', `${r.name}: bus fare paid back from their wage`);
    } else if (work.fareDue) {
      // The employer withholds the fare before handing over the money.
      // Only the net wage can fund outstanding freight commitments.
      recordMoney(s, wage, 'outsideWork', description);
      recordMoney(s, -COMMUTE_FARE, 'commuting', `${r.name}: round-trip bus fare withheld from pay`);
      s.money = (Math.round(s.money * 100) + Math.round(paid * 100) - own) / 100;
    } else {
      transact(s, wage, 'outsideWork', description);
    }
    r.outsideWork = null;
    r.action = 'idle';
    if (own) takeWage(r, own);
    say(s, sharing(s).way === 'equal' ? `${r.name} returned from work with ${brl(own / 100)} of their own.`
      : `${r.name} returned from work and deposited ${brl(paid - own / 100)} in village savings.${own ? ` ${brl(own / 100)} is their own.` : ''}`);
    if (own) treat(s, r, say);
  }
}

export function validOutsideWork(s) {
  const {absoluteDay} = calendar(s.time);
  const cyclists = s.people.filter(r => r.outsideWork?.bicycle).length;
  if (cyclists) {
    const bikes = equipmentSummary(s, 'bicycle');
    if (s.worldSettings?.town === 'remote' || cyclists > bikes.owned - Math.max(bikes.broken, bikes.repairing)) return false;
  }
  return s.people.every(r => {
    if (r.outsideJobEnabled !== undefined && typeof r.outsideJobEnabled !== 'boolean') return false;
    if (r.outsideFullDay !== undefined && typeof r.outsideFullDay !== 'boolean') return false;
    if (r.dayShiftBooked !== undefined && typeof r.dayShiftBooked !== 'boolean') return false;
    if (r.dayShiftBooked && (r.outsideWork || s.mode === 'sandbox')) return false;
    if (r.favourBooked && r.outsideWork) return false;
    if (r.lastOutsideDay !== undefined && (!Number.isInteger(r.lastOutsideDay) || r.lastOutsideDay < 0 || r.lastOutsideDay > absoluteDay)) return false;
    const work = r.outsideWork;
    if (!work) return true;
    if (s.mode === 'sandbox' && !work.favour) return false;
    if (activeTrips(s).some(t => t.person === r.id)) return false;
    if (work.mealProvided !== undefined && (typeof work.mealProvided !== 'boolean' || work.phase === 'outbound')) return false;
    if (work.fullDay !== undefined && typeof work.fullDay !== 'boolean') return false;
    if (work.bicycle !== undefined && (typeof work.bicycle !== 'boolean' || (work.bicycle && (work.favour || work.fareDue)))) return false;
    if (work.fareDue !== undefined && typeof work.fareDue !== 'boolean') return false;
    if (work.favour !== undefined && (typeof work.favour !== 'boolean' || (work.favour && work.fareDue))) return false;
    if (work.clinic !== undefined && (work.clinic !== true || work.favour || work.exports || work.bicycle || work.fareDue || ![undefined, true].includes(work.ambulance))) return false;
    if (!!work.favour !== !!FARMS[work.farm] || (!work.favour && work.farm !== undefined)) return false;
    if (!Number.isInteger(work.day) || work.day !== r.lastOutsideDay || work.exit?.x !== roadExit(s).x || work.exit?.z !== roadExit(s).z) return false;
    if (work.tradeSettled !== undefined && (!work.exports || typeof work.tradeSettled !== 'boolean')) return false;
    if (work.exports !== undefined) {
      if (work.favour || !Array.isArray(work.exports) || !work.exports.length) return false;
      if (work.tradeSettled && (work.phase === 'outbound' || s.time < marketArrival(s, OUTSIDE_JOBS[r.id], work))) return false;
      if (work.phase === 'inbound' && !work.tradeSettled) return false;
    }
    if (work.phase === 'outbound') return true;
    return ['away', 'inbound'].includes(work.phase) && Number.isFinite(work.until) && work.until >= 0
      && work.until <= s.time + shiftDuration(s, OUTSIDE_JOBS[r.id], work) + 1e-8;
  });
}
