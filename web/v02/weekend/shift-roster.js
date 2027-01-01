// Weekday town shifts for the whole village at once. Each resident keeps their own setting
// (outsideJobEnabled, and outsideFullDay for eight hours), so older saves need no migration.
import {townWorker,workers} from './family.js';
import {neededAtHome} from './care.js';
import {OUTSIDE_JOBS,COMMUTE_FARE,FULL_DAY_HOURS,setOutsideWork} from './outside-work.js';

import {gate} from './commons.js';
import {members,sharing,toVillage,weeklyDue} from './resident-money.js';
const FULL=FULL_DAY_HOURS;
export const shiftHours=r=>!r.outsideJobEnabled?0:r.outsideFullDay?FULL:OUTSIDE_JOBS[r.id].hours;
export function shiftNet(r,hours){
  const job=OUTSIDE_JOBS[r.id];
  return hours?job.pay*hours/job.hours-COMMUTE_FARE:0;
}
export const shiftChoices=r=>[0,OUTSIDE_JOBS[r.id].hours,FULL];
export function setShift(s,r,hours){
  if(s.mode==='sandbox'||!s.people.includes(r)||!shiftChoices(r).includes(hours))return false;
  if(hours>shiftHours(r)&&s.commons?.assigned.includes(r.id)&&
    gate(s,'shift',[r.id,hours],['work','water'],r.name+' · '+hours+' paid hours on water duty days'))return false;
  if(hours&&!townWorker(s,r))return false;
  setOutsideWork(s,r,hours>0);
  if(hours===FULL)r.outsideFullDay=true;
  else delete r.outsideFullDay;
  return true;
}
// What a working week brings the village: its part of the wages on the current roster, or the weekly
// contributions. Whoever is not on the roster earns theirs with single paid days, if they may.
export const weeklyWages=s=>weeklyIncome(s,s.offerPaidDays!==false);
// Only what the roster itself secures.
export const rosterWages=s=>weeklyIncome(s,false);
const weeklyIncome=(s,offers)=>members(s).reduce((n,r)=>{
  const net=5*shiftNet(r,shiftHours(r));
  return n+(sharing(s).way!=='equal'?toVillage(s,net):offers?weeklyDue(s)/100:Math.min(net,weeklyDue(s)/100));
},0);

// The fewest people on full days whose wages cover a week of groceries, never more than two in
// five: somebody has to build, cook and farm. The best-paid jobs go first.
export function suggestRoster(s,weeklyCost){
  const able=s.people.filter(r=>townWorker(s,r)&&!neededAtHome(s,r));
  const most=Math.max(1,Math.floor(workers(s).length*.4)), chosen=[];
  let earned=0;
  for(const r of able.sort((a,b)=>shiftNet(b,FULL)-shiftNet(a,FULL))){
    if(chosen.length>=most||earned>=weeklyCost)break;
    chosen.push(r);
    const net=5*shiftNet(r,FULL);
    earned+=sharing(s).way==='equal'?net:toVillage(s,net);
  }
  return {people:chosen,weekly:earned,hours:FULL};
}
export function applyRoster(s,roster){
  for(const r of s.people)setShift(s,r,roster?.people.includes(r)?roster.hours:0);
}
