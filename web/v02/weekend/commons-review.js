// A review uses midnight closures. The partial founding day never becomes
// evidence for a week. Reviews retain summaries when the daily log rotates.
import {calendar,HOUR} from './weather.js';
import {householdWater} from './reserve.js';
import {BUILDING} from './finances.js';
import {commitments,targets} from './commons-policy.js';

const hours=t=>((t||0)/HOUR).toFixed(1);
const brl=cents=>'R$'+(cents/100).toFixed(2);
const percent=n=>n==null?'unverified':(100*n).toFixed(1)+'%';
const sum=(rows,read)=>rows.reduce((total,row)=>total+(read(row)||0),0);
// A removal also removes the active trial. Keep the soil comparison tied to
// beds still in use, and distinguish an empty village from depleted soil.
function soil(s){
 let n=0,total=0;
 for(const field of s.projects||[])for(const bed of field.cultivation?.beds||[]){
  if(Number.isFinite(bed.fertility)){n++;total+=bed.fertility;}
 }
 return n?total/n:null;
}
export function observeReserve(s,day,stock){
 const c=s.commons;
 if(day<=c.since||day>=c.next)return;
 c.low=c.sampled?Math.min(c.low,stock):stock;c.sampled=true;
 if(stock<c.rules.reserve)c.shortSince??=day;
 else if(c.shortSince!=null){
  c.recovered=Math.max(c.recovered||0,day-c.shortSince);
  delete c.shortSince;
 }
}
export function resetReserve(c,stock){
 c.low=stock;
 delete c.shortSince;delete c.recovered;delete c.sampled;
}

export function baseline(s){
 return {
  water:householdWater(s),money:s.money,people:s.people.length,river:s.nature?.clean??null,
  guests:s.community?.guestsHosted||0,owed:s.community?.owed||0,
  byId:Object.fromEntries(s.people.map(r=>[r.id,r.name])),
  soil:soil(s)
 };
}

export function recordDuty(s,r,kind,dt){
 const c=s.commons;
 if(c){const row=c.work[r.id]??={};row[kind]=(row[kind]||0)+dt;}
 r.contributed=(r.contributed??r.work??0)+dt;
}

function operatingMargin(s,since,today){
 const book=s.finances,opened=book?.dailySince??book?.since;
 if(opened==null||calendar(opened).absoluteDay>since)return null;
 const period=(book.daily||[]).filter(d=>d.day>since&&d.day<today);
 return sum(period,d=>sum(Object.entries(d.categories),([k,cents])=>BUILDING.includes(k)?0:cents));
}

function voices(s,c,start,days){
 const present=Object.fromEntries(s.people.map(r=>[r.id,r]));
 const byId={...start.byId,...Object.fromEntries(s.people.map(r=>[r.id,r.name]))};
 const rows=Object.entries(byId).map(([id,name])=>{
  const work=c.work[id]||{},r=present[id],comments=[];
  const missed=sum(days,d=>d.dining?.by?.[id]?.missed);
  if(work.water)comments.push('I carried water for '+hours(work.water)+' h.');
  for(const field of Object.values(c.waterByField||{})){
   if(field.seconds[id])comments.push('Of that, '+hours(field.seconds[id])+' h went to '+field.label+'.');
  }
  if(work.missed)comments.push('I missed '+work.missed+' paid shift'+(work.missed===1?'':'s')+'. Can we move my chores?');
  if(work.leisure)comments.push('I had '+hours(work.leisure)+' h for myself and friends.');
  if(work.teaching)comments.push('I taught for '+hours(work.teaching)+' h.');
  if(work.hosting)comments.push('I hosted for '+hours(work.hosting)+' h.');
  if(work.care||work.sanitation)comments.push('Care and sanitation took '+hours((work.care||0)+(work.sanitation||0))+' h.');
  if(missed)comments.push('I missed '+missed+' meal'+(missed===1?'':'s')+'.');
  if(r?.wellbeing?.ill)comments.push('I need time to recover.');
  if(!r)comments.push('I left during this review period.');
  return {id,name,view:comments.join(' ')||'No interruption recorded.',water:work.water||0};
 });
 return rows.sort((a,b)=>b.water-a.water);
}

export function review(s,{amended=false}={}){
 const c=s.commons,{rules}=c,today=calendar(s.time).absoluteDay;
 const log=s.fieldNotes?.days||[],days=log.filter(d=>d.day>c.since&&d.day<today&&d.complete);
 const complete=days.length===rules.period&&days.every((d,i)=>d.day===c.since+1+i);
 const start=c.start||baseline(s),end=baseline(s);
 const meals=sum(days,d=>sum(Object.values(d.diet||{}),n=>n));
 const crops=meals&&days.every(d=>d.diet&&!d.diet.unknown)?sum(days,d=>d.diet.grown)/meals:null;
 const foodCost=days.every(d=>Number.isFinite(d.foodBought))?sum(days,d=>d.foodBought):null;
 const missedMeals=days.every(d=>Number.isFinite(d.dining?.missed))?sum(days,d=>d.dining.missed):null;
 const hunger=days.filter(d=>d.hungry).length;
 const margin=operatingMargin(s,c.since,today);
 const opening=log.find(d=>d.day===c.since),last=days.at(-1);
 const used=last?.used-opening?.used,imports=last?.grid-opening?.grid;
 const local=used>0&&imports>=0?Math.max(0,1-imports/used):null;
 const river=days.length&&days.every(d=>Number.isFinite(d.river))?Math.min(...days.map(d=>d.river)):null;
 const priority=rules.priorityValue??80,share=rules.share??50;
 const outcomes=[
  [c.sampled?c.low:null,rules.reserve,' L'],[crops==null?null:crops*100,share,'%'],
  [missedMeals,0,' missed meals'],[margin,1,' cents'],[foodCost,0,' cents'],
  [river==null?null:river*100,priority,'%'],[local==null?null:local*100,priority,'%']
 ];
 const [actual,goal,unit]=outcomes[targets.indexOf(rules.target)];
 const achieved=actual==null||!complete?null:goal===0&&['Buy no food','No missed meals'].includes(rules.target)?actual===0:actual>=goal;
 const result=achieved==null?(amended?'Changed before review':'Incomplete evidence'):achieved?'Target met':'Target missed';
 const target=unit===' cents'?brl(goal):goal+unit;
 const observation=actual==null?'unverified':unit===' cents'?brl(actual):Number(actual.toFixed(2))+unit;
 const work=Object.values(c.work),missing=sum(work,r=>r.missed),foregone=sum(work,r=>r.foregone);
 const testimony=voices(s,c,start,days);
 const dissent=[];
 if(rules.commitment===commitments[0]){
  const average=sum(testimony,v=>v.water)/Math.max(1,testimony.length);
  for(const v of testimony)if(c.work[v.id]?.missed||v.water>Math.max(2*average,4*HOUR))
    dissent.push(v.name+' asks for a different rota next week.');
 }
 if(rules.commitment===commitments[1])for(const r of s.people)if(r.wellbeing?.ill||r.wellbeing?.strain?.rest>=6)
   dissent.push(r.name+' still needs support and rest.');
 const guests=Math.max(0,end.guests-(start.guests||0));
 if(rules.commitment===commitments[2]&&!guests)dissent.push('No visiting guests recorded. Ask whether neighbours felt welcome.');
 for(const decision of c.decisions||[]){
  if(decision.day<=c.since||decision.day>=today)continue;
  for(const [id,answer] of Object.entries(decision.replies)){
   if(answer==='yes'||answer.startsWith('Stand aside'))continue;
   dissent.push((end.byId[id]||start.byId?.[id]||id)+' on #'+decision.id+' · '+answer);
  }
 }
 const groups={};
 for(const d of days)for(const [key,n] of Object.entries(d.dining?.groups||{}))groups[key]=(groups[key]||0)+n;
 const inventory=Object.entries(groups).map(([key,n])=>key+' '+Number(n.toFixed(1))).join(', ');
 const text=result+' · '+rules.target+' · '+observation+' against '+target+' · Observed '+days.length+' of '+rules.period+' full days.';
 const recovery=c.shortSince!=null?'still below after '+(today-c.shortSince)+' calendar days':
  c.recovered===0?'restored the same day':c.recovered?'longest recovery '+c.recovered+' calendar days':
  c.sampled?'no observed shortage':'no full days observed';
 const evidence=[
  'Drinking stock '+start.water.toFixed(1)+' → '+end.water.toFixed(1)+' L · low '+(c.sampled?c.low.toFixed(1)+' L':'unverified')+' · promise '+rules.reserve+' L · '+recovery,
  'Village crops '+percent(crops)+' · '+sum(days,d=>d.harvest)+' kg harvested · '+(foodCost==null?'purchases unverified':brl(foodCost)+' spent on food'),
  'Hunger on '+hunger+' days · '+(missedMeals==null?'missed meals unverified':missedMeals+' meals missed')+' · '+days.filter(d=>d.illness?.length).length+' nights with illness',
  inventory?'Servings by group · '+inventory:'No recorded food groups',
  'Operating margin '+(margin==null?'unverified':brl(margin))+' · savings '+brl(Math.round(start.money*100))+' → '+brl(Math.round(end.money*100)),
  hours(sum(work,r=>r.paid))+' h paid work · '+hours(sum(work,r=>r.water))+' h hauling · '+missing+' shifts missed · estimated '+brl(Math.round(foregone*100))+' forgone',
  hours(sum(work,r=>r.leisure))+' h with friends and off duty · '+hours(sum(work,r=>r.care))+' h care · '+hours(sum(work,r=>r.teaching))+' h teaching · '+hours(sum(work,r=>r.reciprocal))+' h returning help',
  'Mean fertility of cultivated beds '+percent(start.soil)+' → '+percent(end.soil),
  'Local power '+percent(local)+' · '+days.filter(d=>d.unmet).length+' days with unmet demand · lowest river cleanliness '+percent(river),
  guests+' visitors · '+hours(sum(work,r=>r.hosting))+' h hosting · '+end.owed+' reciprocal days owed'
 ];
 const trials=c.trials||[];
 if(trials.length){
  const total=key=>sum(trials,t=>t[key]);
  const litres=key=>Number(total(key).toFixed(1))+' L';
  evidence.push('Current gardens since approval · '+brl(total('spent'))+' spent · '+Number(total('harvest').toFixed(2))+' kg delivered · '+hours(total('hauling'))+' h hauling',
    'Current gardens since approval · '+litres('fresh')+' fresh · '+litres('reclaimed')+' reclaimed · '+litres('cistern')+' stored rain · '+litres('rain')+' direct rain');
 }
 const stored={start,end,day:today,rules,work:c.work,testimony,text,evidence,dissent:[...new Set(dissent)].slice(0,40),
   achieved,actual,goal,unit,from:c.since+1,completeDays:days.length,next:today+rules.period};
 c.reviews.unshift(stored);c.reviews.length=Math.min(24,c.reviews.length);
 delete c.waterByField;
 c.start=end;resetReserve(c,end.water);c.work={};c.since=Math.max(0,today-1);c.next=today+rules.period;
 return text;
}
