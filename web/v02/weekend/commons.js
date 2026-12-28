// A proposal is permission to perform one exact action. It neither modifies a
// project nor reserves a bed. The simulation checks physical feasibility again
// when it calls implement, at normal speed and during Advance days.
import {calendar,DAY,HOUR} from './weather.js';
import {CELL_MIN,MAP_CELLS} from './map-size.js';
import {householdWater} from './reserve.js';
import {keeperOf,profileFor} from './resident-personality.js';
import {meetingConcern} from './resident-mind.js';
import {strainOf,SPEAK_UP} from './wellbeing.js';
import {atOdds} from './friction.js';
import {purchaseCategory} from './supplier-stock.js';
import {foodReserve} from './food-storage.js';
import {lookAround} from './newcomer-visit.js';
import {gardenEstimate,trialSize} from './garden-estimate.js';
import {suggestion} from './village-progress.js';
import {defaults,validRules,validTerms,terms,commitments} from './commons-policy.js';
import {baseline,review,observeReserve,resetReserve} from './commons-review.js';

export {commitments,methods,subjects,targets,defaults,validCommons,stuckDecision} from './commons-policy.js';
export {review,recordDuty} from './commons-review.js';

const active=new WeakMap();
const today=s=>calendar(s.time).absoluteDay;
const copy=data=>JSON.parse(JSON.stringify(data));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const voters=s=>s.people.filter(r=>!r.farewell);
const memberIds=s=>voters(s).map(r=>r.id);
const available=r=>!r.farewell&&!r.wellbeing?.leaving&&!r.wellbeing?.ill;
const home=r=>r.outsideWork?.phase!=='away'&&r.action!=='town'&&!r.canoe;
const aside=answer=>answer?.startsWith('Stand aside');
const objection=answer=>answer&&answer!=='yes'&&!aside(answer);
const insert=(array,row,max=32)=>{array.unshift(row);if(array.length>max)array.length=max;};
const unique=xs=>[...new Set(xs)];
const role=(s,id)=>s.people.find(r=>r.id===id)?.name||id;
const subjectActions=['bed','bulk','resize','fitting','remove','move','rotation','buy','renew','line','resume','remainder','repurpose','renewal','fell','waterPlan','service'];
const waterSubjects=['bed','bulk','resize','rotation','renewal','waterPlan'];
const members=s=>Object.fromEntries(voters(s).map(r=>[r.id,r.joinedWeek??-1]));
const drinkingFloor=(s,p)=>Math.max(p.rules.reserve,s.commons.rules.reserve);

export function found(s,rules=defaults()){
 if(s.mode==='sandbox'||s.commons||!validRules(rules))return false;
 delete s.foundingPending;
 s.commons={version:1,start:baseline(s),rules:copy(rules),serial:0,queue:[],history:[],decisions:[],reviews:[],
   since:today(s),next:today(s)+rules.period+1,low:householdWater(s),work:{},roster:memberIds(s),members:members(s),
   assigned:[],trials:[],usedPlots:[],suggestions:[]};
 return true;
}

export function adoptRules(s,p){
 const c=s.commons;
 if(active.get(s)!==p||p.type!=='rules'||!validRules(p.args[0]))return 'The current agreement must approve the new terms.';
 if(!same(p.rules,c.rules))return 'The founding terms have changed. Submit a fresh amendment.';
 if(same(c.rules,p.args[0]))return 'These terms are already in force.';
 if(c.reviews[0]?.day!==today(s)&&(c.since<today(s)||Object.keys(c.work).length))review(s,{amended:true});
 c.rules=copy(p.args[0]);
 c.since=today(s);c.next=c.since+c.rules.period+1;c.start=baseline(s);resetReserve(c,c.start.water);
 return '';
}

function plotCells(x,z,size,rot){
 const [w,d]=rot%2?[size[1],size[0]]:size,keys=[];
 for(let j=0;j<d;j++)for(let i=0;i<w;i++)keys.push((z+j-CELL_MIN)*MAP_CELLS+x+i-CELL_MIN);
 return keys;
}

// An optional charter clause can let the player try one modest crop. Repeat
// requests, even after demolition, are lasting decisions. An active proposal
// must pass its own gate, never this fast path.
export function standingTrial(s,x,z,size,rot,plan,cost){
 const c=s.commons;
 if(!c?.rules.trialCells||active.has(s)||plan?.rotation!=='rest'||size[0]*size[1]>c.rules.trialCells||
    !Number.isFinite(cost)||cost<0||cost>=c.rules.limit||cost>s.money)return false;
 const keys=new Set(plotCells(x,z,size,rot));
 if(c.usedPlots?.some(k=>keys.has(k))||c.queue.some(p=>p.type==='field'&&plotCells(...p.args).some(k=>keys.has(k))))return false;
 const p={type:'field',args:[x,z,size,rot,plan],rules:c.rules,cap:Math.round(cost*100),subjects:['land','spending','water']};
 if(plan.irrigation!==false&&(householdWater(s)<c.rules.reserve+gardenEstimate(s,x,z,size,rot,plan).demand||!s.people.some(r=>canHaul(s,r))))return false;
 return voters(s).every(r=>home(r)&&response(s,r,p)==='yes');
}

export function signTrial(s,site,cap,once){
 const c=s.commons,p=active.get(s),field=s.projects.find(item=>item.id===site);
 if(!field?.fieldSize||!c||c.trials.some(t=>t.site===site))return;
 const {x,z,rotation=0,fieldSize:size,plantingPlan:plan}=field;
 const floor=p?Math.max(p.mandate?.reserve??0,drinkingFloor(s,p)):c.rules.reserve;
 c.trials.push({site,cap,spent:0,once,reserve:floor,proposal:p?.id??null,
   footprint:[x,z,...size,rotation],crops:[...(plan?.crops||[])],irrigation:plan?.irrigation!==false,day:today(s)});
 c.usedPlots=unique([...(c.usedPlots||[]),...plotCells(x,z,size,rotation)]);
 if(p)p.site=site;
 else{
  // Standing approvals have no ballot. Keep their entry aligned with the
  // decision history without inventing individual votes.
  const label='Standing permission · field '+site+' for one harvest · R$'+(cap/100).toFixed(2);
  const decision={type:'field',site,id:++c.serial,revision:1,day:today(s),label,cap,
   args:[x,z,size,rotation,plan],rules:copy(c.rules),result:'One harvest under the founding agreement',
   subjects:['land','spending',...(plan.irrigation===false?[]:['water'])],eligible:[],replies:{}};
  insert(c.decisions??=[],copy(decision));
  insert(c.history,'Day '+(today(s)+1)+' · '+label);
 }
}

// Never redirect a load already in transit. Check only when claiming a fresh
// discretionary garden run. Loss of the last volunteer requires a new rota.
export function canHaul(s,r){
 const c=s.commons;
 if(!c)return true;
 if(!available(r)||r.outsideWork||r.dayShiftBooked||r.favourBooked)return false;
 if((c.teamRequired||c.assigned.length)&&!c.assigned.includes(r.id))return false;
 const {absoluteDay,hour}=calendar(s.time);
 return !(r.outsideJobEnabled&&absoluteDay%7<5&&r.lastOutsideDay!==absoluteDay&&hour<12);
}

function references(p){
 if(p.type==='productionTarget'||subjectActions.includes(p.type))return [p.args[0]];
 if(p.type==='link')return [p.args[1],p.args[2]];
 if(p.type==='welcome')return [p.args[1]];
 return [];
}

function siteTerms(s,p){
 if(p.type==='productionSetting'){
  const [key,value]=p.args;
  const model=['automatic','dailyBudget','restockBudget'].includes(key)?s.upkeep:s;
  return [model?.[key]??(typeof value==='boolean'?true:0)];
 }
 if(p.type==='connection'){
  const l=s.infrastructure?.links.find(v=>v.id===p.args[0]);
  return l?[l.kind,l.from,l.to]:[];
 }
 return references(p).map(id=>{
  const site=s.projects.find(v=>v.id===id);
  if(!site)return [id,null];
  const terrain=[id,site.key,site.x,site.z,site.rotation??0,site.fieldSize?.slice()||null,site.removal?.mode||null];
  // No growth, weather or storage data here. Only changes to voted terms
  // invalidate a reply. Natural feasibility is checked by the action handler.
  if(p.type==='productionTarget')terrain.push(site.replenish?.recipe??null,site.replenish?.target??0);
  if(['rotation','bulk','bed'].includes(p.type)){
   const ids=p.type==='bed'?[p.args[1]]:p.args[1];
   terrain.push(ids.map(i=>{
    const b=site.cultivation?.beds[i];
    return b?[b.crop,b.rotation||null,b.density,b.irrigation]:null;
   }));
  }
  return terrain;
 });
}

function workers(p){
 if(p.type==='rota')return p.args[0];
 if(p.type==='shift'||p.type==='dayShift')return [p.args[0]];
 if(p.type==='remedy')return p.args[2]||[];
 return [];
}

function describe(s,p){
 const [first,,size,,plan]=p.args;
 const reasons=[],alternatives=[];
 const assigned=workers(p);
 const homes=references(p);
 p.affected=unique([...assigned,...s.people.filter(r=>homes.includes(r.home)).map(r=>r.id)]);
 // First the plain reason this is for everyone and not the player alone.
 const limit=Math.round(s.commons.rules.limit*100),living=s.people.filter(r=>!r.farewell&&homes.includes(r.home));
 if(p.type==='rules')reasons.push('A change to the agreement is for everyone to decide.');
 else if(p.subjects.includes('membership'))reasons.push('A new member shares everyone’s food, water and housing.');
 else if(HOMES.includes(p.type)&&living.length)reasons.push(living.map(r=>r.name).join(' and ')+(living.length===1?' lives':' live')+' here.');
 else if(assigned.length)reasons.push('It needs a yes from '+assigned.map(id=>role(s,id)).join(', ')+' in person.');
 else if(p.cap>=limit)reasons.push('It costs more than the R$ '+s.commons.rules.limit+' the village spends without asking.');
 else if(p.type==='field')reasons.push('On a dry day it needs more water than the tanks can spare above the '+drinkingFloor(s,p)+' L kept for drinking.');
 if(p.type==='productionTarget')alternatives.push('Queue one batch or choose a smaller target.');
 if(p.type==='field'){
  if(plan.irrigation!==false){
   alternatives.push('Use rain only.','Add storage before irrigating.');
   p.affected=unique([...p.affected,...s.people.filter(r=>r.outsideJobEnabled||s.commons.assigned.includes(r.id)).map(r=>r.id)]);
  }
  if(size[0]>2||size[1]>2)alternatives.push('Reduce the plot to one harvest.');
 }
 if(p.type==='welcome'){
  const n=s.people.length+1+(s.community?.arrivals||[]).filter(a=>a.id!==first&&a.day<=today(s)+30+(size||0)).length;
  reasons.push('With accepted arrivals, '+n+' people need '+3*n+' portions and '+3*n+' L for one day.');
  // Pending invitations are a scenario, never a commitment or a reserved bed.
  const earlier=new Set(s.commons.queue.filter(q=>q.id<p.id&&q.type==='welcome'&&
    (q.args[2]||0)<=(size||0)&&q.args[0]!==first&&
    !s.community?.arrivals?.some(a=>a.id===q.args[0])).map(q=>q.args[0]));
  if(earlier.size){
   const total=n+earlier.size,need=total*3,short=Math.max(0,need-foodReserve(s));
   reasons.push('If earlier invitations also go ahead, '+total+' people need '+need+' portions and '+need+' L.'+
     (short?' Short by '+short+' portions today.':''));
  }
  alternatives.push('Offer a later date or replenish the pantry.');
 }
 if(p.type==='rota')alternatives.push('Choose volunteers who are home on shift days.');
 p.reasons=reasons;p.alternatives=alternatives;
}

// Most of what the player asks for simply happens. The group meets about a
// few things: who joins, the agreement itself, a home somebody lives in, one
// expense above the village's limit, a field the drinking water cannot spare,
// and duties that need a named person's own yes.
const PERSONAL=['rota','shift','dayShift','remedy','judgment'];
const ALWAYS=['rules','welcome','delay','track',...PERSONAL];
const HOMES=['remove','move','repurpose'];
export function weighty(s,type,args,cap=0){
 const c=s.commons;
 if(!c||s.mode==='sandbox')return false;
 if(ALWAYS.includes(type))return true;
 if(HOMES.includes(type))return s.people.some(r=>!r.farewell&&r.home===args[0]);
 if(cap>=Math.round(c.rules.limit*100))return true;
 if(type==='purchase')return c.rules.target==='Buy no food'&&purchaseCategory(args[0])==='household';
 if(type==='field'&&args[4]?.irrigation!==false)
  return householdWater(s)<c.rules.reserve+gardenEstimate(s,args[0],args[1],args[2],args[3],args[4]).demand;
 return false;
}
// Prices drift between asking and doing. The village agreed to the thing, so
// a tenth more than the quote it heard still stands.
export const QUOTE_LEEWAY=.1;
export const withinQuote=(p,cents)=>cents<=Math.round(p.cap*(1+QUOTE_LEEWAY));
// How many members must sit down before a meeting can decide.
export const quorum=s=>Math.floor(voters(s).length/2)+1;
const heard=p=>p.heard===p.revision;
// Something new to talk about calls the village together that evening.
export const agendaTonight=s=>!!s.commons?.queue.some(p=>!heard(p)&&!p.failure&&!(p.postponed>s.time));

export function gate(s,type,args,subjects,label,estimate=0,asker='Player'){
 const c=s.commons;
 if(!c||s.mode==='sandbox')return '';
 const applying=active.get(s),cap=Math.round(estimate*100);
 if(!Number.isSafeInteger(cap)||cap<0)return 'The village needs a valid quote before deciding.';
 const nested=type==='dayShift'&&applying?.type==='remedy'&&applying.args[1]==='shift'&&applying.args[2]?.includes(args[0])||
   type==='bed'&&applying?.type==='bulk'&&applying.args[0]===args[0]&&applying.args[1].includes(args[1])&&same(applying.args[2],args[2]);
 if(applying&&(nested||applying.type===type&&same(applying.args,args))){
  if(!withinQuote(applying,cap))return 'The price rose by R$'+((cap-applying.cap)/100).toFixed(2)+' since the village agreed. Ask again at the new price.';
  if(!nested&&subjects.some(k=>!applying.subjects.includes(k)))return 'The proposal now involves another agreement. Submit it again.';
  return '';
 }
 if(!weighty(s,type,args,cap))return '';
 if(applying)return 'Action changed. Seek approval for the new terms.';
 let p=c.queue.find(p=>p.type===type&&same(p.args,args));
 // Refresh a failed quote only when the player requests the action again.
 // A field's explicit cap is editable and must never increase automatically.
 if(p?.failure&&type!=='field'&&cap>p.cap){
  p.cap=cap;p.label=label;p.subjects=unique(subjects);
  revise(s,p,args);
 }
 if(!p){
  if(c.queue.length>=32)return 'Review open proposals in Neighbours first.';
  const terms={type,args:copy(args),subjects:unique(subjects),rules:copy(c.rules),cap};
  if(!validTerms(terms))return 'Check the terms before requesting agreement.';
  const proposal=type==='field'&&c.suggestions?.find(v=>v.crop&&args[4].crops.includes(v.crop));
  p={...terms,label,id:++c.serial,revision:1,at:s.time,proposer:proposal?.proposer||asker,
    eligible:memberIds(s),replies:{},generated:{},status:WAITING,delegate:false};
  p.sites=siteTerms(s,p);describe(s,p);c.queue.push(p);authorize(s,p);
 }
 return 'For the village to decide · '+p.label+'. '+whenHeard(s)+'.';
}

const WAITING='On the agenda for the next meeting';
// When the village will next sit down together, for messages and cards.
export function whenHeard(s){
 const {absoluteDay,hour}=calendar(s.time),tonight=hour<18.5;
 const day=absoluteDay+(tonight?0:1);
 return 'They meet '+(day%7===6?'at the Sunday roda':tonight?'this evening at 18:00':'tomorrow evening at 18:00');
}
export function revise(s,p,args){
 if(!s.commons?.queue.includes(p)||!validTerms({...p,args}))return false;
 delete p.postponed;delete p.failure;delete p.waiting;delete p.allowTrial;delete p.mandate;delete p.ballot;delete p.heard;
 if(p.type==='field'){
  // Keep what was first asked and what was said about it beside the new plan.
  if(!same(args,p.args))p.original??={args:copy(p.args),replies:copy(p.replies),cap:p.cap,revision:p.revision};
  p.subjects=p.subjects.filter(k=>k!=='water');
  if(args[4].irrigation!==false)p.subjects.push('water');
 }
 p.args=copy(args);p.at=s.time;p.revision++;p.replies={};p.generated={};p.results={};
 p.status=WAITING;p.delegate=false;p.sites=siteTerms(s,p);
 describe(s,p);authorize(s,p);return true;
}

export function authorize(s,p,allowTrial=false){
 if(!s.commons?.queue.includes(p)||!validTerms(p))return 'Check the proposed terms.';
 if(p.ballot&&p.ballot!==terms(p))return revise(s,p,p.args)?'':'Check the proposed terms.';
 p.delegate=true;p.allowTrial=p.type==='field'&&!!allowTrial;
 p.mandate={terms:terms(p),revision:p.revision,cap:p.cap,reserve:drinkingFloor(s,p),smaller:p.allowTrial};
 delete p.postponed;delete p.failure;
 describe(s,p);
 return '';
}

// The planners retry every few seconds. Once the player turns a purchase
// down they stay quiet for a week. Asking for it by hand still works.
const DECLINED_DAYS=7;
export const declined=(s,material)=>(s.commons?.declined?.[material]??0)>today(s);
export function closeProposal(s,p,result){
 const c=s.commons;
 if(!c.queue.includes(p))return;
 if(result==='Withdrawn'&&p.type==='purchase'&&p.proposer==='Automatic')(c.declined??={})[p.args[0]]=today(s)+DECLINED_DAYS;
 const dissent=s.people.filter(r=>objection(p.replies[r.id])).map(r=>r.name+' — '+p.replies[r.id]);
 const decision=copy({id:p.id,type:p.type,day:today(s),revision:p.revision,label:p.label,replies:p.replies,eligible:p.eligible||memberIds(s),
  result,proposer:p.proposer,subjects:p.subjects,reasons:p.reasons||[],alternatives:p.alternatives||[],affected:p.affected||[],
  args:p.args,site:p.site,original:p.original,cap:p.cap,rules:p.rules,amendment:p.amendment,results:p.results});
 insert(c.decisions??=[],decision);
 insert(c.history,['Day '+(today(s)+1),p.label,result,...dissent].join(' · ').slice(0,6000));
 c.queue=c.queue.filter(q=>q!==p);
}
function response(s,r,p,visit){
 const [x,z,size,rot,plan]=p.args,c=s.commons,water=householdWater(s),floor=drinkingFloor(s,p);
 const work=c.work[r.id]||{},protectedByRota=c.assigned.length&&!c.assigned.includes(r.id);
 if(p.type==='field'&&plan.irrigation!==false){
  const risk=water<floor+gardenEstimate(s,x,z,size,rot,plan).demand;
  if(risk&&r===keeperOf(voters(s),'water')&&plan.rotation!=='rest')return 'Protect drinking water. Try one harvest first.';
  if(risk&&r.outsideJobEnabled&&!protectedByRota&&size[0]*size[1]>18)return 'Extra hauling competes with my paid shift. Reduce the plot.';
  if(water<floor&&r.needs?.hydration<35)return 'I need drinking water before we irrigate.';
  if(!protectedByRota&&work.missed&&work.water>HOUR)return 'I already missed a shift while carrying water. Agree on cover first.';
 }
 if(p.type==='field'&&plan.irrigation===false&&r===keeperOf(voters(s),'water')&&water<floor)return 'Stand aside — I prefer storage before planting.';
 if(p.type==='welcome'){
  const role={food:'food',water:'water',toilet:'wash',mood:'company',past:'shelter'};
  for(const check of visit.blockers)if(r===keeperOf(voters(s),role[check.id]))return check.text+'. Include the people already coming.';
  if(!size&&!protectedByRota&&work.water>=4*HOUR&&r.outsideJobEnabled)return 'Extra drinking water will cost me time. Stagger the move or offer a rota.';
 }
 if(p.type==='delay'&&profileFor(r).interests.includes('community')&&c.rules.commitment===commitments[2])
  return 'Stand aside — I would rather keep our original invitation.';
 if(p.type==='judgment'&&z==='Kept'){
  const prior=c.reviews.find(v=>v.day===x);
  if(prior?.work[r.id]?.missed&&prior.rules.commitment===commitments[0])return 'I missed paid work. I want to revisit fairness.';
  if(prior?.dissent?.some(v=>v.startsWith(r.name+' ')))return 'I still want the group to address my concern from that review.';
  if(prior?.rules.commitment===commitments[2]&&prior.dissent?.some(v=>v.startsWith('No visiting'))&&r===keeperOf(voters(s),'company'))
   return 'No guests came. How did we keep our welcome promise?';
 }
 if(workers(p).includes(r.id)){
  if(!available(r)&&!(p.type==='shift'&&!z))return 'I cannot take this duty now.';
  const paidShift=p.type==='dayShift'||p.type==='shift'&&z||p.type==='remedy'&&z==='shift';
  if((p.type==='rota'||paidShift)&&strainOf(r,'rest')>=SPEAK_UP)return 'Please let me rest before I take another duty.';
  if(p.type==='rota'){
   if(r.outsideJobEnabled&&work.missed)return 'I missed a shift. Please find another volunteer.';
   const tension=s.people.find(other=>x.includes(other.id)&&r!==other&&atOdds(s,r,other));
   if(tension)return 'I need to talk with '+tension.name+' before sharing a rota.';
  }
  if(paidShift&&c.assigned.includes(r.id)&&c.assigned.every(id=>workers(p).includes(id)))
   return 'No designated carrier would be left. Offer another volunteer before this shift.';
 }
 if(p.type==='rules'&&x.reserve<floor&&water<floor&&r===keeperOf(voters(s),'water'))return 'Restore drinking supplies before cutting our reserve.';
 if(['remove','move','repurpose'].includes(p.type)&&r.home===x)return 'I live here. Help me move before changing my home.';
 if(p.type==='fell'&&c.rules.target==='Clean river'&&profileFor(r).interests.includes('nature')){
  const tree=s.projects.find(v=>v.id===x);
  if(tree&&s.nature?.reaches?.[Math.floor(tree.z/8)]?.load>0)return 'Keep cover beside the polluted reach while it recovers.';
 }
 if(p.type==='productionTarget'&&p.subjects.includes('water')&&water<floor&&r===keeperOf(voters(s),'water'))
  return 'Restore drinking supplies before committing water to repeated batches.';
 const extraWater=p.type==='bed'||p.type==='bulk'?size.irrigation||size.density>1:
  p.type==='resize'?s.projects.find(v=>v.id===x)?.fieldSize?.reduce((a,b)=>a*b)<z[0]*z[1]:
  p.type==='waterPlan'?z==='balanced':waterSubjects.includes(p.type);
 if(extraWater&&water<floor&&r===keeperOf(voters(s),'water')&&z!=='rainfed'&&z!=='conserve')
  return 'Rebuild our drinking stock before adding irrigation.';
 const groceries=p.type==='remedy'&&z==='stock'||p.type==='purchase'&&purchaseCategory(x)==='household'||
   p.type==='foodPlan'&&(x==='emergencyFood'&&z||x==='foodPurchaseBudget'&&z>(s.foodPurchaseBudget??0)||x==='foodReserveDays'&&z>(s.foodReserveDays??1.5));
 if(groceries&&c.rules.target==='Buy no food'&&foodReserve(s)>=s.people.length*3&&r===keeperOf(voters(s),'food'))
  return 'Keep our no-buying promise while we still have a day of food.';
 if(p.subjects.includes('spending')&&p.cap>s.money*70&&r===keeperOf(voters(s),'food'))return 'Keep money for groceries.';
 return 'yes';
}

function syncMembers(s){
 const c=s.commons,now=members(s),current=Object.keys(now);
 if(same(now,c.members))return;
 const previous=c.members||{};
 const changed=id=>!Object.hasOwn(now,id)||Object.hasOwn(previous,id)&&previous[id]!==now[id];
 if(c.assigned.length)c.teamRequired=true;
 c.assigned=c.assigned.filter(id=>!changed(id));
 c.members=now;c.roster=current;
 for(const p of c.queue){
  for(const id of Object.keys(p.replies))if(changed(id)){
   delete p.replies[id];if(p.generated)delete p.generated[id];
  }
  p.eligible=current;
 }
}

// Replies are given face to face. `present` are the members sitting at a
// meeting. Without it nothing new is said and the last meeting's answers stand.
// The village decides by consent: more than half the members must be there,
// nobody present may object, and a duty needs its own person's yes.
export function evaluate(s,p,present=null){
 syncMembers(s);
 if(p.ballot&&p.ballot!==terms(p)){revise(s,p,p.args);return false;}
 p.ballot??=terms(p);
 const group=voters(s),visit=p.type==='welcome'?lookAround(s,p.args[0],p.args[2]):null;
 p.eligible=group.map(r=>r.id);
 if(visit){
  describe(s,p);
  p.reasons.push(...visit.blockers.map(v=>v.text));
 }
 p.generated??={};
 if(present){
  p.replies={};p.generated={};
  for(const r of group)if(present.includes(r.id))p.replies[r.id]=p.generated[r.id]=response(s,r,p,visit);
  p.heard=p.revision;
 }
 const answers=group.map(r=>p.replies[r.id]).filter(Boolean);
 const opposed=answers.some(objection),enough=answers.length>=quorum(s);
 const unwilling=workers(p).filter(id=>!p.eligible.includes(id)||p.replies[id]!=='yes');
 const result=!heard(p)?'Awaiting replies':opposed||!enough||unwilling.length?'Held':'Passed';
 p.results=Object.fromEntries(p.subjects.map(k=>[k,result]));
 const objector=group.find(r=>objection(p.replies[r.id]));
 p.status=!heard(p)?WAITING:
  objector?objector.name+' objects · '+p.replies[objector.id]:
  unwilling.length?'Needs a yes from '+unwilling.map(id=>role(s,id)).join(', ')+' in person':
  !enough?'Too few came to decide · '+answers.length+' of '+group.length+' were there':'Agreed';
 return result==='Passed';
}

function hold(p,reason){
 p.status=p.failure=reason;p.delegate=false;delete p.waiting;delete p.mandate;delete p.allowTrial;
}
function signed(p){
 const m=p.mandate;
 return m&&m.revision===p.revision&&m.terms===terms(p)&&m.cap===p.cap&&m.smaller===!!p.allowTrial;
}

export function implement(s,p,apply){
 if(!s.commons?.queue.includes(p)||!p.delegate||active.has(s))return;
 // Previous saves delegated by a boolean. Capture those exact terms once.
 if(!signed(p))return hold(p,'The terms changed. The village will talk it over again.');
 if(!evaluate(s,p))return;
 if(p.sites&&!same(p.sites,siteTerms(s,p)))return hold(p,'The site changed. Check the new conditions and reconsider.');
 if(p.type==='field'&&p.args[4].irrigation!==false&&(s.commons.teamRequired||s.commons.assigned.length)&&
    !s.people.some(r=>s.commons.assigned.includes(r.id)&&available(r)))return hold(p,'The agreed water team is unavailable. Review the rota.');
 active.set(s,p);
 try{
  const error=apply(p);
  // A closed shop or a busy driver delays an agreed action. The approval stands.
  if(error?.wait){p.status=p.waiting=error.wait;return;}
  if(error)return hold(p,error);
  if(p.type==='rota')s.commons.teamRequired=!!p.args[0].length;
  closeProposal(s,p,'Agreed');
 }finally{active.delete(s);}
}

function amendTrial(s,p,say){
 if(!p.delegate||!p.allowTrial||!signed(p))return;
 const initiator=s.people.find(r=>objection(p.replies[r.id]));
 if(!initiator)return;
 const [x,z,size,rot,plan]=p.args;
 const smaller=trialSize(size);
 if(same(smaller,size)&&plan.rotation==='rest')return;
 p.amendment=initiator.name+' · '+p.replies[initiator.id];
 p.proposer=initiator.id;
 p.original??={args:copy(p.args),replies:copy(p.replies),cap:p.cap,revision:p.revision};
 revise(s,p,[x,z,smaller,rot,{...plan,rotation:'rest'}]);
 p.label=p.amendment+' · Resident amendment · '+smaller.map(n=>n*2).join(' × ')+' m for one harvest';
 authorize(s,p,false);
 say(s,p.label);
}

function initiative(s,c,day){
 // Daily deliberation reuses the observations residents bring to a roda.
 // Suggestions are not permissions and expire when the conditions change.
 const people=voters(s),ideas=[];
 if(!people.length)return;
 const add=(r,topic,label,reason,crop)=>ideas.push({proposer:r.id,topic,day,label,reason,...(crop?{crop}:{})});
 const hungry=keeperOf(people,'food'),food=meetingConcern(s,hungry,'food');
 if(food||foodReserve(s)<3*people.length){
  const crop=profileFor(hungry).interests.includes('growing')?'radish':'greens';
  add(hungry,'food','Try one harvest of '+crop+'. Draw the plot in the field planner.',food?.text||'Our pantry holds less than a day of food.',crop);
 }
 const note=suggestion(s),speaker=people.find(r=>r.id===note?.speaker);
 if(speaker&&note.id!=='pantry')add(speaker,'welcome','Invite neighbours to share a meal.',note.id==='orchard'?'The first orchard delivery came in.':'Someone new has joined us.');
 const worried=people.filter(r=>meetingConcern(s,r,'water')||c.work[r.id]?.missed&&c.work[r.id]?.water);
 const short=householdWater(s)<c.rules.reserve;
 const needsRelief=c.teamRequired&&!people.some(r=>c.assigned.includes(r.id)&&available(r));
 if(short||worried.length||needsRelief){
  const sponsor=worried[0]||keeperOf(people,'water');
  const volunteers=people.filter(r=>!r.outsideJobEnabled&&available(r)&&strainOf(r,'rest')<SPEAK_UP)
   .sort((a,b)=>(c.work[a.id]?.water||0)-(c.work[b.id]?.water||0));
  const ids=volunteers.slice(0,Math.min(3,volunteers.length)).map(r=>r.id);
  add(sponsor,'water','Share hauling with people who are home on shift days.',needsRelief?'Our agreed volunteers are unavailable.':
    short?'Our drinking stock is below the agreement.':'Carrying water has left too little time for other duties.');
  if(ids.length&&day>=(c.nextOffer||0)&&!c.queue.some(p=>p.type==='rota')&&!same([...ids].sort(),[...c.assigned].sort())){
   gate(s,'rota',[ids],['work','water'],sponsor.name+' proposes cover on shift days · '+volunteers.slice(0,ids.length).map(r=>r.name).join(', '));
   const offer=c.queue.find(p=>p.type==='rota');
   if(offer){
    offer.proposer=sponsor.id;offer.sponsors=worried.filter(r=>r!==sponsor).map(r=>r.id);
    offer.reasons.unshift(ideas.at(-1).reason);
   }
   c.nextOffer=day+7;
  }
 }
 c.suggestions=ideas;
}

// A gathering that just ended (village-life.js) leaves who was there in
// `c.session`. Everything on the agenda is talked through once, in order.
function meet(s,c,present,apply,say){
 const names=voters(s).filter(r=>present.includes(r.id)).map(r=>r.name);
 for(const p of [...c.queue]){
  if(p.postponed>s.time||p.failure)continue;
  delete p.postponed;
  if(!p.delegate||!signed(p))authorize(s,p,p.allowTrial);
  if(evaluate(s,p,present)){
   implement(s,p,apply);
   say(s,c.queue.includes(p)?p.label+' · '+p.status:'The village agreed · '+p.label);
  }else if(p.type==='field'&&p.allowTrial&&voters(s).some(r=>objection(p.replies[r.id])))amendTrial(s,p,say);
  else say(s,p.label+' · '+p.status);
 }
 const line='Day '+(today(s)+1)+' · Meeting · '+(names.join(', ')||'nobody came');
 if(c.history[0]!==line)insert(c.history,line);
}

export function councilStep(s,apply,say){
 const c=s.commons;
 if(!c)return;
 if(c.session){
  const present=c.session.present;delete c.session;
  syncMembers(s);meet(s,c,present,apply,say);
 }
 if(s.time<(c.poll??0))return;
 const day=today(s);
 c.poll=s.time+10;
 syncMembers(s);
 if(day>=c.next&&s.fieldNotes?.day===day)say(s,'Roda review · '+review(s));
 observeReserve(s,day,householdWater(s));
 // An agreed order can wait for the shops or a driver. Try it again.
 for(const p of [...c.queue]){
  if(!p.waiting||!p.delegate||!signed(p))continue;
  if(evaluate(s,p)){
   implement(s,p,apply);
   if(!c.queue.includes(p))say(s,'The village agreed · '+p.label);
  }
 }
 if(c.assessedDay!==day){initiative(s,c,day);c.assessedDay=day;}
}
