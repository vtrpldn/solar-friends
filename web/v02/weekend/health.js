// Accidents, colds and what mends them. Illness from unmet needs lives in wellbeing.js; this module
// adds what happens to people who are well looked after too: a cut, a turned ankle, a strained back,
// a cold brought home from town. Care visits are in care-visits.js, the trip to the health post in
// outside-work.js. Nothing here applies in Sandbox, and nobody dies.
//
// Nothing is rolled while the player looks on: accidents come after a stretch of hands-on work whose
// length is settled by the land's seed, and hours that are risky use that stretch up faster.
// Rates, sources and which numbers are estimates: docs/health.md.
import {HOUR,DAY,calendar,rainfallRate} from './weather.js';
import {level} from './resident-decisions.js';
import {growthRate} from './biological-production.js';
import {draw} from './everyday-goods.js';
import {foodPortions} from './food-storage.js';
import {tendedProjects} from './wild-land.js';

export const KIT='first_aid',CARE_ROOM='care-room',HERB_BED='herb-bed';
// One accident in this many hours for someone practised, rested and dry.
export const ACCIDENT_HOURS=3000;
export const RISK={new:3,learning:1.5,tired:1.9,wet:1.5,hurt:1.5,lateHour:.25};
const LEARNING_LEVEL=2;                 // under 160 hours of this work; the first 20 are no safer
export const DEEP=.2;                   // share of cuts that need stitches
export const STITCH_WITHIN=18*HOUR;
export const REDRESS=2*DAY;             // a dressing is changed every second day
const INFECTION={dressed:.04,washed:.08,nothing:.2},SHOWS_AFTER=36*HOUR;
// Hours of proper food, water and rest until better. Rest counts half as much again, except for a back.
export const MENDS={cut:130,deep:330,sprain:400,strain:260,cold:150,infected:130};
const PACE={cut:.9,deep:.6,sprain:.55,strain:.65,cold:.8,infected:.6},TEA_PACE=.9;
const BED={deep:2*DAY,sprain:3*DAY,strain:DAY,cold:DAY,ill:DAY};
// Colds: caught from a day among people in town, or from someone indoors with you at night.
export const TOWN_COLD=.0015,SEASON={winter:1.6,rest:.7};
export const SHARED_ROOM=.06,SAME_VILLAGE=.012,INCUBATION=2*DAY,CATCHING=3*DAY,IMMUNE=60*DAY;
export const TEA_LASTS=DAY;
export const SUPPLY_TARGETS=[0,6,12];
export const HERBS_READY=180,SPRIGS_PER_DAY=.35,SPRIGS_MOST=12;
const SOIL=20,THIRST=1.5;

const story=s=>s.mode!=='sandbox'&&s.stage==='playing';
const idSeed=id=>[...id].reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,7);
const chance=(s,r,...seeds)=>draw(s.landSeed||0,idSeed(r.id),...seeds);
const stretch=(s,r,k)=>-Math.log(1-chance(s,r,k,1));
export const healthOf=(s,r)=>r.health??={risk:0,hurts:0,colds:0};
export const healthPlan=s=>s.health??={rest:true,supplies:SUPPLY_TARGETS[1]};
export const hurtOf=r=>r.health?.hurt;
export const coldOf=r=>r.health?.cold;
/** In bed, or meant to be. Kept up to date every game hour and at the moment of an accident. */
export const laidUp=r=>!!r.health?.bed;

const kindOf=hurt=>hurt.infected&&!hurt.treated?'infected':hurt.deep?'deep':hurt.kind;
export const needsStitches=(s,r)=>!!hurtOf(r)?.deep&&!hurtOf(r).stitched&&s.time-hurtOf(r).since<STITCH_WITHIN;
export const needsClinic=(s,r)=>needsStitches(s,r)||!!hurtOf(r)?.infected&&!hurtOf(r).treated;
export const needsDressing=(s,r)=>{const h=hurtOf(r);return h?.kind==='cut'&&(h.dressed===undefined||s.time-h.dressed>=REDRESS);};
export const needsVisit=(s,r)=>laidUp(r)&&(r.health.visited===undefined||s.time-r.health.visited>=.4*DAY);
export const needsTea=(s,r)=>!!coldOf(r)&&!(coldOf(r).tea>s.time);

// What made an accident likelier just then, the biggest first.
function dangers(s,r,{field,outdoors}){
 const list=[],rank=field?level(r,field):LEARNING_LEVEL;
 if(rank<LEARNING_LEVEL)list.push(['new',RISK.new]);
 else if(rank===LEARNING_LEVEL)list.push(['learning',RISK.learning]);
 if(r.energy<35)list.push(['tired',RISK.tired]);
 if(outdoors&&s.rain)list.push(['wet',RISK.wet]);
 if(r.health?.hurt)list.push(['hurt',RISK.hurt]);
 const hours=(r.workday?.time||0)/HOUR;
 if(hours>8)list.push(['late',1+(hours-8)*RISK.lateHour]);
 return list.sort((a,b)=>b[1]-a[1]);
}
export const WHY={new:'It was work they are still new to.',learning:'They are still learning this work.',tired:'They were worn out.',
 wet:'Everything was wet from the rain.',hurt:'They were already hurt.',late:'It was the end of a long day.'};
const HURTS={cut:{text:'cut their hand',name:'A cut hand'},deep:{text:'cut their hand badly',name:'A deep cut'},
 sprain:{text:'turned their ankle',name:'A sprained ankle'},strain:{text:'strained their back',name:'A strained back'},
 infected:{name:'An infected cut'},cold:{name:'A cold'}};

/** Hands-on work, a tenth of an hour at a time. `what()` tells the job; true when someone got hurt. */
export function workRisk(s,r,dt,what,{say,note}){
 if(!story(s))return false;
 const h=healthOf(s,r);
 h.worked=(h.worked||0)+dt;
 if(h.worked<HOUR/10)return false;
 const job=what(),list=dangers(s,r,job);
 h.risk+=h.worked/HOUR/ACCIDENT_HOURS*list.reduce((n,[,x])=>n*x,1);
 h.worked=0;
 if(h.risk<stretch(s,r,h.hurts)||h.hurt)return false;
 const roll=chance(s,r,h.hurts,2),odds=job.carrying?[.15,.55]:['building','farming','carpentry'].includes(job.field)?[.6,.8]:[.45,.7];
 const kind=roll<odds[0]?'cut':roll<odds[1]?'sprain':'strain';
 h.hurt={kind,since:s.time,care:0,...(kind==='cut'&&chance(s,r,h.hurts,3)<DEEP?{deep:true}:{}),...(list.length?{why:list[0][0]}:{})};
 h.hurts++;h.risk=0;
 settleBed(s,r);
 const text=`${r.name} ${HURTS[kindOf(h.hurt)].text} ${job.label}.${list.length?' '+WHY[list[0][0]]:''}`;
 say(s,text);note(s,'meeting',text,[r.id]);
 return true;
}

// With empty shelves and no money for groceries, someone who is only ill or has a cold gets up and earns.
const BASKET=120,cannotRest=s=>foodPortions(s)<s.people.length&&s.money<BASKET;
function settleBed(s,r){
 const h=r.health;
 if(!h)return;
 const hurt=h.hurt,age=t=>s.time-t;
 const bed=healthPlan(s).rest&&(hurt&&(hurt.infected&&!(hurt.treated&&age(hurt.treated)>DAY)||age(hurt.since)<(BED[hurt.deep?'deep':hurt.kind]||0))||
  !cannotRest(s)&&(h.cold&&age(h.cold.since)<BED.cold||r.wellbeing?.ill&&age(r.wellbeing.ill.since)<BED.ill));
 if(bed)h.bed=true;else delete h.bed;
}
/** Rest first, or light work from the start: the player's choice for the whole village. */
export function setRest(s,rest){healthPlan(s).rest=!!rest;for(const r of s.people)settleBed(s,r);}

const fed=r=>r.needs.hunger>=30&&r.needs.hydration>=35&&r.energy>=30;
const resting=r=>!!(r.sleepUntil||r.tentPhase==='inside');
function mend(s,r,{say,note}){
 const h=r.health,hurt=h.hurt,cold=h.cold;
 if(hurt){
  const kind=kindOf(hurt);
  if(hurt.kind==='cut'&&!hurt.judged&&s.time-hurt.since>=SHOWS_AFTER){
   // By now a dirty wound has turned red, or it has not.
   hurt.judged=true;
   const odds=INFECTION[hurt.covered||hurt.stitched?'dressed':hurt.dressed!==undefined?'washed':'nothing']*(r.needs.hygiene<40?1.5:1);
   if(chance(s,r,h.hurts,4)<odds){
    hurt.infected=true;
    const text=`${r.name}’s cut is red and swollen. It needs the health post in town.`;
    say(s,text);note(s,'meeting',text,[r.id]);
   }
  }
  const slow=kind==='infected'?0:(hurt.deep&&!hurt.stitched?.6:1)*(hurt.kind==='cut'&&needsDressing(s,r)?.7:1);
  if(fed(r))hurt.care+=slow*(resting(r)&&hurt.kind!=='strain'?1.5:1);
  if(hurt.care>=mendsIn(hurt)){delete h.hurt;say(s,`${r.name}’s ${({cut:'hand',sprain:'ankle',strain:'back'})[hurt.kind]} has healed.`);}
 }
 if(cold){
  if(fed(r))cold.care+=resting(r)?1.5:1;
  if(cold.care>=MENDS.cold){delete h.cold;h.coldOver=s.time;say(s,`${r.name} has shaken off the cold.`);}
 }else if(h.caught<=s.time){
  delete h.caught;h.colds++;h.cold={since:s.time,care:0,from:h.caughtFrom||'town'};delete h.caughtFrom;
  say(s,`${r.name} has come down with a cold${h.cold.from==='town'?' picked up in town':''}.`);
 }
}
const mendsIn=hurt=>MENDS[hurt.deep?'deep':hurt.kind]+(hurt.infected?MENDS.infected:0);
const canCatch=(s,r)=>!r.health?.cold&&!(r.health?.caught>=0)&&!(s.time-r.health?.coldOver<IMMUNE);
const catchCold=(s,r,from)=>{const h=healthOf(s,r);h.caught=s.time+INCUBATION;h.caughtFrom=from;};
const bedroom=r=>r.restSite!=null?'s'+r.restSite:r.restTent!=null?'t'+r.restTent:null;
function colds(s,hour){
 const {month,hour:clock}=calendar(s.time),season=month>=4&&month<=7?SEASON.winter:SEASON.rest;
 for(const r of s.people)if((r.outsideWork?.phase==='away'||r.action==='town')&&!r.outsideWork?.farm&&canCatch(s,r)&&chance(s,r,hour,5)<TOWN_COLD*season)catchCold(s,r,'town');
 if(Math.floor(clock)!==3)return;
 const spreading=s.people.filter(r=>coldOf(r)&&s.time-coldOf(r).since<CATCHING);
 for(const r of s.people)for(const o of spreading){
  if(r===o||!canCatch(s,r))continue;
  const close=bedroom(r)!==null&&bedroom(r)===bedroom(o);
  if(chance(s,r,hour,idSeed(o.id),6)<(close?SHARED_ROOM:SAME_VILLAGE))catchCold(s,r,o.id);
 }
}
/** Once a game hour, from a slow step. */
export function healthStep(s,voices){
 if(!story(s))return;
 const hour=Math.floor(s.time/HOUR+1e-7),plan=healthPlan(s);
 plan.hour??=hour;
 if(plan.hour===hour)return;
 plan.hour=hour;
 for(const r of s.people){if(r.health)mend(s,r,voices);if(r.health||r.wellbeing?.ill){healthOf(s,r);settleBed(s,r);}}
 colds(s,hour);
}

const mended=hurt=>Math.min(1,hurt.care/mendsIn(hurt));
/** Share of the usual working pace. It comes back bit by bit as things heal. */
export function healthPace(s,r){
 const {hurt,cold}=r.health||{};
 let pace=1;
 if(hurt){const low=PACE[kindOf(hurt)];pace*=low+(1-low)*mended(hurt);}
 if(cold)pace*=cold.tea>s.time?TEA_PACE:PACE.cold;
 return pace;
}
/** How fast they walk, with or without a load. */
export function walkPace(r,loaded){
 const hurt=r.health?.hurt;
 if(!hurt||hurt.kind==='cut')return 1;
 const low=hurt.kind==='sprain'?.55:loaded?.7:.9;
 return low+(1-low)*mended(hurt);
}
/** Mood lost to being unwell, less when someone looked in during the last day. */
export function healthMood(s,r){
 const {hurt,cold,visited}=r.health||{};
 const bad=(hurt?hurt.kind==='cut'&&!hurt.deep&&!hurt.infected?2:7:0)+(cold?cold.tea>s.time?2:5:0);
 return bad*(s.time-visited<DAY?.5:1);
}
const fullName=hurt=>HURTS[kindOf(hurt)].name;
export function healthLines(s,r){
 const lines=[],{hurt,cold,bed,visited}=r.health||{};
 if(hurt){
  const care=needsStitches(s,r)?'Needs stitches at the health post.':hurt.infected&&!hurt.treated?'Needs the health post in town.':
   hurt.deep&&!hurt.stitched?'Left without stitches, so it heals slowly.':needsDressing(s,r)?'Needs a clean dressing.':'';
  lines.push(`${fullName(hurt)}, ${Math.round(mended(hurt)*100)}% healed.${care?' '+care:''}${hurt.why?' '+WHY[hurt.why]:''}`);
 }
 if(cold){
  const giver=s.people.find(p=>p.id===cold.from);
  lines.push(`A cold${giver?' caught from '+giver.name:cold.from==='town'?' from town':''}, ${Math.round(Math.min(1,cold.care/MENDS.cold)*100)}% over.${cold.tea>s.time?' Guaco tea is easing the cough.':''}`);
 }
 if(hurt||cold)lines.push(bed?'Resting in bed for now.':`Works at ${Math.round(healthPace(s,r)*100)}% pace.`);
 if(bed&&s.time-visited<DAY)lines.push('Somebody has looked in on them today.');
 return lines;
}
export const unwellText=r=>{const {hurt,cold}=r.health||{};return hurt?fullName(hurt):cold?'A cold':r.wellbeing?.ill?'Ill':'';};
export const unwell=r=>!!(r.health?.hurt||r.health?.cold||r.wellbeing?.ill);
/** Too poorly for a meeting or a day's work elsewhere. A cut finger or the end of a cold is not. */
export const poorly=r=>!!r.wellbeing?.ill||laidUp(r);

// Herbs grow on what rain gives them, slower in the dry season, and keep growing back after picking.
export function herbStep(s,sites,dt){
 if(!story(s))return;
 const days=dt/DAY,rain=rainfallRate(s)*days*24;
 for(const p of sites){
  const b=p.herbs??={age:0,sprigs:0,moisture:.6};
  b.moisture=Math.max(0,Math.min(1,b.moisture+(rain-THIRST*days)/SOIL));
  const grow=days*Math.min(1,.25+b.moisture/.4)*growthRate(s,'vegetables');
  if(b.age<HERBS_READY)b.age=Math.min(HERBS_READY,b.age+grow);
  else b.sprigs=Math.min(SPRIGS_MOST,b.sprigs+grow*SPRIGS_PER_DAY);
 }
}
/** How many dressings to order, or 0. `urgent` is worth a drive of its own. */
export function suppliesShort(s,have){
 if(!story(s))return null;
 const {supplies}=healthPlan(s);
 if(!supplies||have>supplies/2)return null;
 return {urgent:have<1&&s.people.some(r=>hurtOf(r)?.kind==='cut')};
}

const amount=n=>Number.isFinite(n)&&n>=0,past=(s,t)=>t===undefined||amount(t)&&t<=s.time;
export function validHealth(s,defs){
 const plan=s.health;
 if(plan!==undefined&&!(plan&&typeof plan.rest==='boolean'&&SUPPLY_TARGETS.includes(plan.supplies)&&(plan.hour===undefined||Number.isInteger(plan.hour)&&plan.hour>=0)))return false;
 for(const p of tendedProjects(s,defs)){
  const b=p.herbs;
  if(b!==undefined&&!(p.key===HERB_BED&&b&&amount(b.age)&&b.age<=HERBS_READY&&amount(b.sprigs)&&b.sprigs<=SPRIGS_MOST&&amount(b.moisture)&&b.moisture<=1))return false;
 }
 return s.people.every(({health:h})=>{
  if(h===undefined)return true;
  if(!h||!amount(h.risk)||!Number.isInteger(h.hurts)||h.hurts<0||!Number.isInteger(h.colds)||h.colds<0||h.worked!==undefined&&!amount(h.worked))return false;
  if(!past(s,h.visited)||!past(s,h.coldOver)||h.caught!==undefined&&!(amount(h.caught)&&h.caught<=s.time+INCUBATION)||h.bed!==undefined&&h.bed!==true)return false;
  const {hurt,cold}=h;
  if(hurt!==undefined&&!(hurt&&['cut','sprain','strain'].includes(hurt.kind)&&amount(hurt.since)&&past(s,hurt.since)&&amount(hurt.care)&&
   [hurt.dressed,hurt.treated,hurt.stitched].every(t=>past(s,t))&&(hurt.kind==='cut'||!hurt.deep&&!hurt.infected)&&(hurt.why===undefined||Object.hasOwn(WHY,hurt.why))))return false;
  return cold===undefined||!!(cold&&amount(cold.since)&&past(s,cold.since)&&amount(cold.care)&&typeof cold.from==='string'&&(cold.tea===undefined||amount(cold.tea)));
 });
}
