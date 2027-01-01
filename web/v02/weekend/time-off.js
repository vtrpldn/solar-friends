// Time to oneself, taken when it is needed and never on a schedule.
//
// Work wears on people and leisure restores them. r.weariness counts hours of
// labour since they last had enough time for themselves: an hour of work adds
// one, an hour of leisure takes away 2.5. In a village that works full days
// and rests in the evenings it climbs by about three a day, so someone asks
// for a day of their own every week or two, sooner if they like their breaks.
// Rainy days and quiet spells count, so they may never need one.
// The figures are authored estimates; see docs/people-times.md.
import {grownUps} from './family.js';
import {HOUR,calendar} from './weather.js';
import {inStory} from './wellbeing.js';
import {profileFor} from './resident-personality.js';

const EASE=2.5, ENOUGH=30, RESTORED=5, STARTS_BEFORE=10;
export const wearyAt=r=>ENOUGH*48/profileFor(r).temperament.breakAt;
const enjoying=r=>r.downtime?.arrived||!r.needTask?.duty&&['fun','social','gather'].includes(r.needTask?.kind)&&r.needTask.elapsed>0;

export function countWeariness(s,r,dt,working,settled){
  if(!inStory(s))return;
  if(!working&&s.commons&&enjoying(r)){
    const row=s.commons.work[r.id]??={};
    row.leisure=(row.leisure||0)+dt;
  }
  if(working&&settled)r.weariness=Math.min(200,(r.weariness||0)+dt/HOUR);
  else if(r.weariness&&enjoying(r))r.weariness=Math.max(0,r.weariness-dt/HOUR*EASE);
}
// Is this resident taking the day for themselves? They decide in the morning.
export function needsTimeOff(s,r){
  if(!inStory(s))return false;
  const {hour,absoluteDay}=calendar(s.time);
  if(r.timeOff!==undefined){
    if(r.timeOff===absoluteDay&&(r.weariness||0)>RESTORED)return true;
    delete r.timeOff;
    return false;
  }
  if(!(r.weariness>=wearyAt(r))||hour<5||hour>=STARTS_BEFORE)return false;
  // A repeated town shift is a promise; the weekend is when they catch up.
  if(r.outsideJobEnabled&&absoluteDay%7<5)return false;
  // Nobody sits down while the village is out of water or food.
  if(s.villageNeeds&&(s.villageNeeds.levels.water===3||s.villageNeeds.levels.food===3))return false;
  if(s.people.filter(p=>p!==r&&p.timeOff===absoluteDay).length>=Math.max(1,Math.floor(grownUps(s).length/3)))return false;
  r.timeOff=absoluteDay;
  return true;
}
export const validTimeOff=s=>s.people.every(r=>(r.weariness===undefined||Number.isFinite(r.weariness)&&r.weariness>=0&&r.weariness<=200)&&
  (r.timeOff===undefined||Number.isInteger(r.timeOff)&&r.timeOff>=0&&r.timeOff<=calendar(s.time).absoluteDay));
