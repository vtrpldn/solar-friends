import {journal} from './village-progress.js';
import {GRID_TARIFF} from "./economy-reference.js";
import {buildingMoney,collectionBudget,spendableMoney} from './procurement-budget.js';
// Building materials and the trips that bring them. One-off costs, never part of a daily rate.
export const BUILDING=['construction','freight'];
// Money that changes owner rather than being earned or used up: joining shares, and loans in or out.
const CAPITAL=['shares','loans'];
// What everyday life earns or costs.
export const everyday=category=>!BUILDING.includes(category)&&!CAPITAL.includes(category);
// Record actual cash movements; old saves start a ledger at their current balance.
export function ensureFinances(s) {
  const f=s.finances ??= {since:s.time || 0, opening:s.money, income:0, expenses:0, categories:{}, entries:[]};
  f.dailySince??=s.time||0;
  return f;
}
export function recordMoney(s, amount, category, description) {
  if (!Number.isFinite(amount) || amount === 0 || s.mode === 'sandbox') return;
  const f=ensureFinances(s);
  f.incomeCents??=Math.round(f.income*100);f.expenseCents??=Math.round(f.expenses*100);
  const cents=Math.round(amount*100);
  if(category==='household'&&cents<0){
    // The village can buy food before its first tick.
    const notes=journal(s);
    notes.foodBought=(notes.foodBought||0)-cents;
  }
  // A cancelled blueprint reverses materials and unused fuel. Keep both
  // receipts visible without counting the same cash as new earnings.
  const returned=cents>0 && BUILDING.includes(category)
    ? Math.min(cents, f.expenseCents, Math.max(0,-Math.round((f.categories[category]||0)*100))) : 0;
  f.incomeCents+=Math.max(0,cents)-returned;
  f.expenseCents+=Math.max(0,-cents)-returned;
  f.income=f.incomeCents/100;f.expenses=f.expenseCents/100;
  f.categories[category]=(Math.round((f.categories[category]||0)*100)+cents)/100;
  const day=Math.floor((540+(s.time||0)*.45)/1440);
  f.daily??=[];let daily=f.daily.find(d=>d.day===day);
  if(!daily){daily={day,categories:{}};f.daily.push(daily);f.daily=f.daily.filter(d=>d.day>=day-90);}
  daily.categories[category]=(daily.categories[category]||0)+cents;
  const hour=Math.floor((s.time||0)*.45/60);
  const previous=category==='electricity' && f.entries.find(e=>e.category===category && Math.floor((540+e.time*.45)/1440)===day);
  if(previous){previous.amount=Math.round((previous.amount+amount)*100)/100;previous.description='Grid electricity — daily total';}
  else f.entries.unshift({time:s.time||0,hour,amount,category,description});
  f.entries.length=Math.min(f.entries.length,100);
}
export function financeTime(time) {
  const minutes=Math.floor(9*60+time*.45);
  return `Day ${Math.floor(minutes/1440)+1} · ${String(Math.floor(minutes/60)%24).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
}
// What everyday life has cost or earned lately, from complete days on record. Quiet days count as
// zero and building is left out. A record, not a forecast: see money-ahead.js for the week to come.
export function recentDays(s,count=7){
 const f=ensureFinances(s),day=Math.floor((540+(s.time||0)*.45)/1440);
 const first=Math.max(Math.floor((540+f.dailySince*.45)/1440)+1,day-count);
 const values=[],categories={};
 for(let d=first;d<day;d++){
  let total=0;
  for(const [k,c] of Object.entries(f.daily?.find(r=>r.day===d)?.categories||{}))if(everyday(k)){
   total+=c;categories[k]=(categories[k]||0)+c/100;
  }
  values.push(total/100);
 }
 return {days:values.length,mean:values.length?values.reduce((a,b)=>a+b,0)/values.length:0,
  low:values.length?Math.min(...values):0,high:values.length?Math.max(...values):0,categories};
}
// Money in and out over the last 24 hours. Groceries and wages arrive in lumps, so an hourly rate
// would swing wildly; building is reported apart because it is not a running cost.
export function lastDay(s){
 const DAY=3200,from=(s.time||0)-DAY,day=(540+(s.time||0)*.45)/1440,today=Math.floor(day);
 let spent=0,building=0;
 for(const e of s.finances?.entries||[]){
  if(e.category==='electricity'){
   // One line per calendar day. Take the part of yesterday's that falls inside the window.
   const on=Math.floor((540+e.time*.45)/1440);
   if(on===today)spent+=e.amount;
   else if(on===today-1)spent+=e.amount*(1-(day-today));
  }else if(e.time>from){
   if(BUILDING.includes(e.category))building+=e.amount;
   else if(everyday(e.category))spent+=e.amount;
  }
 }
 return {everyday:Math.round(spent*100)/100,building:Math.round(building*100)/100};
}
// Fold legacy hourly entries for display without rewriting ledger totals.
export function transactionHistory(entries) {
  const grouped=[],days=new Map();
  for(const entry of entries){
    if(entry.category!=='electricity'){grouped.push({...entry});continue;}
    const day=Math.floor((540+entry.time*.45)/1440),existing=days.get(day);
    if(existing)existing.amount=Math.round((existing.amount+entry.amount)*100)/100;
    else {const row={...entry,description:'Grid electricity — recorded daily total'};days.set(day,row);grouped.push(row);}
  }
  return grouped;
}
export function financeSummary(s) {
  const f=ensureFinances(s);
  return {...f,entries:transactionHistory(f.entries),balance:s.money,committed:collectionBudget(s).cost,available:spendableMoney(s),building:buildingMoney(s),net:Math.round((f.income-f.expenses)*100)/100,gridRate:(s.infrastructure?.grid?.importing||0)*GRID_TARIFF};
}

// Whole centavos are posted; sub-cent utility consumption accumulates rather
// than being rounded away on every small simulation step.
export function transact(s,amount,category,description){
 if(!Number.isFinite(amount)||s.mode==='sandbox')return 0;
 const f=ensureFinances(s);f.fractions??={};
 const raw=amount*100+(f.fractions[category]||0);
 const cents=Math.trunc(raw+(raw<0?-1:1)*1e-8);
 const opening=Math.round(s.money*100);
 if(opening+cents<0)return 0;
 if(cents<0&&![...BUILDING,'transport'].includes(category)&&-cents>Math.round(spendableMoney(s)*100))return 0;
 f.fractions[category]=raw-cents;
 recordMoney(s,cents/100,category,description);
 s.money=(opening+cents)/100;
 return cents/100;
}

export function validFinances(s){
 const f=s.finances;if(f===undefined)return true;
 if(!f||!['since','opening','income','expenses'].every(k=>Number.isFinite(f[k])&&f[k]>=0)||!f.categories||!Array.isArray(f.entries)||f.entries.length>100)return false;
 if(f.dailySince!==undefined&&(!Number.isFinite(f.dailySince)||f.dailySince<0||f.dailySince>s.time))return false;
 if(f.daily!==undefined&&(!Array.isArray(f.daily)||f.daily.length>91||new Set(f.daily.map(d=>d.day)).size!==f.daily.length||f.daily.some(d=>!Number.isInteger(d.day)||d.day<0||!d.categories||Object.values(d.categories).some(n=>!Number.isSafeInteger(n)))))return false;
 if(f.fractions && Object.values(f.fractions).some(n=>!Number.isFinite(n)||Math.abs(n)>1.000001))return false;
 if(['incomeCents','expenseCents'].some(k=>f[k]!==undefined&&(!Number.isSafeInteger(f[k])||f[k]<0)))return false;
 return f.entries.every(e=>e&&Number.isFinite(e.time)&&Number.isFinite(e.amount)&&typeof e.category==='string'&&typeof e.description==='string');
}
