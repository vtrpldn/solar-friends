// Only observations made during play are recorded. Old saves start where
// they were opened, without inventing a founding date or past performance.
import {platesADay} from './family.js';
import {closeDining,validDining} from './meal-evidence.js';
import {calendar,DAY,HOUR} from './weather.js';
import {foodPortions} from './food-storage.js';
import {waterReserve} from './basic-needs.js';
import {keeperOf} from './resident-personality.js';

const dayOf=s=>calendar(s.time).absoluteDay;
export function journal(s){
  return s.fieldNotes??={version:1,since:s.time,day:dayOf(s),entries:[],days:[],years:[],meals:0,imports:0,harvest:0};
}
export function note(s,kind,text,people=[]){
  const j=journal(s);
  j.entries.unshift({time:s.time,kind,text:text.slice(0,400),people});
  j.entries.length=Math.min(120,j.entries.length);
}
// A reply can only follow a recorded event. It never schedules or pays for a visit.
export function suggestion(s){
  const j=s.fieldNotes;
  if(!j)return;
  const food=j.concern;
  const recent=j.entries.find(e=>e.kind==='welcome');
  const options=[
    food?.met!==undefined&&{id:'pantry',time:food.at,speaker:food.speaker},
    j.orchard!==undefined&&{id:'orchard',time:j.orchard,speaker:keeperOf(s.people,'orchard')?.id},
    recent&&{id:'welcome',time:recent.time,speaker:recent.people[0]}
  ];
  return options.filter(x=>x&&s.people.some(r=>r.id===x.speaker)&&
    x.time>(j.considered?.[x.id]??-1)).sort((a,b)=>b.time-a.time)[0];
}
export function acknowledge(s,offer){
  if(!offer||suggestion(s)?.time!==offer.time||suggestion(s)?.id!==offer.id)return;
  (s.fieldNotes.considered??={})[offer.id]=offer.time;
}
export function followFood(s,speaker){
  const j=journal(s);
  if(j.concern || !s.people.some(r=>r.id===speaker))return;
  j.concern={speaker,start:dayOf(s)};
  note(s,'meeting','Agreed to check whether there is enough in stores for tomorrow.',[speaker]);
}
export function observeDay(s){
  const j=journal(s);
  if(s.time<(j.day+1)*DAY-9*HOUR-1e-7)return;
  const day=dayOf(s);
  if(day===j.day)return;
  const food=foodPortions(s), people=s.people.length, water=waterReserve(s).litres;
  const grid=s.infrastructure?.grid?.imported??0;
  const used=s.infrastructure?.account?.consumed??0;
  const record={
    day:j.day,foodBought:j.foodBought||0,dining:closeDining(s),hungryTime:j.hungryTime||0,diet:s.diet||{},complete:day===j.day+1&&j.since<=s.time-DAY+1e-6,meals:j.meals,food,people,water,grid,used,
    illness:s.people.filter(r=>r.wellbeing?.ill).map(r=>r.name),
    river:s.nature?.clean??null,curtailed:s.infrastructure?.account?.curtailed??0,
    generated:s.infrastructure?.account?.generated??0,
    hungry:!!j.hungry,unmet:!!j.unmet,cover:s.nature?.corridor??0,
    money:s.money,imports:j.imports,harvest:j.harvest
  };
  delete s.diet;delete s.dining;delete j.hungryTime;delete j.foodBought;
  j.days.push(record);
  if(j.days.length>365)j.days.shift();
  Object.assign(j,{meals:0,hungry:false,unmet:false,imports:0,harvest:0,day});
  if(day%365===0){
    j.years.push({day,people,food,money:s.money});
    if(j.years.length>20)j.years.shift();
    note(s,'anniversary',people+' people lived here at the end of year '+day/365+'.');
  }
  const c=j.concern;
  if(c&&c.met===undefined&&day>c.start){
    if(food>=platesADay(s)){
      c.met=day;c.at=s.time;
      note(s,'meeting',food+' portions in stores for '+people+' residents at midnight.',[c.speaker]);
    }else if(c.review===undefined){
      c.review=day;
      note(s,'meeting','At midnight we had '+food+' of the '+platesADay(s)+' portions discussed at the roda.',[c.speaker]);
    }
  }
}

const topics=['food','power','habitat','income','community','orders'];
const kinds=['meeting','welcome','orchard','order','anniversary','gathering','arrival'];
const stories=['pantry','orchard','welcome'];
const count=n=>Number.isSafeInteger(n)&&n>=0;
const amount=n=>Number.isFinite(n)&&n>=0;
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const validFlags=row=>[row.hungry,row.unmet].every(x=>x===undefined||typeof x==='boolean');

export function validJournal(s){
  if(s.hideGuide!==undefined&&typeof s.hideGuide!=='boolean')return false;
  if(s.recordPriority!==undefined&&!topics.includes(s.recordPriority))return false;
  const j=s.fieldNotes;
  if(!validDining(s.dining))return false;
  if(j===undefined)return true;
  if(j?.foodBought!==undefined&&!count(j.foodBought))return false;
  if(!object(j)||j.version!==1||!amount(j.since)||j.since>s.time)return false;
  const start=calendar(j.since).absoluteDay;
  const moment=t=>amount(t)&&t>=j.since&&t<=s.time;
  const resident=id=>s.people.some(p=>p.id===id);
  if(!count(j.day)||j.day<start||j.day>dayOf(s)||!validFlags(j))return false;
  const diet=x=>x===undefined||object(x)&&Object.entries(x).every(([key,n])=>['grown','bought','gathered','animal','starting','unknown'].includes(key)&&amount(n));
  if(!diet(s.diet)||!Array.isArray(j.days)||!j.days.every(d=>d&&validDining(d.dining)&&
    (d.foodBought===undefined||count(d.foodBought))&&diet(d.diet)&&
    (d.illness===undefined||Array.isArray(d.illness)&&d.illness.every(name=>typeof name==='string'))&&
    (d.complete===undefined||typeof d.complete==='boolean')&&
    (d.hungryTime===undefined||amount(d.hungryTime))))return false;
  if(!count(j.meals)||!amount(j.imports)||!amount(j.harvest))return false;
  for(const t of [j.orchard,j.camp])if(t!==undefined&&!moment(t))return false;
  const rows=(a,max,keys)=>Array.isArray(a)&&a.length<=max&&a.every((x,i)=>
    object(x)&&count(x.day)&&x.day>=start&&x.day<=j.day&&(!i||x.day>a[i-1].day)&&
    count(x.people)&&x.people>0&&x.people<=40&&amount(x.money)&&keys.every(k=>amount(x[k])));
  if(!rows(j.days,365,['food','water','cover','used','grid','generated','imports','harvest'])||
     !j.days.every(d=>d.day<j.day&&validFlags(d)&&count(d.meals)))return false;
  if(!rows(j.years,20,['food'])||j.years.some(y=>y.day%365!==0))return false;
  if(j.considered!==undefined&&(!object(j.considered)||!Object.entries(j.considered)
    .every(([id,t])=>stories.includes(id)&&moment(t))))return false;
  const c=j.concern;
  if(c!==undefined){
    if(!object(c)||!resident(c.speaker)||!count(c.start)||c.start<start||c.start>j.day)return false;
    if(c.review!==undefined&&(!count(c.review)||c.review<=c.start||c.review>j.day))return false;
    if(c.met===undefined){if(c.at!==undefined)return false;}
    else if(!moment(c.at)||calendar(c.at).absoluteDay!==c.met||c.met<=(c.review??c.start)||c.met>j.day)return false;
  }
  return Array.isArray(j.entries)&&j.entries.length<=120&&j.entries.every((e,i)=>
    object(e)&&moment(e.time)&&(!i||e.time<=j.entries[i-1].time)&&kinds.includes(e.kind)&&
    typeof e.text==='string'&&e.text.length<=400&&Array.isArray(e.people)&&e.people.length<=40&&
    e.people.every(resident)&&new Set(e.people).size===e.people.length);
}
