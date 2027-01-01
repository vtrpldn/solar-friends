// What a village does about its youngest and oldest: who minds the small ones, who helps the very
// old get up and wash, the school bus, state pensions, and how families grow.
// Ages and what they mean are in family.js. Nothing here stops play to ask a question.
// Sources and estimates: docs/families.md.
import {KIN,names} from '../residents/roster.js';
import {BABY_NAMES} from '../residents/kin.js';
import {DAY,HOUR,calendar} from './weather.js';
import {isAway} from './away.js';
import {onFoot} from './resident-control.js';
import {shareTime} from './friction.js';
import {rememberShared} from './resident-mind.js';
import {clearDowntime} from './resident-downtime.js';
import {teachingOn} from './village-life.js';
import {foodPortions,servePlate} from './food-storage.js';
import {mood} from './wellbeing.js';
import {keeps,takeWage} from './resident-money.js';
import {transact} from './finances.js';
import {brl} from './money.js';
import {ageOf,birthdayOf,canCarry,canFather,canWork,childrenOf,GROWN,isBaby,isChild,isElder,isSmall,LEAVE_AFTER,needsBed,
 needsHelp,onLeave,parentsOf,platesADay,plateShare,PREGNANCY,relatives,RETIRES,schoolAge,YEAR} from './family.js';

const today=s=>calendar(s.time).absoluteDay;
// True on the one step that passes a multiple of `period`, however long the step is.
const passes=(s,dt,period,offset=0)=>Math.floor((s.time+offset+1e-4)/period)!==Math.floor((s.time-dt+offset+1e-4)/period);
const list=names=>names.length<2?names.join(''):names.slice(0,-1).join(', ')+' and '+names.at(-1);
const asleep=r=>!!r.sleepUntil||r.tentPhase==='inside';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

// ---- School
// The rural bus passes the gate at 06:50 and is back at 12:10: four hours of class and the ride.
export const BUS={from:6,leaves:6.85,back:12+1/6};
export function schoolDay(s,time=s.time){
 const {absoluteDay,month,day}=calendar(time);
 if(absoluteDay%7>=5)return false;
 // Summer holidays from mid December to the end of January, and two weeks in July.
 return !(month===0||month===11&&day>=14||month===6&&day>=13&&day<27);
}
// Somebody wakes them in time to eat and walk to the gate.
const UP=5.25;
export function schoolMorning(s,r){
 if(!schoolAge(s,r))return Infinity;
 const {absoluteDay,hour}=calendar(s.time),at=((absoluteDay+(hour>=UP?1:0))*24+UP-9)*HOUR;
 return schoolDay(s,at)?at:Infinity;
}
/** On the way to town, there, or just back. True while it owns the turn. */
export function awayTurn(s,r,exit,go){
 const a=r.away;
 if(!a)return false;
 if(a.phase==='gone'){
  r.action='outside';
  for(const key of ['hunger','bladder','bowels','hydration'])r.needs[key]=Math.max(85,r.needs[key]);
  if(s.time<a.until)return true;
  // A family's way home after a birth is settled by the daily step.
  if(a.why==='birth')return true;
  r.needs.social=Math.max(85,r.needs.social);r.needs.fun=Math.max(70,r.needs.fun);
  delete r.away;r.action='idle';r.walk=[];r.target=null;
  return true;
 }
 const {hour}=calendar(s.time);
 if(a.why==='school'&&hour>=BUS.leaves+.25){delete r.away;r.walk=[];r.target=null;r.action='idle';return false;}
 r.action='walk';
 if(!go(s,r,exit))return true;
 // The bus leaves when it leaves, early or not.
 if(a.why==='school'&&hour<BUS.leaves){r.action='idle';return true;}
 a.phase='gone';r.walk=[];r.target=null;
 return true;
}
function offToSchool(s,r){
 if(r.away||!schoolAge(s,r)||r.schoolDay===today(s)||!schoolDay(s))return;
 const {hour}=calendar(s.time);
 if(hour<BUS.from||hour>=BUS.leaves)return;
 r.schoolDay=today(s);
 if(r.wellbeing?.ill)return;
 clearDowntime(r);
 r.away={why:'school',phase:'out',until:s.time+(BUS.back-hour)*HOUR};
}

// ---- Minding small children
const TURN=4*HOUR;
export const mindedBy=(s,r)=>s.people.filter(c=>c.minder===r.id);
const load=(s,r)=>mindedBy(s,r).reduce((n,c)=>n+(isBaby(s,c)?2:1),0);
const MOST=3;
const leavesSoon=(s,r)=>{
 const {absoluteDay,hour}=calendar(s.time);
 return hour<11&&!!(r.dayShiftBooked||r.favourBooked||r.outsideJobEnabled&&absoluteDay%7<5&&r.lastOutsideDay!==absoluteDay);
};
// Anyone grown who is here, awake and well. People who need help themselves are not left alone with a child.
function canMind(s,r,{soon=true}={}){
 return !isChild(s,r)&&!needsHelp(s,r)&&!isAway(r)&&!r.outsideWork&&!r.away&&r.action!=='town'&&!r.canoe&&!r.farewell&&
  !r.wellbeing?.ill&&!onFoot(r)&&!asleep(r)&&r.energy>=25&&!teachingOn(s,r,today(s))&&!(soon&&leavesSoon(s,r));
}
/** Who is asked first, lowest first. Kin, then whoever has done least of it, then people with lighter days. */
function mindingScore(s,c,r){
 const kin=parentsOf(s,c).includes(r)?0:relatives(s,c).some(p=>p===r)||parentsOf(s,c).some(p=>relatives(s,p).includes(r))?2:s.mindOwn?100:5;
 return kin+(r.minded||0)/HOUR-(onLeave(s,r)?40:0)-(isElder(s,r)?3:0)-(mindedBy(s,r).length?2:0)+(r.cargo?3:0)+
  (r.job!=null||r.operation!=null?1.5:0)-(r.friendships?.[c.id]||0)/50+(r.workday?.day===today(s)&&r.workday.time>8*HOUR?8:0);
}
// Every quarter of an hour: does each small child who is up have somebody?
function rota(s,say){
 const {hour}=calendar(s.time),up=hour>=5.5&&hour<20.5;
 const small=s.people.filter(c=>isSmall(s,c)).sort((a,b)=>ageOf(s,a)-ageOf(s,b));
 for(const c of s.people)if(c.minder&&!small.includes(c)){delete c.minder;delete c.mindedSince;}
 for(const c of small){
  const baby=isBaby(s,c);
  if(isAway(c)||!baby&&(asleep(c)||!up)){delete c.minder;delete c.mindedSince;continue;}
  const now=s.people.find(r=>r.id===c.minder);
  if(baby&&!up){
   // At night a baby sleeps beside a parent, or beside whoever took them in the evening.
   const near=parentsOf(s,c).find(r=>!isAway(r)&&r.action!=='town')||now||s.people.find(r=>!isChild(s,r)&&!isAway(r));
   if(near&&near!==now){c.minder=near.id;c.mindedSince=s.time;}
   continue;
  }
  const tired=now&&s.time-c.mindedSince>=TURN||now?.workday?.day===today(s)&&now.workday.time>=8*HOUR;
  if(now&&canMind(s,now)&&!(tired&&!onLeave(s,now)))continue;
  const able=s.people.filter(r=>canMind(s,r)),free=able.filter(r=>r===now||load(s,r)+(baby?2:1)<=MOST);
  const pool=free.length?free:able.length?able:s.people.filter(r=>canMind(s,r,{soon:false}));
  const next=pool.map(r=>[r,mindingScore(s,c,r)+(r===now?4:0)]).sort((a,b)=>a[1]-b[1])[0]?.[0];
  if(next){
   if(next!==now){c.minder=next.id;c.mindedSince=s.time;}
   delete c.alone;
  }else{
   delete c.minder;delete c.mindedSince;
   c.alone=(c.alone||0)+.25;
   c.needs.social=Math.max(0,c.needs.social-4);
   if(c.alone===1)say(s,`Nobody is free to look after ${c.name}.`);
  }
 }
 for(const c of small){
  const r=s.people.find(p=>p.id===c.minder);
  if(r&&up&&distance(r,c)<5){
   shareTime(s,r,c,.25);
   c.needs.social=Math.min(100,c.needs.social+3);
  }
 }
}
// The last adult who could stay does not take the bus to town.
export function neededAtHome(s,r){
 const small=s.people.filter(c=>isSmall(s,c)&&!isAway(c));
 if(!small.length||isChild(s,r))return '';
 if(s.people.some(p=>p!==r&&!isChild(s,p)&&!needsHelp(s,p)&&!p.outsideWork&&!p.away&&p.action!=='town'&&!p.canoe&&!p.wellbeing?.ill&&!p.dayShiftBooked))return '';
 return `Somebody has to stay with ${list(small.map(c=>c.name))}.`;
}

// ---- Helping the very old
export const HELP_HOURS=.75;
const ROUNDS=[[7.5,11],[17,21]];
const round=s=>{const {hour}=calendar(s.time);return ROUNDS.findIndex(([a,b])=>hour>=a&&hour<b);};
const helpDue=(s,r)=>needsHelp(s,r)&&!isAway(r)&&round(s)>=0&&!(r.help?.day===today(s)&&r.help.round===round(s)&&r.help.done);
function rounds(s){
 const {absoluteDay:day}=calendar(s.time),n=round(s);
 for(const r of s.people){
  if(!needsHelp(s,r))continue;
  if(r.help&&(r.help.day!==day||r.help.round!==n)){
   // A round nobody came for: they did without.
   // Most of it done counts as done, in a hurry.
   if(!r.help.done&&!isAway(r)&&r.help.left>HELP_HOURS*HOUR/2){r.needs.hygiene=Math.max(0,r.needs.hygiene-25);r.needs.social=Math.max(0,r.needs.social-10);r.missedHelp=(r.missedHelp||0)+1;}
   delete r.help;
  }
  if(n<0)continue;
  r.help??={day,round:n,left:HELP_HOURS*HOUR};
  if(r.help.done||asleep(r))continue;
  const by=s.people.find(p=>p.id===r.help.by);
  if(by&&canMind(s,by,{soon:false}))continue;
  const kin=relatives(s,r);
  const next=s.people.filter(p=>p!==r&&canMind(s,p)&&!mindedBy(s,p).some(c=>isBaby(s,c)))
   .sort((a,b)=>(kin.includes(b)?8:0)-(kin.includes(a)?8:0)+((a.minded||0)-(b.minded||0))/HOUR)[0];
  if(next)r.help.by=next.id;else delete r.help.by;
 }
}
const helping=(s,r)=>s.people.find(p=>p.help?.by===r.id&&!p.help.done&&helpDue(s,p));

/** Stays put while the person who helps them walks over and is at it. */
export function waitsForHelp(s,r){
 const by=r.help?.by&&!r.help.done&&helpDue(s,r)&&s.people.find(p=>p.id===r.help.by);
 return !!by&&by.downtime?.kind==='help'&&!by.needTask;
}

/** What someone's care for others allows now: 'help', 'baby', 'light' or nothing. */
export function careDuty(s,r){
 if(helping(s,r)&&!r.cargo)return 'help';
 const mine=mindedBy(s,r);
 return !mine.length?'':mine.some(c=>isBaby(s,c)||ageOf(s,c)<3)?'baby':'light';
}
const visit=(s,r,kind,label,animation,target,facing)=>{
 r.downtime={kind,animation,label,target,facing,created:s.time,elapsed:0,duration:HOUR/3,arrived:false,sheltered:true,key:kind};
 r.idleGoal=target;r.target=null;r.walk=[];
};
function stayAt(s,r,dt,api){
 const a=r.downtime;
 r.action='relax';
 if(!api.go(r,a.target))return false;
 a.arrived=true;a.elapsed+=dt;
 return true;
}
/** Looking after somebody. True while it owns the turn. */
export function careTurn(s,r,i,dt,api,evening=false){
 const old=helping(s,r);
 if(old){
  if(distance(r,old)>1.6||r.downtime?.kind!=='help'){
   if(r.downtime?.kind!=='help'||distance(r.downtime.target,old)>1.6||s.time-r.downtime.created>HOUR){
    const spot=api.groundSpot(r,old,i);
    if(!spot)return false;
    visit(s,r,'help','Giving '+old.name+' a hand','offer',spot,{x:old.x,z:old.z});
   }
   stayAt(s,r,dt,api);
   return true;
  }
  // Close enough to lend an arm, even where the exact spot is taken.
  r.action='relax';r.walk=[];r.target=null;r.downtime.arrived=true;
  if(old.needTask?.private||asleep(old))return true;
  old.help.left-=dt;
  r.minded=(r.minded||0)+dt;
  if(old.help.left>0)return true;
  old.help.done=true;
  // Help with washing takes the same water as a wash on their own.
  if(api.washFor(old))old.needs.hygiene=95;
  old.needs.social=Math.min(100,old.needs.social+25);
  shareTime(s,r,old,HELP_HOURS);
  clearDowntime(r);
  return true;
 }
 if(evening)return false;
 const mine=mindedBy(s,r);
 if(!mine.length)return false;
 const child=mine[0],baby=mine.find(c=>isBaby(s,c)),a=r.downtime;
 r.needs.fun=Math.min(100,r.needs.fun+dt*.03);
 r.needs.social=Math.min(100,r.needs.social+dt*.03);
 // Walks beside a child who is on the move, such as to the school bus.
 if(!baby&&distance(r,child)>3.5&&(a?.kind!=='mind'||distance(a.target,child)>3.5)||a?.kind!=='mind'||a.elapsed>a.duration||s.time-a.created>180){
  const cycle=r.idleCycle=(r.idleCycle||0)+1;
  const spot=api.groundSpot(r,baby?{x:r.x+(cycle%3-1)*2,z:r.z+(cycle%2?2:-2)}:child,i+cycle);
  if(!spot){r.action='idle';return true;}
  const both=list(mine.map(c=>c.name));
  const [label,animation]=baby?[['Rocking '+baby.name,'breathe'],['Singing to '+baby.name,'listen'],['Walking '+baby.name+' to sleep','look']][cycle%3]:
   [['Playing with '+both,'wave'],['Keeping an eye on '+both,'look'],['Telling '+both+' a story','chat']][cycle%3];
  visit(s,r,'mind',label,animation,spot,baby?null:{x:child.x,z:child.z});
 }
 stayAt(s,r,dt,api);
 return true;
}
/** Hours someone spends on it count as their working day, and toward whose turn it is next. */
export function countMinding(r,dt){r.minded=(r.minded||0)+dt;}

// ---- Children's own days
const GAMES={
 small:[['Stacking stones','tend'],['Chasing leaves','wave'],['Looking for snails','look'],['Drawing in the dust','tend'],['Jumping in place','stretch']],
 child:[['Kicking a ball about','embaixadinhas'],['Drawing','sketch'],['Reading under a tree','ground-read'],['Climbing and balancing','stretch'],['Watching the animals','look'],['Making up a game','wave']],
};
export function childTurn(s,r,i,dt,api){
 offToSchool(s,r);
 if(r.away)return;
 const small=isSmall(s,r),minder=small&&s.people.find(p=>p.id===r.minder),a=r.downtime;
 const strayed=small&&minder&&distance(r,minder)>7&&distance(a?.target||r,minder)>7&&!minder.downtime;
 if(!a||a.kind!=='play'||strayed||a.elapsed>=a.duration||s.rain&&!a.sheltered){
  const cycle=r.idleCycle=(r.idleCycle||0)+1;
  const others=s.people.filter(p=>p!==r&&isChild(s,p)&&!isBaby(s,p)&&!isAway(p)&&!asleep(p));
  const friend=others.sort((x,y)=>distance(r,x)-distance(r,y))[0];
  const home=s.rain&&api.door(r);
  const places=small?[]:api.places(r);
  const near=home||(small?minder||r:friend&&cycle%3?friend:places.length?places[cycle%places.length]:api.camp());
  const spot=api.groundSpot(r,near,i+cycle*3);
  const indoors=!!home,set=GAMES[small?'small':'child'];
  let [label,animation]=indoors?['Playing on the doorstep','look']:set[(cycle+i)%set.length];
  if(friend&&!indoors&&distance(friend,near)<4)label='Playing with '+friend.name;
  const target=spot||{x:r.x,z:r.z};
  r.downtime={kind:'play',key:'play',animation,label,target,created:s.time,elapsed:0,duration:30+cycle%4*12,arrived:false,sheltered:indoors,
   ...(friend&&distance(friend,target)<5?{playmate:friend.id}:{})};
  r.idleGoal=target;r.target=null;r.walk=[];
 }
 const playing=r.downtime;
 r.action='relax';
 if(!api.go(r,playing.target))return;
 playing.arrived=true;playing.elapsed+=dt;
 r.needs.fun=Math.min(100,r.needs.fun+dt*.12);
 const mate=s.people.find(p=>p.id===playing.playmate);
 if(mate&&distance(mate,r)<5){
  r.needs.social=Math.min(100,r.needs.social+dt*.12);
  if(playing.elapsed>=playing.duration)shareTime(s,r,mate,.5);
 }else if(minder||relatives(s,r).some(p=>distance(p,r)<6))r.needs.social=Math.min(100,r.needs.social+dt*.06);
}
/** Sleep is broken with a baby in the bed. */
export const nightFeeds=(s,r)=>mindedBy(s,r).some(c=>isBaby(s,c))?.85:1;
/** A baby is wherever the person holding them is. */
export function babyTurn(s,r,dt){
 const by=s.people.find(p=>p.id===r.minder)||parentsOf(s,r)[0];
 r.job=r.operation=null;r.walk=[];r.target=null;r.cargo=false;r.energy=90;
 if(by&&!isAway(by)&&by.action!=='town'){
  r.x=by.x;r.z=by.z;r.action='carried';
  for(const key of Object.keys(r.needs))r.needs[key]=Math.min(95,r.needs[key]+dt*.5);
  // The bed they share, so that the house counts as lived in.
  r.restSite=by.restSite;
  feedBaby(s,r);
 }else{
  r.action='idle';
  r.needs.hunger=Math.max(0,r.needs.hunger-dt*.1);
 }
}
// From six months a baby has a spoonful of what the others eat, three times a day.
function feedBaby(s,r){
 if(!plateShare(s,r)||s.time-(r.lastMealAt??-DAY)<DAY/3||calendar(s.time).hour<7||!foodPortions(s))return;
 if(servePlate(s,undefined,false,r))r.lastMealAt=s.time;
}

// ---- Money from the state
// One minimum wage a month for anyone retired, paid on the first. The same amount everywhere in
// Brazil; it is their own, like a wage.
export const PENSION=1621;
function pensions(s,say){
 if(s.mode==='sandbox')return;
 const paid=s.people.filter(r=>isElder(s,r)&&!r.farewell);
 for(const r of paid){
  const cents=PENSION*100,own=keeps(s,cents);
  if(own)takeWage(r,own);
  if(cents-own)transact(s,(cents-own)/100,'contributions',`${r.name}: pension`);
 }
 if(paid.length)say(s,`${list(paid.map(r=>r.name))} received their state pension of ${brl(PENSION)}${paid.length>1?' each':''}.`);
}

// ---- Couples and births
const COURTING=30,LIVING=90,CYCLE=28;
const partnerOf=(s,r)=>s.people.find(p=>p.id===r.partner);
const friendship=(a,b)=>a.friendships?.[b.id]||0;
function closest(s,r){
 return s.people.filter(p=>p!==r&&!isChild(s,p)).sort((a,b)=>friendship(r,b)-friendship(r,a))[0];
}
const single=(s,r)=>{const age=ageOf(s,r);return !r.partner&&!r.farewell&&age>=20&&age<60;};
function couples(s,say,note){
 const day=today(s);
 for(const r of s.people){
  const c=r.courting,p=single(s,r)&&closest(s,r);
  const fond=p&&single(s,p)&&closest(s,p)===r&&friendship(r,p)>=64&&friendship(p,r)>=64&&Math.abs(ageOf(s,r)-ageOf(s,p))<=12&&!relatives(s,r).includes(p);
  if(!fond){if(c)delete r.courting;continue;}
  if(c?.id!==p.id){r.courting={id:p.id,day};continue;}
  if(day-c.day<COURTING||s.people.indexOf(r)>s.people.indexOf(p))continue;
  r.partner=p.id;p.partner=r.id;delete r.courting;delete p.courting;
  const text=`${r.name} and ${p.name} are a couple.${r.home!=null&&r.home===p.home?'':' They would like to live in the same home.'}`;
  say(s,text);note(s,'meeting',text,[r.id,p.id]);
  rememberShared(s,r,`${p.name} and I. I think everyone knew before we did.`);
  rememberShared(s,p,`${r.name} and I. It took us a while to say it.`);
 }
 for(const r of s.people){
  const p=partnerOf(s,r);
  if(!p){delete r.together;if(r.partner)delete r.partner;continue;}
  if(r.home==null||r.home!==p.home)delete r.together;else r.together??=day;
 }
}
// Share of couples who conceive in a month of trying, by the mother's age.
const chance=age=>age<35?.2:age<40?.12:.05;
function roll(seed,a,b){
 let x=(seed|0)^Math.imul(a|0,0x45d9f3b)^Math.imul(b|0,0x1b873593);
 x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);
 return ((x^(x>>>16))>>>0)/4294967296;
}
const nextName=s=>BABY_NAMES.find(id=>!s.people.some(r=>r.id===id)&&!s.people.some(r=>r.expecting?.name===id)&&!s.gone?.some(g=>g.id===id));
/** What a couple still waits for before having a child, or an empty list. */
export function waitingFor(s,r){
 const p=partnerOf(s,r),missing=[];
 if(!p)return ['a partner'];
 if(r.home==null||r.home!==p.home)missing.push('a home together');
 if(s.mode!=='sandbox'){
  if(Math.min(mood(s,r),mood(s,p))<60)missing.push('a calmer life here');
  if(foodPortions(s)<3*platesADay(s))missing.push('three days of food in the stores');
 }
 return missing;
}
function hopes(s,say,note){
 const day=today(s);
 for(const r of s.people){
  const p=partnerOf(s,r);
  if(!p||r.expecting||!canCarry(s,r)||!canFather(s,p)||r.together===undefined)continue;
  const since=day-r.together;
  if(since<LIVING||(since-LIVING)%CYCLE||childrenOf(s,r).some(c=>ageOf(s,c)<2)||childrenOf(s,r).length>=3||waitingFor(s,r).length)continue;
  const name=nextName(s);
  if(!name||roll(s.landSeed||0,day,KIN.indexOf(name)+r.id.length*31)>=chance(ageOf(s,r)))continue;
  r.expecting={with:p.id,due:day+PREGNANCY,name};
 }
 for(const r of s.people){
  const e=r.expecting;
  if(!e)continue;
  if(day===e.due-PREGNANCY+84){
   const text=`${r.name} is expecting a baby with ${s.people.find(p=>p.id===e.with)?.name||'someone dear'}. It is due around Day ${e.due+1}.`;
   say(s,text);note(s,'meeting',text,[r.id]);
  }
 }
}
// The birth is at the maternity ward in town. Two nights there, then home with the baby.
function birthTurn(s,say,note,arrive){
 const day=today(s);
 for(const r of [...s.people]){
  const e=r.expecting;
  if(!e||day<e.due)continue;
  if(!r.away){
   if(r.needTask||r.cargo||r.tentPhase||r.sleepUntil||r.outsideWork||r.action==='town'||r.canoe||onFoot(r))continue;
   clearDowntime(r);r.job=r.operation=r.linkJob=null;r.walk=[];r.target=null;
   r.away={why:'birth',phase:'out',until:s.time+2*DAY};
   say(s,`${r.name} is on the way to the maternity ward in town.`);
  }else if(r.away.phase==='gone'&&s.time>=r.away.until){
   delete r.away;r.action='idle';
   const father=s.people.find(p=>p.id===e.with);
   const baby=arrive(e.name,r,{born:day-2,parents:[r.id,...(father?[father.id]:[])]});
   delete r.expecting;
   r.leaveUntil=day+LEAVE_AFTER;
   const text=`${r.name} is home with ${baby.name}, two days old.`;
   say(s,text);note(s,'arrival',text,[r.id,baby.id]);
   for(const p of [r,father])if(p)rememberShared(s,p,`${baby.name} held my finger the whole way home.`);
  }
 }
}

/** Called on the slow steps. `arrive(id, beside, more)` puts a new person in the village. */
export function familyStep(s,dt,{say,note,arrive,join}){
 if(s.stage!=='playing')return;
 if(passes(s,dt,HOUR/4)){rota(s,say);rounds(s);birthTurn(s,say,note,arrive);}
 if(!passes(s,dt,DAY))return;                       // nine in the morning
 const day=today(s);
 for(const r of s.people){
  if(r.minded)r.minded*=.85;                     // about a week's memory of whose turn it was
  if(r.leaveUntil<=day)delete r.leaveUntil;
  if(day>0&&birthdayOf(r)===day%YEAR){
   const age=ageOf(s,r);
   say(s,`${r.name} turns ${age} today.${age===6?` ${r.name} no longer needs minding every minute.`:age===GROWN?` ${r.name} can take on work in the village.`:age===RETIRES?` ${r.name} retires from work in town and will draw a pension.`:''}`);
  }
  if(!needsBed(r)&&!isSmall(s,r)&&join.freeBed(r))delete r.sharesBed;
 }
 if(calendar(s.time).day===0)pensions(s,say);
 couples(s,say,note);
 hopes(s,say,note);
 join.family();
}

const count=n=>n===undefined||Number.isFinite(n)&&n>=0;
export function validFamily(s){
 const known=id=>s.people.some(r=>r.id===id),whole=n=>Number.isInteger(n);
 return (s.mindOwn===undefined||s.mindOwn===true)&&(s.gone===undefined||Array.isArray(s.gone)&&s.gone.length<=12&&s.gone.every(g=>g&&Object.hasOwn(names,g.id)&&whole(g.born)&&Array.isArray(g.parents)))&&
  s.people.every(r=>(r.born===undefined||whole(r.born)&&r.born<=today(s))&&
  (r.parents===undefined||Array.isArray(r.parents)&&r.parents.length<=2&&r.parents.every(id=>Object.hasOwn(names,id)))&&
  (r.minder===undefined||known(r.minder)&&Number.isFinite(r.mindedSince))&&count(r.minded)&&count(r.alone)&&count(r.missedHelp)&&
  (r.partner===undefined||known(r.partner)&&r.partner!==r.id)&&(r.courting===undefined||known(r.courting?.id)&&whole(r.courting.day))&&
  (r.together===undefined||whole(r.together))&&(r.leaveUntil===undefined||whole(r.leaveUntil))&&(r.sharesBed===undefined||r.sharesBed===true)&&
  (r.expecting===undefined||!!r.expecting&&whole(r.expecting.due)&&Object.hasOwn(names,r.expecting.name)&&typeof r.expecting.with==='string')&&
  (r.help===undefined||!!r.help&&whole(r.help.day)&&[0,1].includes(r.help.round)&&Number.isFinite(r.help.left)&&(r.help.by===undefined||known(r.help.by)))&&
  (r.away===undefined||!!r.away&&['school','birth'].includes(r.away.why)&&['out','gone'].includes(r.away.phase)&&Number.isFinite(r.away.until)&&r.away.until<=s.time+2*DAY+1));
}
