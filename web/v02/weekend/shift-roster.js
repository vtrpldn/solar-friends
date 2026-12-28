// Weekday town shifts for the whole village at once. Each resident keeps their own setting
// (outsideJobEnabled, and outsideFullDay for eight hours), so older saves need no migration.
import {OUTSIDE_JOBS,COMMUTE_FARE,FULL_DAY_HOURS,setOutsideWork} from './outside-work.js';

import {gate} from './commons.js';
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
  setOutsideWork(s,r,hours>0);
  if(hours===FULL)r.outsideFullDay=true;
  else delete r.outsideFullDay;
  return true;
}
// Net wages for a full working week of the current roster.
export const weeklyWages=s=>s.people.reduce((n,r)=>n+5*shiftNet(r,shiftHours(r)),0);

// The fewest people on full days whose wages cover a week of groceries, never more than two in
// five: somebody has to build, cook and farm. The best-paid jobs go first.
export function suggestRoster(s,weeklyCost){
  const most=Math.max(1,Math.floor(s.people.length*.4)), chosen=[];
  let earned=0;
  for(const r of [...s.people].sort((a,b)=>shiftNet(b,FULL)-shiftNet(a,FULL))){
    if(chosen.length>=most||earned>=weeklyCost)break;
    chosen.push(r);
    earned+=5*shiftNet(r,FULL);
  }
  return {people:chosen,weekly:earned,hours:FULL};
}
export function applyRoster(s,roster){
  for(const r of s.people)setShift(s,r,roster?.people.includes(r)?roster.hours:0);
}
