// Looking after someone. A friend fetches what is needed, walks over and sits with them for twenty
// minutes: a clean dressing, a plate of food, water, tea for a cold. Whoever can still get about sees
// to their own cut and makes their own tea. Everything used came off a shelf or out of a bed.
import {KIT,HERB_BED,laidUp,needsDressing,needsTea,needsVisit,hurtOf,coldOf,TEA_LASTS} from './health.js';
import {gatherGoods,carryHome} from './errand-goods.js';
import {atOdds,shareTime} from './friction.js';
import {calendar,HOUR} from './weather.js';

const SIT=44,SELF=22,PICK=12,CARE_WATER=1,RETRY=HOUR;
const patientOf=(s,job)=>s.people.find(p=>p.id===job.patient);
const away=p=>p.outsideWork||p.action==='town'||p.canoe||p.farewell;
const attended=(s,p)=>s.people.some(o=>o.errand?.kind==='care'&&o.errand.patient===p.id);
const herbBed=(s,r,api)=>api.sites(HERB_BED).filter(p=>!p.removal&&p.herbs?.sprigs>=1)
 .sort((a,b)=>Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z))[0];
const pause=(s,p)=>s.time<(p.health.careRetry||0);
// Is there anything a visit would bring today?
function visitDue(s,p){
 return laidUp(p)&&!away(p)&&!pause(s,p)&&!attended(s,p)&&(needsVisit(s,p)||needsDressing(s,p));
}
/** Cheap enough to ask every tick, before anyone looks for a route. */
export const careWaiting=s=>s.people.some(p=>p.health&&(visitDue(s,p)||!laidUp(p)&&!away(p)&&!pause(s,p)&&(needsDressing(s,p)||needsTea(s,p))));

function plan(s,r,p,api){
 const dress=needsDressing(s,p),bed=needsTea(s,p)&&herbBed(s,r,api),kit=dress&&api.count(KIT)>=1;
 return {kind:'care',patient:p.id,list:kit?[{id:KIT,n:1}]:[],...(dress?{dress:true}:{}),...(bed?{site:bed.id,tea:'pick'}:{})};
}
export const careErrand={
 find(s,r,api){
  if(!r.health&&!s.people.some(p=>laidUp(p)))return;
  const {hour}=calendar(s.time);
  // A fresh cut cannot wait for morning; company and tea can.
  const day=hour>=6&&hour<21;
  if(r.health&&!laidUp(r)&&!pause(s,r)&&!attended(s,r)&&(needsDressing(s,r)&&(day||hurtOf(r).dressed===undefined)||day&&needsTea(s,r))){
   const job=plan(s,r,r,api);
   if(job.dress||job.tea)return job;
  }
  if(laidUp(r))return;
  for(const p of s.people){
   if(p===r||!visitDue(s,p)||!day&&!(needsDressing(s,p)&&hurtOf(p).dressed===undefined))continue;
   // The closest friend who is free goes. People at odds leave it to somebody else if they can.
   const friends=s.people.filter(o=>o!==p&&!laidUp(o)&&api.free(o))
    .sort((a,b)=>atOdds(s,a,p)-atOdds(s,b,p)||(p.friendships?.[b.id]||0)-(p.friendships?.[a.id]||0)||Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
   if(friends[0]&&friends[0]!==r)continue;
   return plan(s,r,p,api);
  }
  // Nobody well is left: the one who feels least bad is not asked, and everyone fends for themselves.
 },
 step(s,r,job,dt,api){
  const p=patientOf(s,job),self=p===r;
  if(!p||away(p)||!p.health)return carryHome(s,r,job,dt,api);
  const giveUp=()=>{p.health.careRetry=s.time+RETRY;return carryHome(s,r,job,dt,api);};
  if(job.list.length){
   const got=gatherGoods(s,r,job,dt,api,'first aid');
   if(got!=='done'&&job.list.length)return got||giveUp();
   job.time=0;
  }
  if(job.tea==='pick'){
   const bed=api.site(job.site),door=bed?.herbs?.sprigs>=1&&!bed.removal&&api.home(r,bed);
   if(!door)delete job.tea;
   else{
    r.action='walk';
    if(!api.go(s,r,door)){if(r.action==='blocked')delete job.tea;return true;}
    r.action='roadwork';
    if((job.time=(job.time||0)+dt)<PICK)return true;
    bed.herbs.sprigs-=1;job.tea='ready';job.time=0;
   }
  }
  // Someone in bed gets a plate. It is taken, and counted as theirs, at the shelf.
  if(!self&&!job.plate&&p.needs.hunger<75){
   if(!job.noPlate){
    if(!job.shelf){
     const pantry=api.pantry(p),spot=pantry?.spot||api.near(r,s.stock);
     if(spot)job.shelf={x:spot.x,z:spot.z,id:pantry?.site.id||0};else job.noPlate=true;
    }
    if(job.shelf){
     r.action='walk';
     if(!api.go(s,r,{x:job.shelf.x,z:job.shelf.z})){if(r.action==='blocked')job.noPlate=true;return true;}
     job.plate=api.plate(p,job.shelf.id)||undefined;
     if(!job.plate)job.noPlate=true;
    }
   }
  }
  if(!self){
   // They may have got up for the toilet. Follow rather than wait at an empty bed.
   if(!job.at||Math.hypot(job.at.x-p.x,job.at.z-p.z)>3){const at=api.near(r,p);if(!at)return giveUp();job.at={x:at.x,z:at.z};}
   r.action=job.goods?.length?'carry':'walk';
   if(!api.go(s,r,job.at))return r.action==='blocked'?giveUp():true;
  }
  r.action='chat';r.lookAt=self?null:p.id;
  if((job.time=(job.time||0)+dt)<(self?SELF:SIT))return true;
  finish(s,r,p,job,api,self);
  return carryHome(s,r,job,dt,api);
 },
 plan(s,job){
  const p=patientOf(s,job),name=p?.name||'a friend';
  return s.people.find(r=>r.errand===job)===p
   ?{why:job.dress?'This cut needs cleaning and a fresh dressing.':'Guaco tea helps with the cough.',next:'Then back to light work.'}
   :{why:`${name} is in bed and shouldn’t have to get up for everything.`,next:job.dress?'Clean the cut and change the dressing.':'Bring food and water and sit for a while.'};
 },
 label:(s,job)=>s.people.find(r=>r.errand===job)?.id===job.patient?(job.dress?'Dress their own cut':'Make themselves some tea'):`Look after ${patientOf(s,job)?.name||'a friend'}`,
};
function finish(s,r,p,job,api,self){
 const h=p.health,hurt=hurtOf(p),cold=coldOf(p);
 if(job.dress&&hurt?.kind==='cut'&&api.water(CARE_WATER)){
  const kit=job.goods?.find(g=>g.id===KIT);
  hurt.dressed=s.time;
  if(kit){hurt.covered=true;job.goods=job.goods.filter(g=>g!==kit);}
  p.needs.hygiene=Math.max(p.needs.hygiene,40);
 }else if(job.dress)h.careRetry=s.time+RETRY;
 if(job.tea==='ready'&&cold&&api.water(.5))cold.tea=s.time+TEA_LASTS;
 if(self)return;
 h.visited=s.time;
 if(job.plate){p.needs.hunger=Math.max(p.needs.hunger,job.plate);p.lastMealAt=s.time;}
 const drink=Math.max(0,Math.min(1,(100-p.needs.hydration)/40));
 if(drink>.1&&api.water(drink))p.needs.hydration=Math.min(100,p.needs.hydration+drink*40);
 for(const o of [r,p])o.needs.social=Math.min(100,o.needs.social+12);
 shareTime(s,r,p,.75,p.id);
}
export const validCare=(s,job)=>typeof job.patient==='string'&&Array.isArray(job.list)&&(job.tea===undefined||['pick','ready'].includes(job.tea))&&
 (job.plate===undefined||job.plate>0&&job.plate<=100)&&[job.at,job.shelf].every(at=>at===undefined||Number.isFinite(at?.x)&&Number.isFinite(at?.z));
