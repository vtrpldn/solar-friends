import {ensureShares} from '../web/v02/weekend/resident-money.js';
import assert from 'node:assert/strict';
import {createWeekend,chooseCamp,tick,save,restore,enableFastNavigation,requiredLoads} from '../web/v02/weekend/simulation.js';
import {village,advance,DAY,HOUR} from './fixtures.mjs';
import {startOutsideWork,outsideWorkStep,setOutsideWork,requestDayShift,cancelDayShift,dayShiftOffer,OUTSIDE_JOBS,COMMUTE_FARE} from '../web/v02/weekend/outside-work.js';
import {applySettings,DEFAULT_SETTINGS} from '../web/v02/weekend/world-settings.js';
import {EQUIPMENT_LIFE,equipmentSummary} from '../web/v02/weekend/equipment.js';
import {tripEstimate} from '../web/v02/weekend/economy-reference.js';
assert.deepEqual(Object.fromEntries(Object.entries(OUTSIDE_JOBS).filter(([id])=>['iara','bento','luz','caua','nina'].includes(id)).map(([id,job])=>[id,job.pay])),
  {iara:58,bento:64,luz:52,caua:58,nina:65},'Campinas 2026 gross wages for four hours');
assert.equal(COMMUTE_FARE,12,'two R$6 municipal fares');
const {s}=village({onePurse:true});
const r=s.people[0];setOutsideWork(s,r,true);
const seen=new Set();let savedAway;
for(let i=0;i<15000&&!(s.finances?.categories.outsideWork);i++){
 tick(s,.1);if(r.outsideWork){seen.add(r.outsideWork.phase);assert(!r.job,'outside worker does not construct');}
 if(r.outsideWork?.phase==='away'&&!savedAway){savedAway=save(s);assert.equal(s.finances.categories.outsideWork,undefined,'no pay before return');setOutsideWork(s,r,false);}
}
assert.deepEqual([...seen].sort(),['away','inbound','outbound']);
assert.equal(s.finances.categories.outsideWork,OUTSIDE_JOBS.iara.pay);assert.equal(s.finances.categories.commuting,-COMMUTE_FARE);
assert.equal(r.outsideWork,null);assert(r.energy<85,'work consumes energy');
const loaded=restore(savedAway);assert(loaded,'offsite save loads');enableFastNavigation(loaded);setOutsideWork(loaded,loaded.people[0],false);
advance(loaded,{seconds:1500,until:()=>!loaded.people[0].outsideWork});
assert.equal(loaded.finances.categories.outsideWork,OUTSIDE_JOBS.iara.pay,'mid-shift reload settles once');
advance(loaded,{seconds:10});assert.equal(loaded.finances.categories.outsideWork,OUTSIDE_JOBS.iara.pay);
const malformed=JSON.parse(savedAway);malformed.people[0].outsideWork.until=Infinity;assert.equal(restore(JSON.stringify(malformed)),null);
console.log('PASS optional contract, walking commute, offsite work, deferred pay, energy, disable-after-shift and save settlement');
const {s:broke}=village({onePurse:true,money:0,grid:false,emergencyFood:false});setOutsideWork(broke,broke.people[0],true);
advance(broke,{seconds:1500,until:()=>broke.finances?.categories.outsideWork});
assert.equal(broke.finances.categories.outsideWork,58);
assert.equal(broke.finances.categories.commuting,-12);
assert.equal(broke.money,46,'zero cash can recover through work with employer-deducted fare');
console.log('PASS outside work recovers from zero savings without free money or an upfront fare deadlock');

// Isolate settlement from incidental household spending. Both sides of the fare
// threshold must leave identical earnings and preserve existing centavos.
for (const [money, town, minutes] of [[11.99,'nearby',36],[12,'drive',48],[12.01,'remote',120]]) {
  const {s} = village({onePurse:true,money});
  s.worldSettings = {...DEFAULT_SETTINGS, town};
  const resident = s.people[2];
  setOutsideWork(s,resident,true);
  assert.equal(dayShiftOffer(s,resident).travelMinutes,minutes);
  assert(startOutsideWork(s,resident,()=>[]));
  assert.equal(resident.outsideWork.fareDue,money<12);
  assert.equal(s.money,money<12 ? money : Math.round((money-12)*100)/100);
  // If commitments grew while away, the advance still comes out of the wage.
  if (money < 12) s.projects.push({id:s.nextId++,pendingMaterials:{wood:400}});
  resident.outsideWork.phase = 'inbound';
  outsideWorkStep(s,resident,1,()=>true,()=>{});
  assert.equal(s.money,Math.round((money+40)*100)/100);
  assert.equal(s.finances.incomeCents,5200);
  assert.equal(s.finances.expenseCents,1200);
  assert.equal(s.finances.entries.length,2);
}
console.log('PASS one-cent fare boundary, consistent gross and net pay, and bus travel at each distance');

function advanceUntil(village, condition, limit, message) {
  for (let elapsed = 0; elapsed < limit && !condition(); elapsed++) tick(village, 1);
  assert(condition(), message);
}

function reload(village) {
  const resumed = restore(save(village));
  assert(resumed, 'outside shift state survives save and restore');
  enableFastNavigation(resumed);
  return resumed;
}

// A worker may book a single full day even when household cash cannot cover the bus.
// An open, fully supplied project gives everyone in camp actual work to choose.
const remote = createWeekend(42);
applySettings(remote, {...DEFAULT_SETTINGS, town: 'remote'});
assert.equal(requestDayShift(remote, remote.people[0]), false, 'choose a campsite before booking work');
chooseCamp(remote, 'entrance');
enableFastNavigation(remote);
remote.money = 0;
ensureShares(remote).rule.way = 'one';
remote.projects.push({
  id: remote.nextId++, key: 'home-cottage', x: 50, z: 50,
  work: 0, delivered: requiredLoads('home-cottage'),
});
const worker = remote.people[0];
const offer = dayShiftOffer(remote, worker);
assert.equal(offer.hours, 8);
for (const resident of remote.people) {
  const contract = OUTSIDE_JOBS[resident.id];
  assert.equal(dayShiftOffer(remote, resident).pay, 8 * contract.pay / contract.hours);
}
assert.equal(offer.fare, COMMUTE_FARE);
assert.equal(offer.available, true);
assert(requestDayShift(remote, worker));
assert.equal(requestDayShift(remote, worker), false, 'repeat clicks only book one shift');
assert.equal(dayShiftOffer(remote, worker).status, 'queued');
assert(cancelDayShift(remote, worker));
assert.equal(dayShiftOffer(remote, worker).status, 'available');
assert(requestDayShift(remote, worker));
setOutsideWork(remote, worker, true);
advanceUntil(remote, () => worker.outsideWork?.phase === 'away', 250, 'full-day booking takes precedence over the recurring shift');
assert.equal(worker.outsideWork.fullDay, true);
assert.equal(cancelDayShift(remote, worker), false, 'an in-progress shift finishes normally');
assert.equal(requestDayShift(remote, worker), false);
assert(Math.abs((worker.outsideWork.until - remote.time) * .45 - (offer.hours * 60 + offer.travelMinutes)) < .001, 'worker spends the advertised full day and commute off-site');
assert.equal(remote.finances.categories.outsideWork, undefined);
assert.equal(remote.finances.categories.commuting, undefined, 'fare waits for payday when broke');
const returned = reload(remote);
const earner = returned.people[0];
const workBefore = earner.work;
advanceUntil(returned, () => {
  assert.equal(earner.work, workBefore, 'off-site worker cannot progress village work');
  assert.equal(earner.job, null);
  assert.equal(earner.operation, null);
  return !earner.outsideWork;
}, 1650, 'restored remote shift pays on return to camp');
assert.equal(earner.outsideJobEnabled, true, 'finishing a day shift preserves the recurring contract');

assert(returned.projects[0].work > 0, 'residents who stay in camp can keep working on the house');
assert.equal(returned.finances.categories.outsideWork, offer.pay);
assert.equal(returned.finances.categories.commuting, -offer.fare);
assert.equal(returned.finances.entries.filter(e => e.category === 'outsideWork').length, 1);
const paid = reload(returned);
advance(paid, {seconds: 30, dt: 1});
assert.equal(paid.finances.categories.outsideWork, offer.pay, 'reloading after payday cannot earn the shift twice');
assert.equal(paid.finances.categories.commuting, -offer.fare, 'reloading does not duplicate the fare');
assert(!paid.people[0].outsideWork, 'recurring contract cannot dispatch a second time that day');
console.log('PASS one-off full day, cancellation before departure, recurring contract coexistence, village work exclusion and remote zero-cash settlement');

// At exactly 11:00, fractional-hour rounding used to disagree across days.
for (const day of [1, 3, 15]) {
  const {s} = village({onePurse:true,time: day * DAY + 2 * HOUR});
  const r = s.people[0];
  assert(requestDayShift(s, r));
  assert.equal(dayShiftOffer(s, r).day, day + 1);
  assert(!startOutsideWork(s, r, () => []));
  s.time = (day + 1) * DAY - HOUR - .1;
  assert(!startOutsideWork(s, r, () => []));
  s.time = (day + 1) * DAY - HOUR;
  assert(startOutsideWork(s, r, () => []));
}

// A tired resident can miss the window even though the booking was made before 11.
{
  const {s} = village({onePurse:true,time: (15 * 1440 + 97) / .45}); // Day 16, 10:37
  const r = s.people[0];
  r.energy = 45;
  assert(requestDayShift(s, r));
  const queued = dayShiftOffer(s, r);
  assert.match(queued.reason, /today.*Needs to rest/);
  assert.match(queued.reason, /next morning/);
  advance(s, {seconds: 52, dt: 1});
  const next = reload(s);
  const person = next.people[0];
  assert.equal(dayShiftOffer(next, person).day, 16);
  assert.match(dayShiftOffer(next, person).reason, /tomorrow/);
  assert.equal(next.finances.categories.commuting, undefined);
  const retry = reload(next);
  retry.time = 16 * DAY;
  retry.people[0].energy = 90;
  advanceUntil(retry, () => !!retry.people[0].outsideWork, 90, 'missed shift retries when rested');
  assert.equal(retry.people[0].outsideWork.day, 16);
  assert.equal(retry.people[0].outsideWork.fullDay, true);
  assert(cancelDayShift(next, person));
  const cancelled = reload(next);
  assert.equal(dayShiftOffer(cancelled, cancelled.people[0]).status, 'available');
  assert.equal(cancelDayShift(cancelled, cancelled.people[0]), false);
}

// Book after Friday's departure window, then check Saturday's window in isolation.
const {s: friday} = village({onePurse:true});
const at = (day, hour) => (day * 1440 + (hour - 9) * 60) / .45;
friday.time = at(4, 11);
const fridayWorker = friday.people[1];
const weekendPay = dayShiftOffer(friday, fridayWorker).pay;
assert(requestDayShift(friday, fridayWorker));
tick(friday, 1);
assert(!fridayWorker.outsideWork, 'no departure at or after 11:00');
assert.equal(dayShiftOffer(friday, fridayWorker).day, 5, 'late bookings show the next morning');
const saturday = reload(friday);
assert.equal(dayShiftOffer(saturday, saturday.people[1]).status, 'queued');
saturday.time = at(5, 9);
advanceUntil(saturday, () => !!saturday.people[1].outsideWork, 30, 'one-off shifts can depart on a weekend');
assert.equal(saturday.people[1].outsideWork.day, 5);
advanceUntil(saturday, () => !saturday.people[1].outsideWork, 1700, 'weekend shift completes');
const weekendIncome = saturday.finances.categories.outsideWork;
assert.equal(weekendIncome, weekendPay, 'prepaid commute deposits the advertised gross wage');
assert.equal(saturday.finances.categories.commuting, -COMMUTE_FARE);
saturday.time = at(6, 9);
advance(saturday, {seconds: 30, dt: 1});
assert(!saturday.people[1].outsideWork, 'one-off booking does not repeat the following morning');
assert.equal(saturday.finances.categories.outsideWork, weekendIncome);
console.log('PASS late booking, saved queue, weekend work, prepaid fare and no repeat on the following day');

for (const town of ['drive','nearby']) {
  const {s} = village({onePurse:true,materials:{bicycle:1},emergencyFood:false});
  applySettings(s,{...DEFAULT_SETTINGS,town});
  const [first,second] = s.people;
  const offer = dayShiftOffer(s,first);
  assert.equal(offer.fare,0);
  assert.equal(offer.travelMinutes,tripEstimate(town).km / 15 * 60);
  assert(requestDayShift(s,first));
  assert(requestDayShift(s,second));
  advanceUntil(s,()=>[first,second].every(r=>r.outsideWork?.phase==='away'),120,'two residents departed');
  assert(first.outsideWork.bicycle && !second.outsideWork.bicycle,'one bicycle per commuter');
  assert.equal(equipmentSummary(s,'bicycle').available,0);
  assert.equal(dayShiftOffer(s,first).fare,0);
  assert.equal(dayShiftOffer(s,second).fare,COMMUTE_FARE);
  assert.equal(s.finances.categories.commuting,-COMMUTE_FARE);
  assert(Math.abs((first.outsideWork.until-s.time)*.45-480-offer.travelMinutes)<5,'round trip uses cycling speed');
  const forged=JSON.parse(save(s));forged.people[1].outsideWork.bicycle=true;
  assert.equal(restore(JSON.stringify(forged)),null,'cannot share a single bicycle');
  const both=reload(s);
  advanceUntil(both,()=>!both.people.some(r=>r.outsideWork),1700,'both returned');
  assert.equal(both.finances.categories.outsideWork,2*(OUTSIDE_JOBS.iara.pay+OUTSIDE_JOBS.bento.pay));
  const returned=equipmentSummary(both,'bicycle');
  assert.equal(returned.available,1);
  assert(Math.abs(returned.wear-offer.travelMinutes/.45)<1e-6,'one round trip worth of wear');
  reload(both);
  both.equipment.wear.bicycle=EQUIPMENT_LIFE;
  assert.equal(dayShiftOffer(both,both.people[0]).fare,COMMUTE_FARE,'broken bike must stay home');
}
{
  const {s}=village({onePurse:true,materials:{bicycle:1}});
  applySettings(s,{...DEFAULT_SETTINGS,town:'remote'});
  assert.equal(dayShiftOffer(s,s.people[0]).fare,COMMUTE_FARE);
  setOutsideWork(s,s.people[0],true);
  tick(s,.1);
  assert(!s.people[0].outsideWork?.bicycle,'remote shift uses the bus');
}
console.log('PASS exclusive bicycle checkout, ride duration, fare, wear and save validation');
