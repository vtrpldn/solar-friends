// What the next week is likely to cost and earn, from what is known today. Unlike the ledger
// forecast, which repeats past days, this sees groceries nobody has had to buy yet.
import {pantryForecast,inboundFood} from './food-planning.js';
import {homeMeals} from './home-cooking.js';
import {transportCost} from './physical-trade.js';
import {spendableMoney} from './procurement-budget.js';
import {calendar} from './weather.js';
import {brl} from './money.js';
import {shiftHours,shiftNet} from './shift-roster.js';

const cents=n=>Math.round(n*100)/100;
// Forecasting may create missing food lots, so it always works on a copy.
const copyFood=s=>({...s,materials:{...s.materials},foodStorage:structuredClone(s.foodStorage)});

// Food on hand, on order and still to be cooked from crops in the stores.
export const plannedFood=(s,projects,recipes)=>[...inboundFood(s),...homeMeals(s,projects,recipes)];

// Reais for one bought portion, transport included.
export function groceryPrice(s,materials){
  return (materials.food.price+transportCost(s))/materials.food.quantity;
}
export const weekdaysAhead=(s,days=7)=>{
  const {absoluteDay,hour}=calendar(s.time);
  // Shifts leave until 11:00; after that today's bus has gone.
  const first=absoluteDay+(hour<11?0:1);
  return Array.from({length:days},(_,i)=>first+i).filter(d=>d%7<5).length;
};

export function weekAhead(s,projects,recipes,materials,days=7){
  const copy=copyFood(s), plan=pantryForecast(copy,days,plannedFood(copy,projects,recipes));
  const price=groceryPrice(s,materials);
  const groceries=cents(plan.shortfall*price);
  const worked=weekdaysAhead(s,days);
  const wages=cents(s.people.reduce((n,r)=>n+shiftNet(r,shiftHours(r))*worked,0));
  const available=spendableMoney(s);
  return {days,portions:plan.shortfall,groceries,wages,available,after:cents(available+wages-groceries),
    dailyGroceries:cents(s.people.length*3*price),workers:s.people.filter(r=>shiftHours(r)).length};
}
export function weekAheadText(s,week){
  const income=week.workers?`${week.workers} on weekday town shifts bring in about ${brl(week.wages)}.`:'Nobody is on regular town shifts.';
  return `Next seven days · about ${brl(week.groceries)} of groceries for ${week.portions} portions not in stores yet. ${income} `+
    (week.after<0?`That is ${brl(-week.after)} more than the village has.`:`That would leave about ${brl(week.after)}, before building and repairs.`);
}

// A warning for a purchase that would eat the grocery money. Nothing when a week stays covered.
const SAFE_DAYS=7;
export function purchaseWarning(s,total,projects,recipes,materials){
  if(s.mode==='sandbox'||!(total>0))return '';
  const week=weekAhead(s,projects,recipes,materials,SAFE_DAYS), left=week.after-total;
  if(left>=0)return '';
  const daily=Math.max(.01,(week.groceries-week.wages)/SAFE_DAYS), days=Math.max(0,Math.floor((week.available-total)/daily));
  return `Leaves food money for about ${days} ${days===1?'day':'days'}.`+(week.workers?'':' Nobody works in town yet.');
}
