// Nobody sits beside an empty larder while there is paid work in town. When savings cannot
// buy the next groceries and stores hold under a day of food, residents offer to take a full
// day shift the next free morning, best paid first: as many as it takes to buy a day of food.
// People on the garden water rota offer last. The offer is their own, so it needs no meeting.
import {dayShiftOffer} from './outside-work.js';
import {groceryPrice,payAhead} from './money-ahead.js';
import {calendar} from './weather.js';

// Somebody stays to cook, fetch water and drive. The same share as the weekday roster (shift-roster.js).
const STAY=.4;
const wage=(s,r)=>{const {pay,fare}=dayShiftOffer(s,r);return pay-fare;};

// Books shifts and returns who offered. Cancelling an offer sends that resident home for the day.
export function workForFood(s,materials){
  if(s.mode==='sandbox'||s.stage!=='playing')return [];
  const today=calendar(s.time).absoluteDay, price=groceryPrice(s,materials);
  let short=s.people.length*3*price-s.people.reduce((n,r)=>n+payAhead(s,r,1.5).reduce((m,p)=>m+p.amount,0),0);
  let away=s.people.filter(r=>r.dayShiftBooked||r.favourBooked||r.outsideWork).length;
  const most=Math.max(1,Math.floor(s.people.length*(1-STAY)));
  const onRota=r=>s.commons?.assigned.includes(r.id)?1:0;
  const free=s.people.filter(r=>!r.wellbeing?.ill&&!r.farewell&&r.declinedShift!==today&&
    dayShiftOffer(s,r).available).sort((a,b)=>onRota(a)-onRota(b)||wage(s,b)-wage(s,a));
  const offered=[];
  for(const r of free){
    if(short<=0||away>=most)break;
    r.dayShiftBooked=true;r.outsideWorkBlocked=null;
    offered.push(r);away++;
    short-=wage(s,r);
  }
  return offered;
}
export const validDeclinedShifts=s=>s.people.every(r=>r.declinedShift===undefined||Number.isInteger(r.declinedShift)&&r.declinedShift>=0);
