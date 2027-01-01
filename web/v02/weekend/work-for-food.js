// Nobody sits beside an empty larder while there is paid work in town. Two things send residents
// there of their own accord, and either offer can be cancelled:
//
// workForFood: savings cannot buy the next groceries and stores hold under a day of food. As many
// as it takes to buy a day of food take a full day the next free morning, best paid first.
// plannedPaidDays: the evening before a weekday, long before that. When the coming week would leave
// savings with less than another week of groceries, one or two people take a day; and under equal
// contributions whoever cannot pay their part by Sunday goes to earn it.
//
// People on the garden water rota offer last. The offer is their own, so it needs no meeting.
import {grownUps,platesADay} from './family.js';
import {neededAtHome} from './care.js';
import {dayShiftOffer} from './outside-work.js';
import {groceryPrice,payAhead,weekAhead} from './money-ahead.js';
import {departureDay} from './village-life.js';
import {daysToSettle,dueBySunday,own,toVillage,weeklyDue} from './resident-money.js';
import {calendar} from './weather.js';

// Somebody stays to cook, fetch water and drive. The same share as the weekday roster (shift-roster.js).
const STAY=.4,PLAN_HOUR=17;
const wage=(s,r)=>{const {pay,fare}=dayShiftOffer(s,r);return pay-fare;};
const onRota=(s,r)=>s.commons?.assigned.includes(r.id)?1:0;
const free=s=>{
  const today=calendar(s.time).absoluteDay;
  return s.people.filter(r=>!r.wellbeing?.ill&&!r.farewell&&r.declinedShift!==today&&
    dayShiftOffer(s,r).available).sort((a,b)=>onRota(s,a)-onRota(s,b)||wage(s,b)-wage(s,a));
};
function book(r){r.dayShiftBooked=true;r.outsideWorkBlocked=null;}

// Books shifts and returns who offered. Cancelling an offer sends that resident home for the day.
// Counts whole wages: someone with money of their own lends it for food (chipIn in resident-money.js).
export function workForFood(s,materials){
  if(s.mode==='sandbox'||s.stage!=='playing')return [];
  const price=groceryPrice(s,materials);
  let short=platesADay(s)*price-s.people.reduce((n,r)=>n+payAhead(s,r,1.5).reduce((m,p)=>m+p.net,0),0);
  let away=s.people.filter(r=>r.dayShiftBooked||r.favourBooked||r.outsideWork).length;
  const most=Math.max(1,Math.floor(grownUps(s).length*(1-STAY)));
  const offered=[];
  for(const r of free(s)){
    if(short<=0||away>=most)break;
    if(neededAtHome(s,r))continue;
    book(r);offered.push(r);away++;
    short-=wage(s,r);
  }
  return offered;
}

export const paidDaysOn=s=>s.offerPaidDays!==false;
// Called on the hour. Returns {people, why} for the offers just made.
export function plannedPaidDays(s,projects,recipes,materials){
  const none={people:[],why:''},{absoluteDay:today,hour}=calendar(s.time),day=today+1;
  if(s.mode==='sandbox'||s.stage!=='playing'||!paidDaysOn(s)||Math.floor(hour)!==PLAN_HOUR||day%7>=5)return none;
  const going=r=>r.dayShiftBooked||r.favourBooked||r.outsideJobEnabled;
  let away=s.people.filter(going).length;
  const able=free(s).filter(r=>!r.outsideJobEnabled&&departureDay(s,r)===day);
  const people=[];
  const send=(r,most)=>{if(away>=most)return false;if(neededAtHome(s,r))return true;book(r);people.push(r);away++;return true;};
  if(weeklyDue(s)){
    const days=daysToSettle(s),most=Math.max(1,Math.floor(grownUps(s).length*(1-STAY)));
    const gap=r=>dueBySunday(s,r)-own(r)-Math.round(payAhead(s,r,days).reduce((n,p)=>n+p.net,0)*100);
    for(const r of able.map(r=>[r,gap(r)]).filter(([,n])=>n>0).sort((a,b)=>onRota(s,a[0])-onRota(s,b[0])||b[1]-a[1]).map(([r])=>r))
      if(!send(r,most))break;
    return {people,why:'to earn their contribution'};
  }
  const week=weekAhead(s,projects,recipes,materials),floor=week.dailyGroceries*7;
  let short=floor-week.after;
  const most=Math.max(1,Math.floor(grownUps(s).length*STAY));
  // Enough to close the gap in a week of weekdays, not all of it tomorrow.
  for(const r of able){
    if(short<=0)break;
    if(!send(r,most))break;
    short-=5*toVillage(s,wage(s,r));
  }
  return {people,why:'because savings are getting low'};
}
export const validDeclinedShifts=s=>(s.offerPaidDays===undefined||typeof s.offerPaidDays==='boolean')&&
  s.people.every(r=>r.declinedShift===undefined||Number.isInteger(r.declinedShift)&&r.declinedShift>=0);
