import {isChild,needsHelp} from './family.js';
import {isToilet,toiletSpace,toiletWaste} from './sanitation.js';
import {personalVisit} from './personal-hobbies.js';
import {lunchPlace,shareLunch} from './shared-lunch.js';
import {onFoot} from './resident-control.js';
import {rememberAssignment} from './resident-decisions.js';
import {COMMUNITY,LEISURE_KINDS} from '../library/community-defs.js';
import {atOdds,talkDue,friendToCheer,makingAmends} from './friction.js';
import {feelOf,moodFit,VENUE_FEEL,enjoyVenue} from './venue-feel.js';
import {acceptInvitation,visitorsAt,reserveLeisure,invited,leisureClosed,shareLeisure,sitePosition} from './leisure.js';
import {hydrationStep,drinkWater,needsDrinkingWater} from './hydration.js';
import {gatheringFor,attend} from './village-life.js';
import {foodPortions,servePlate} from './food-storage.js';
import {fullnessOf} from './diet.js';
import {profileFor,leisureRank} from './resident-personality.js';
import {breakThreshold} from './wellbeing.js';
import {enjoyHobby,committed, conversationPartners, conversationFor, finishConversation, finishPersonalTime} from './resident-mind.js';
import {ensureHydrology,extractWater} from './hydrology.js';
import {nodeIndex} from './wild-land.js';
import { useWater } from './infrastructure.js';
export const NEED_KEYS=['hunger','bladder','bowels','hygiene','social','fun','hydration'];
// The clock starts at 09:00 and advances 0.45 game minutes per second.
import {observeAppetite} from './meal-evidence.js';
import {journal} from './village-progress.js';
export function mealTime(s,r) {
 const hour=(9+s.time*.45/60)%24;
 const window=(hour>=6.5&&hour<8.5)||(hour>=12&&hour<14)||(hour>=18&&hour<20);
 // A late meal or an emergency snack also counts: do not eat twice in quick succession.
 return window && (r.lastMealAt==null || (s.time-r.lastMealAt)*.45>=180);
}
const clamp=n=>Math.max(0,Math.min(100,n));
export function ensureNeeds(r,i=0) {
  i%=5;
  if(!r.needs)r.needs={hunger:76+i*3,bladder:82-i*5,bowels:88-i*3,hygiene:90-i*2,social:78+i*3,fun:82-i*2};
  r.needs.hydration??=100;
  return r.needs;
}
export function needMeters(r) {
 const n=ensureNeeds(r);
 return [['Energy',r.energy],['Hydration',n.hydration],['Fullness',n.hunger],['Toilet comfort',Math.min(n.bladder,n.bowels)],['Hygiene',n.hygiene],['Social',n.social],['Fun',n.fun]];
}
// Sources for these rates and the task lengths below: docs/people-times.md.
const REST_RATES={hunger:.055,bladder:.15,bowels:.022,hygiene:.018,social:.035,fun:.025};
const WORK_RATES={...REST_RATES,hygiene:.075,fun:.055};
const DECAYING_NEEDS=Object.keys(REST_RATES);
export function decayNeeds(s,r,i,dt) {
 const n=ensureNeeds(r,i), working=['build','produce','install','carry','collect','roadwork'].includes(r.action);
 const rates=working?WORK_RATES:REST_RATES, personal=profileFor(r).rates;
 const factor=r.tentPhase==='inside'?.35:1;
 hydrationStep(s,r,dt);
 for(const key of DECAYING_NEEDS)n[key]=clamp(n[key]-rates[key]*dt*factor*(personal[key]||1));
 observeAppetite(s,r,dt);
 if(r.tentPhase==='inside') {n.fun=clamp(n.fun+dt*.04);return;}
}
const ACTION={hydration:'drink',hunger:'eat',bladder:'toilet',bowels:'toilet',hygiene:'wash',social:'chat',fun:'play',gather:'chat'};
// A stay at a gathering is renewed while the event lasts, so friends still break for needs.
// Seconds; one is 27 game seconds. Breakfast and supper take 20 minutes, a wash 6.
const DURATIONS={hydration:2,hunger:45,bladder:6,bowels:10,hygiene:14,social:18,fun:44,gather:160};
function release(r) {
 r.needTask=null;r.walk=[];r.target=null;r.lookAt=null;
 r.toiletSite=null;r.washSite=null;r.toiletTime=0;r.washTime=0;r.action='idle';
}
export function cancelNeed(s,r) {
 const partner=s.people.find(p=>p.id===r.needTask?.partner);
 if(partner?.needTask?.partner===r.id)release(partner);
 release(r);
}
function assign(s,r,kind,spot,details={}) {
 rememberAssignment(s,r);
 r.downtime=null;
 r.job=null;r.workSpot=null;r.linkJob=null;r.operation=null;r.supplyGoal=null;
 r.walk=[];r.target=null;r.idleGoal=null;r.idleUntil=0;
 r.needBlocked=null;r.action=ACTION[kind];r.needTask={kind,target:spot,elapsed:0,duration:DURATIONS[kind],created:s.time,...details};
 if(kind==='hygiene')r.washSite=details.site;
 if(kind==='bladder'||kind==='bowels')r.toiletSite=details.site;
}
// When someone is below the hydration warning threshold, leave a half-litre
// drink at the source. Recheck after walking because supplies can change.
export function canWash(s,node){
 return node.water[0]>=1 && node.capacity[2]-node.water[2]>=.8 &&
   (node.water[0]>=1.5 || !s.people.some(needsDrinkingWater));
}
// What a resident on a break looks for. The Comfort view measures the walk to the same places.
export const SERVICES={
 toilet:(s,node,kind='bowels')=>isToilet(node.kind) && toiletSpace(node)>=toiletWaste(s.infrastructure,node,kind),
 wash:(s,node)=>['home','wash-station','eco_toilet','camp'].includes(node.kind) && canWash(s,node),
 leisure:(s,node)=>LEISURE_KINDS.includes(node.kind)&&!(s.rain&&node.kind==='hammock'),
};
// Food can be in the stores and still out of this resident's reach, behind a blocked
// door for example. After a failed try they see to thirst and rest before looking again.
const MEAL_RETRY=60;
export const mealToTry=(s,r)=>foodPortions(s)>0 && !((r.noMealUntil||0)>s.time);
// Never start a break that the same emergency would cancel next tick.
// Leave time for a walk and a 20-minute meal before acute hunger.
// Interrupt discretionary activities only if a serving actually exists.
const mealDue=(s,n,r)=>n.hunger<22&&mealToTry(s,r);
function urgentNeed(s,n,r){
 return n.hydration<10 || n.bladder<10 || n.bowels<10 || mealDue(s,n,r);
}
// Called before movement so an unladen resident can stop heading to a job.
// A return-phase job can be between loads: only actual carried cargo defers
// a break. Otherwise urgent toilet needs and exhaustion can trap a worker in
// repeated sleep/exit loops while the uncollected goods remain safely at site.
export function chooseNeed(s,r,i,api) {
 const physical=['hunger','bladder','bowels','hydration'];
 if(r.needTask?.hobby && s.rain)cancelNeed(s,r);
 if(r.needTask?.animation==='rede' && (s.rain || !s.infrastructure.nodes[r.needTask.site]?.enabled))cancelNeed(s,r);
 if(r.needTask?.slot!=null){
   const p=(api.sites||s.projects).find(p=>p.id===r.needTask.site);
   if(leisureClosed(s,p)||sitePosition(p)!==r.needTask.sitePosition)cancelNeed(s,r);
 }
 if(r.needTask && !physical.includes(r.needTask.kind) && urgentNeed(s,ensureNeeds(r,i),r))cancelNeed(s,r);
 if(r.needTask && s.time-r.needTask.created>240){cancelNeed(s,r);r.needRetryAt=s.time+15;}
 if(r.needTask || r.tentPhase || r.cargo || r.action==='town' || s.stage!=='playing' || (r.energy<25 && Math.min(ensureNeeds(r).hunger,ensureNeeds(r).bladder,ensureNeeds(r).bowels,ensureNeeds(r).hydration)>=15 && !mealDue(s,r.needs,r)) || (r.needRetryAt||0)>s.time)return;
 const n=ensureNeeds(r,i);
 const temperament=profileFor(r).temperament;
 // Start drinking before thirst becomes an alert, leaving time to reach a source.
 // Allow an early group meal only with a day in reserve after everyone eats.
 // The usual between-meal threshold still applies at every hour.
 const earlyMeal=mealTime(s,r) && (s.mode==='sandbox' || !s.foodPolicy?.automatic ||
   foodPortions(s)>=4*s.people.length);
 // Save a late trip to the pantry by eating before a long sleep. Leave
 // scarce portions to people already hungry, and wait three hours after
 // the last meal before making a special trip for supper.
 const hour=(9+s.time*.45/60)%24;
 const supper=hour>=18&&hour<24&&n.hunger<42&&foodPortions(s)>=s.people.length&&
   (r.lastMealAt==null||s.time-r.lastMealAt>=400);
 const threshold=k=>breakThreshold(s,r,k,k==='hydration' ? 70 : k==='social' ? (committed(r)?35:temperament.socialAt) : k==='fun' ? temperament.breakAt-(makingAmends(s,r)?10:0) : k==='hunger' && earlyMeal ? 80 : k==='hunger' && supper ? 42 : 30);
 const child=isChild(s,r);
 const physicalOnly=r.outsideWork || r.energy<25 || urgentNeed(s,n,r);
 const pending=NEED_KEYS.filter(k=>(!physicalOnly || physical.includes(k)) && n[k]<threshold(k) &&
   (k!=='social' || (r.mind?.quietUntil||0)<=s.time) &&
   // Children find their own company and games. The very old wash when somebody gives them an arm.
   !((child || r.downtime?.kind==='help') && (k==='social'||k==='fun')) && !(k==='hygiene' && needsHelp(s,r)))
   .sort((a,b)=>(physical.includes(b)&&n[b]<15?1:0)-(physical.includes(a)&&n[a]<15?1:0)||n[a]/threshold(a)-n[b]/threshold(b)||(b==='hydration')-(a==='hydration'));
 // A festa, the roda or a course to teach comes before work, after bodily needs.
 const gathering=gatheringFor(s,r);
 // Only a pressing bodily need keeps a friend away: wanting dinner or a drink soon does not.
 if(gathering && r.energy>=25 && !r.outsideWork && !physical.some(k=>n[k]<25)){
  // Performers use the same reachable, reserved positions as a casual
  // visit. Friends without a stage position dance around the gathering.
  const station=gathering.venue && reserveLeisure(s,r,gathering.venue,api.route);
  if(station){
    assign(s,r,'gather',station.target,{gathering:gathering.id,...station});
    return;
  }
  const spot=api.groundSpot(r,gathering.centre,i+2);
  if(spot){assign(s,r,'gather',spot,{gathering:gathering.id,label:gathering.label,animation:gathering.animation,facing:{x:gathering.centre.x,z:gathering.centre.z}});return;}
 }
 if(!physicalOnly && !child && r.offDuty!=='care' && !pending.some(k=>physical.includes(k))){
  // Two people with something to settle talk as soon as both can stop.
  const other=talkDue(s,r);
  if(other && inviteConversation(s,r,i,api,{only:other}))return;
  const visit=acceptInvitation(s,r,api.sites||s.projects,api.route);
  if(visit){assign(s,r,'fun',visit.target,visit);return;}
  // Nobody has to be lonely themselves to sit down with a friend who is.
  const low=!committed(r) && friendToCheer(s,r);
  if(low && inviteConversation(s,r,i,api,{only:low}))return;
 }
 if(!pending.length){r.needBlocked=null;return;}
 const nodes=nodeIndex(s.infrastructure).live;
 const free=node=>!s.people.some(p=>p!==r && (p.needTask?.site===node.id || node.kind==='hammock' && p.downtime?.site===node.id));
 const choose=(predicate,leisure=false)=>{
   const venue=node=>leisure&&COMMUNITY[node.kind]?.leisure;
   const site=node=>(api.sites||s.projects).find(p=>p.id===node.id);
   const favorites=profileFor(r).favorites;
   const rank=node=>{
     if(venue(node)&&visitorsAt(s,site(node)).some(p=>p!==r&&atOdds(s,r,p)))return favorites.length+1;
     if(venue(node)&&invited(s,site(node)))return -2;
     if(venue(node)&&s.people.some(p=>(r.friendships?.[p.id]||0)>=24&&
         (p.needTask?.site===node.id||p.downtime?.site===node.id)))return -1;
     const rank=leisureRank(favorites,node.kind);
     return rank<0?favorites.length:rank;
   };
   const candidates=nodes.filter(a=>a.enabled && predicate(a) && (venue(a)||free(a))).sort((a,b)=>
     rank(a)-rank(b)||Math.hypot(a.x-r.x,a.z-r.z)-Math.hypot(b.x-r.x,b.z-r.z));
   for(const node of candidates){
     if(venue(node)){
       const visit=reserveLeisure(s,r,site(node),api.route);
       if(visit)return {node,spot:visit.target,visit};
       continue;
     }
     const spot=api.serviceSpot(node,r);if(spot && api.route(r,spot))return {node,spot};
   }
   return null;
 };
 for(const kind of pending) {
  if(kind==='hydration'){
   const facility=choose(node=>node.water[0]>=.5&&!['coop','goat_pasture','wetland'].includes(node.kind));
   if(facility){assign(s,r,kind,facility.spot,{site:facility.node.id,label:'Drinking water',animation:'eat'});return;}
   continue;
  }
  if(kind==='hunger') {
   if(!mealToTry(s,r))continue;
   const pantry=api.pantry?.(r);
   const lunch=lunchPlace(s,r,i,api);
   if(lunch){
     const pickup=pantry?.spot||api.groundSpot(r,s.stock,i);
     if(pickup){
       assign(s,r,kind,pickup,{lunch,shelf:pantry?.site.id,label:'Getting lunch',animation:'eat',duration:60+lunch.comfort*10});
       return;
     }
   }
   if(pantry){
    assign(s,r,kind,pantry.spot,{shelf:pantry.site.id,label:pantry.label,animation:'eat',facing:pantry.siteCenter});
    return;
   }
   const place=api.mealPlace?.(r),spot=api.groundSpot(r,place||s.stock,i);
   if(spot){assign(s,r,kind,spot,{label:place?(place.key==='camp-kitchen'?'Eating by the camp kitchen':'Eating at the table canopy'):'Preparing and eating a camp meal',animation:'eat',...(place?{facing:{x:place.x,z:place.z}}:{})});return;}
  }
  if(kind==='bladder'||kind==='bowels') {
   const waste=node=>toiletWaste(s.infrastructure,node,kind);
   const facility=choose(node=>SERVICES.toilet(s,node,kind));
   if(facility) {assign(s,r,kind,facility.spot,{site:facility.node.id,private:true,label:kind==='bowels'?'Using the toilet':'Taking a pee break',animation:kind==='bowels'?'toilet':'pee',waste:waste(facility.node)});return;}
   // The fallback has its own private spot, but shares the camp's sealed waste tank.
   const camp=s.infrastructure.nodes[0];
   const reserved=s.people.reduce((sum,p)=>sum+(p.needTask?.latrine!=null?p.needTask.waste:0),0);
   if(!camp?.enabled || toiletSpace(camp)-reserved<waste(camp))continue;
   if(s.gear){
    const latrine=api.latrine(r);
    if(!latrine)continue;
    assign(s,r,kind,latrine.site,{latrine:s.gear.indexOf(latrine),private:true,label:'Using the screened latrine',animation:kind==='bowels'?'toilet':'pee',waste:waste(camp)});
    return;
   }
   const spot=api.groundSpot(r,api.camp(),i+8,true);
   if(spot) {assign(s,r,kind,spot,{label:'Using the temporary camp latrine',animation:kind==='bowels'?'toilet':'pee',waste:waste(camp)});return;}
  }
  if(kind==='hygiene') {
   const facility=choose(node=>SERVICES.wash(s,node));
   if(facility) {assign(s,r,kind,facility.spot,{site:facility.node.id,private:facility.node.kind==='home',label:facility.node.kind==='home'?'Bathing at home':'Washing up',animation:facility.node.kind==='home'?'bathe':'wash'});return;}
   const bank=ensureHydrology(s).river>=1 && api.river(r);
   const spot=bank && api.groundSpot(r,bank,i);
   if(spot){assign(s,r,kind,spot,{river:true,label:'Washing by the river',animation:'bathe'});return;}
  }
  if(kind==='social') {
   if(inviteConversation(s,r,i,api))return;
   // Nobody is free to talk, but there may be company to join at a table or a stage.
   const table=choose(node=>COMMUNITY[node.kind]?.leisure && visitorsAt(s,(api.sites||s.projects).find(p=>p.id===node.id)).some(p=>p!==r&&!atOdds(s,r,p)),true);
   if(table?.visit){assign(s,r,'fun',table.spot,table.visit);return;}
  }
  if(kind==='fun') {
   const facility=choose(node=>SERVICES.leisure(s,node),true);
   if(facility?.node.kind==='hammock' && !s.rain){
    assign(s,r,kind,facility.spot,{site:facility.node.id,label:'Reading in the rede',animation:'rede'});return;
   }
   if(facility?.visit){assign(s,r,kind,facility.spot,facility.visit);return;}
   const hobby=!facility && !s.rain && personalVisit(s,r,null);
   const spot=facility?.spot || (hobby && api.groundSpot(r,r,i+3)) || api.groundSpot(r,api.camp(),i+3);
   if(spot){
    if(hobby){
      assign(s,r,kind,spot,{hobby:true,label:hobby.label,animation:hobby.animation});
      return;
    }
    const place=facility?.node.kind,fire=place==='fire-circle',reading=['reading-room','outdoor-classroom','community-hall'].includes(place);
    assign(s,r,kind,spot,{site:facility?.node.id,label:fire?'Sitting by the fire':reading?'Reading for a while':'Taking a stretching break',animation:fire?'fire-sit':reading?'read':'stretch',facing:fire?{x:facility.node.x,z:facility.node.z}:null});return;
   }
  }
 }
 r.needBlocked=['bladder','bowels'].includes(pending[0]) ? 'Waiting for a toilet or camp latrine service' : pending.includes("hydration") ? "Needs reachable clean water; carry some to a tank" : pending.includes("hunger") && !(foodPortions(s)>0) ? "Hungry: no food in stores" : pending[0]==="social" ? "Waiting for a friend to have a break" : "Looking for somewhere to meet this need";
 r.needRetryAt=s.time+12;
}
// Someone asked to a talk comes unless they are away, asleep, carrying something or in need.
function canStop(r){
 return !r.canoe && !r.needTask && !r.cargo && !r.tentPhase && !r.sleepUntil && !r.outsideWork && !r.welcome && !r.stockRun && !r.unpack &&
   !['town','rest'].includes(r.action) && r.energy>=35 && ['hunger','hydration','bladder','bowels'].every(k=>r.needs[k]>=30);
}
// Both needed and spontaneous conversations share the same consent, travel,
// completion, and cancellation rules. Fireside invitations stay local.
export function inviteConversation(s,r,i,api,{center=null,near=null,idleOnly=false,only=null,friend=null}={}) {
 if(r.canoe || r.needTask || r.cargo || r.tentPhase || r.sleepUntil || r.action==='town' || r.outsideWork || r.energy<35 || (!only && (r.mind?.quietUntil||0)>s.time))return false;
 // `friend` is the one the walking player speaks to, already standing where they will talk.
 // `only` is a friend this resident was asked to settle something with.
 for(const partner of friend?[friend]:only?[only].filter(p=>canStop(p)):conversationPartners(s,r)) {
  if(onFoot(partner))continue;
  if(idleOnly && (committed(partner) || (partner.walk.length && !partner.downtime)))continue;
  if(near && Math.hypot(partner.x-near.x,partner.z-near.z)>4)continue;
  // Meet on nearby open ground. Distant friends use camp as a landmark.
  const local=!center && Math.hypot(r.x-partner.x,r.z-partner.z)<=10;
  const midpoint=local && {x:(r.x+partner.x)/2,z:(r.z+partner.z)/2};
  const spot=friend ? {x:r.x,z:r.z} : (local && api.groundSpot(r,midpoint,i)) || api.groundSpot(r,center||api.camp(),i);
  const other=spot && api.groundSpot(partner,spot,i+1);
  if(spot&&other&&Math.hypot(spot.x-other.x,spot.z-other.z)<=2.5){
   const conversation=conversationFor(s,r,partner);
   assign(s,r,'social',spot,{partner:partner.id,conversation,label:`Talking with ${partner.name} about ${conversation.topic}`,animation:'chat'});
   assign(s,partner,'social',other,{partner:r.id,conversation,label:`Talking with ${r.name} about ${conversation.topic}`,animation:'chat'});
   r.lookAt=partner.id;partner.lookAt=r.id;return true;
  }
 }
 return false;
}
function countMeal(s,r,api){
 const j=journal(s);
 // The count starts again every day, so earlier days say whether this is really the first.
 if(!j.meals++&&!j.days.some(d=>d.meals))api.firstMeal?.(r);
}
// A task owns its route until completion. Needs improve through actions, never
// merely because a destination was selected. Food and water settle exactly once.
export function advanceNeed(s,r,dt,api) {
 const task=r.needTask;if(!task)return false;
 if(s.time-task.created>240 || (r.energy<12 && !['hunger','bladder','bowels','hydration'].includes(task.kind))) {cancelNeed(s,r);r.needRetryAt=s.time+15;return false;}
 const node=task.site==null?null:s.infrastructure.nodes[task.site];
 if(task.site!=null && !node?.enabled){cancelNeed(s,r);r.needRetryAt=s.time+5;return false;}
 r.action=ACTION[task.kind];
 if(!api.go(r,task.target))return true;
 if(task.lunch){
  if(!task.plated){
    const pantry=task.shelf&&s.projects.find(p=>p.id===task.shelf&&!p.removal);
    const plate=!(task.shelf&&!pantry)&&servePlate(s,pantry,true,r);
    if(!plate){
     release(r);r.needBlocked='No serving left here. Looking for food elsewhere.';r.needRetryAt=s.time+3;r.noMealUntil=s.time+MEAL_RETRY;return true;
    }
    api.ate?.(r,pantry);
    // Settle the portion at pickup. Interrupting the walk cannot erase it.
    task.plated=true;
    countMeal(s,r,api);
    r.lastMealAt=s.time;r.needs.hunger=Math.max(r.needs.hunger,fullnessOf(plate));
    r.needs.bladder=clamp(r.needs.bladder-5);r.needs.bowels=clamp(r.needs.bowels-4);
    task.target=task.lunch.target;
    task.facing=task.lunch.facing;
    task.label=task.lunch.label;
    api.go(r,task.target);
    return true;
  }
  shareLunch(s,r,task,dt);
 }
 if(task.partner) {
  const partner=s.people.find(p=>p.id===task.partner);
  if(!partner?.needTask || partner.needTask.partner!==r.id){release(r);return false;}
  if(Math.hypot(partner.x-task.target.x,partner.z-task.target.z)>2.5 || partner.walk.length)return true;
 }
 if(task.kind==='gather' && !attend(s,r,task.gathering,dt)){release(r);r.needRetryAt=s.time+3;return false;}
 // Company and enjoyment build while they are there, not only when they leave.
 if(task.kind==='gather'&&!task.duty){r.needs.social=clamp(r.needs.social+dt*.5);r.needs.fun=clamp(r.needs.fun+dt*.4);}
 task.elapsed+=dt;
 if(task.hobby)enjoyHobby(s,r,task);
 if(task.slot!=null)shareLeisure(s,r,task,dt);
 else if(task.kind==='fun' && VENUE_FEEL[node?.kind])enjoyVenue(r,node.kind,dt,s.people.some(p=>p!==r&&(p.needTask||p.downtime)?.site===task.site&&!p.walk.length));
 if(r.action==='toilet')r.toiletTime=task.elapsed;
 if(r.action==='wash')r.washTime=task.elapsed;
 if(task.elapsed<task.duration)return true;
 // The stock may have changed during the walk. A failed visit should
 // neither satisfy a need nor count as a completed activity in the history.
 const retry=message=>{
  release(r);r.needBlocked=message;r.needRetryAt=s.time+3;
  return true;
 };
 const n=r.needs;
 if(task.kind==='hydration'){
  if(drinkWater(s,task.site,.5))n.hydration=Math.min(100,n.hydration+20);
  else return retry('Drinking source emptied. Carry water to a tank.');
 } else if(task.kind==='hunger') {
  if(!task.plated){
  const shelf=task.shelf && s.projects.find(p=>p.id===task.shelf&&!p.removal);
  const plate=!(task.shelf&&!shelf)&&servePlate(s,shelf,true,r);
  if(!plate){r.noMealUntil=s.time+MEAL_RETRY;return retry('No serving left here. Looking for food elsewhere.');}
  api.ate?.(r,shelf);
  countMeal(s,r,api);
  r.lastMealAt=s.time;n.hunger=Math.max(n.hunger,fullnessOf(plate));n.bladder=clamp(n.bladder-5);n.bowels=clamp(n.bowels-4);
  }
 } else if(task.kind==='hygiene') {
  if(task.river){
   if(ensureHydrology(s).river<1)return retry('Not enough river water to wash.');
   const used=extractWater(s,'river',1);
   s.infrastructure.account.waterReceived+=used;
   s.infrastructure.account.waterUsed+=used;
  }else if(!node||!canWash(s,node)||!useWater(s,node.id,1))return retry('Washing needs fresh water and space for greywater.');
  n.hygiene=task.river?78:95;r.cleanedAtWork=r.work;
 } else if(task.kind==='bladder'||task.kind==='bowels') {
  const tank=node||s.infrastructure.nodes[0];
  if(!tank?.enabled || tank.capacity[3]-tank.water[3]<task.waste)return retry('Waiting for space in a toilet tank.');
  tank.water[3]+=task.waste;
  s.infrastructure.account.waterReceived+=task.waste;
  n[task.kind]=95;n.hygiene=clamp(n.hygiene-8);r.toiletAt=s.time;
 } else if(task.kind==='social') {
  n.social=95;n.fun=clamp(n.fun+15);
  const partner=s.people.find(p=>p.id===task.partner);
  if(partner?.needTask?.partner===r.id){finishConversation(s,r,partner,task.conversation);partner.needs.social=95;partner.needs.fun=clamp(partner.needs.fun+15);release(partner);partner.needRetryAt=s.time+3;}
 } else if(task.kind==='gather'&&!task.duty) {n.social=Math.max(n.social,90);n.fun=Math.max(n.fun,85);
 } else {
  // A place's character decides how complete a break is.
  const place=node&&VENUE_FEEL[node.kind]?node.kind:null;
  n.fun=Math.max(n.fun,place?Math.min(95,78+60*feelOf(place).fun*moodFit(r,place)):95);
  finishPersonalTime(s,r,task.label || 'Taking a break');}
 if(task.kind!=='social'){r.needHistory??={};r.needHistory[task.kind]=(r.needHistory[task.kind]||0)+1;}
 release(r);r.needRetryAt=s.time+3;
 return true;
}
export function validNeeds(r) {
 return r.needs===undefined || (r.needs && NEED_KEYS.filter(k=>k!=='hydration'||r.needs.hydration!==undefined).every(k=>Number.isFinite(r.needs[k])&&r.needs[k]>=0&&r.needs[k]<=100));
}
