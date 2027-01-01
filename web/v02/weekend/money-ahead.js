// What the next week is likely to cost and earn, from what is planned and due: shifts, groceries
// nobody has had to buy yet, crops about to ripen, agreed sales and the grid bill.
import {platesADay} from './family.js';
import {pantryForecast,inboundFood} from './food-planning.js';
import {homeMeals,harvestMeals} from './home-cooking.js';
import {transportCost} from './physical-trade.js';
import {spendableMoney} from './procurement-budget.js';
import {calendar} from './weather.js';
import {brl} from './money.js';
import {counted} from './amounts.js';
import {shiftHours,shiftNet} from './shift-roster.js';
import {OUTSIDE_JOBS,COMMUTE_FARE,FULL_DAY_HOURS} from './outside-work.js';
import {departureDay,teachingOn} from './village-life.js';
import {reserveDays} from './food-storage.js';
import {gridCostAhead} from './infrastructure.js';
import {duesAhead,owedAhead,toVillage,weeklyDue,members} from './resident-money.js';

// People leave between 08:00 and 11:00 and spend about an hour and a half on the way there and back.
const LEAVES=8.5, COMMUTE_HOURS=1.5;

const cents=n=>Math.round(n*100)/100;
// Forecasting may create missing food lots, so it always works on a copy.
const copyFood=s=>({...s,materials:{...s.materials},foodStorage:structuredClone(s.foodStorage)});

// Food on order and still to be cooked from crops in the stores and in ripe beds.
export const plannedFood=(s,projects,recipes,ripe=true)=>[...inboundFood(s),...homeMeals(s,projects,recipes,ripe)];

// Reais for one bought portion, transport included.
export function groceryPrice(s,materials){
  return (materials.food.price+transportCost(s))/materials.food.quantity;
}
// Pay that arrives within `days`: [{in: days from now, net, amount: the village's part}]. Follows the weekday
// roster, single shifts already booked and anyone in town now, and leaves out days given to
// teaching or to a neighbour.
export function payAhead(s,r,days=7){
  const {absoluteDay:today,hour}=calendar(s.time), pays=[], work=r.outsideWork;
  const add=(day,hours,amount)=>{
    const at=day-today+(LEAVES+hours+COMMUTE_HOURS-hour)/24;
    if(at<=days)pays.push({in:Math.max(0,at),net:amount,amount:toVillage(s,amount)});
  };
  if(work&&!work.favour){
    const job=OUTSIDE_JOBS[r.id], hours=work.fullDay?FULL_DAY_HOURS:job.hours;
    add(work.day,hours,job.pay*hours/job.hours-(work.fareDue?COMMUTE_FARE:0));
  }
  const booked=r.dayShiftBooked||r.favourBooked?departureDay(s,r):null;
  // Shifts leave until 11:00. After that, or once someone has gone, today is spoken for.
  const first=today+(hour<11&&!work&&r.lastOutsideDay!==today?0:1);
  for(let day=first;day<=today+days;day++){
    if(teachingOn(s,r,day)||day===booked&&r.favourBooked)continue;
    const hours=day===booked?FULL_DAY_HOURS:day%7<5?shiftHours(r):0;
    if(hours)add(day,hours,shiftNet(r,hours));
  }
  return pays;
}

// Feed, seeds, repairs and tools at the recent pace. The dearest day is left out, so that a single
// purchase is not taken for a habit.
function suppliesAhead(s,days){
  const day=calendar(s.time).absoluteDay, since=s.finances?.dailySince??s.time;
  const spent=[];
  for(let d=Math.max(day-7,Math.floor((540+since*.45)/1440)+1);d<day;d++)
    spent.push(-(s.finances?.daily?.find(r=>r.day===d)?.categories.purchases||0)/100);
  if(spent.length<3)return 0;
  spent.sort((a,b)=>a-b).pop();
  return Math.max(0,spent.reduce((a,b)=>a+b,0)/spent.length*days);
}

export function weekAhead(s,projects,recipes,materials,days=7){
  const copy=copyFood(s), plan=pantryForecast(copy,days,plannedFood(copy,projects,recipes,false));
  const perDay=platesADay(s);
  // Fresh crops only replace portions still missing after the day they are cooked.
  // Employers feed people at work, so every shift saves a portion at home.
  const earning=new Map(s.people.map(r=>[r,payAhead(s,r,days)]));
  const pays=[...earning.values()].flat(), wages=cents(pays.reduce((n,p)=>n+p.amount,0));
  let short=Math.max(0,plan.shortfall-pays.length), harvest=0;
  for(const {day,meals} of harvestMeals(copy,projects,recipes,days)){
    const used=Math.min(meals,short,Math.max(0,Math.floor((days-day)*perDay)-harvest));
    harvest+=used;short-=used;
  }
  // Automatic buying also keeps the chosen reserve on the shelf at the end of the week.
  const reserve=s.emergencyFood===false?0:Math.max(0,Math.ceil(Math.min(7,reserveDays(s))*perDay)-plan.left);
  const pack=materials.food.quantity, orders=Math.ceil((short+reserve)/pack);
  const price=groceryPrice(s,materials), groceries=cents(orders*pack*price);
  const sales=cents((s.trade?.orders||[]).filter(o=>['queued','loaded'].includes(o.status)).reduce((n,o)=>n+o.cents,0)/100);
  const power=cents(gridCostAhead(s,days)), supplies=cents(suppliesAhead(s,days));
  const dues=duesAhead(s,days,r=>Math.round(earning.get(r).reduce((n,p)=>n+p.net,0)*100)), owed=owedAhead(s,days);
  const available=spendableMoney(s), after=cents(available+wages+dues+sales-groceries-power-supplies-owed);
  // Shopping starts when the shelf no longer covers the reserve, and goes on to the end of the week.
  const shopFrom=Math.min(days-1,Math.max(0,Math.floor(plan.served/Math.max(1,perDay)-reserveDays(s))));
  let runsOut=null;
  for(let d=1;d<=days&&runsOut===null;d++){
    const bought=groceries*Math.max(0,d-shopFrom)/(days-shopFrom);
    const paid=pays.reduce((n,p)=>n+(p.in<=d?p.amount:0),0);
    if(available+paid-bought-(power+supplies+owed)*d/days+(d===days?dues:0)<0)runsOut=d;
  }
  return {days,portions:short+reserve,harvest,groceries,wages,dues,sales,power,supplies,owed,available,after,runsOut,
    dailyGroceries:cents(perDay*price),
    // Nobody pays in their first week here. From then on this much comes in.
    laterDues:s.offerPaidDays===false?dues:Math.max(dues,weeklyDue(s)*members(s).length/100),workers:s.people.filter(r=>earning.get(r).length).length};
}
// Days until savings are gone if every week costs what the coming one does. Infinity when a week
// pays for itself. A harvest or a building changes it, so it is a pace, not a promise.
export function savingsLast(week){
  if(week.runsOut!==null)return week.runsOut;
  const daily=(week.available-week.after-(week.laterDues-week.dues))/week.days;
  return daily>.005?Math.floor(week.available/daily):Infinity;
}
// The same figures for the Finances page, one line each. Costs are negative.
export function weekAheadLines(week){
  return [
    ['Town wages, after travel',week.wages],
    ['Weekly contributions',week.dues],
    ['Sales waiting to be collected',week.sales],
    [`Groceries · ${counted(week.portions,'portion')}`,-week.groceries],
    ['Grid power',-week.power],
    ['Feed, seeds and repairs, at the recent pace',-week.supplies],
    ['Loan instalments and shares paid back',-week.owed],
  ].filter(([,amount])=>amount);
}

// A warning for a purchase that would eat the grocery money. Nothing when a week stays covered.
const SAFE_DAYS=7;
export function purchaseWarning(s,total,projects,recipes,materials){
  if(s.mode==='sandbox'||!(total>0))return '';
  const week=weekAhead(s,projects,recipes,materials,SAFE_DAYS), left=week.after-total;
  if(left>=0)return '';
  const daily=Math.max(.01,(week.available-week.after)/SAFE_DAYS), days=Math.max(0,Math.floor((week.available-total)/daily));
  return `Leaves food money for about ${days} ${days===1?'day':'days'}.`+(week.workers?'':' Nobody works in town yet.');
}
