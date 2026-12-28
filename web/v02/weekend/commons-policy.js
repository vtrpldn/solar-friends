// Saved decision terms use integer cents. The public rule limit is in reais.
import {CAST} from '../residents/roster.js';
import {reservedCents} from './trial-budget.js';
import {validFieldPlan} from './field-plan.js';
import {CROPS} from './crops.js';
import {CELL_MIN,CELL_MAX} from './map-size.js';

export const methods=['consent','consensus','majority'];
export const subjects=['rules','membership','land','water','spending','work'];
export const commitments=['Share hauling fairly','Make time for care','Welcome neighbours'];
export const targets=['Drinking reserve','Village crops eaten','No missed meals','Positive operating margin','Buy no food','Clean river','Local power'];
export const defaults=()=>({method:'consent',exceptions:{},reserve:15,limit:500,target:targets[0],commitment:commitments[0],period:7,trialCells:0,priorityValue:80});

const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const list=(xs,n)=>Array.isArray(xs)&&xs.length<=n;
const amount=n=>Number.isFinite(n)&&n>=0;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const bool=x=>typeof x==='boolean';
const text=(v,n=1000)=>typeof v==='string'&&v.length<=n;
const id=x=>text(x,64)&&/^[a-zA-Z0-9_-]+$/.test(x)&&!Object.hasOwn(Object.prototype,x);
const unique=xs=>new Set(xs).size===xs.length;
const resident=x=>CAST.includes(x);
const ids=xs=>list(xs,20)&&xs.every(resident)&&unique(xs);
const percent=x=>amount(x)&&x<=100;
const coord=x=>Number.isInteger(x)&&x>=CELL_MIN&&x<=CELL_MAX;
const rotation=x=>[0,1,2,3].includes(x);
const size=xs=>list(xs,2)&&xs.length===2&&xs.every(n=>Number.isInteger(n)&&n>=2&&n<=32);
const beds=xs=>list(xs,4096)&&xs.length>0&&xs.every(count)&&unique(xs);
const values=(data,test)=>object(data)&&Object.values(data).every(test);
const members=data=>object(data)&&Object.keys(data).every(resident);
const lines=xs=>list(xs,64)&&xs.every(v=>text(v,2000));
const optional=(x,check)=>x===undefined||check(x);
// Talked over and not going ahead: an objection, too few people, or it could not start.
export const stuckDecision=p=>!!p.failure||p.heard===p.revision&&!p.waiting&&Object.values(p.results||{}).includes('Held');
export function validRules(r){
 return object(r)&&methods.includes(r.method)&&object(r.exceptions)&&
   Object.entries(r.exceptions).every(([k,v])=>subjects.includes(k)&&methods.includes(v))&&
   optional(r.share,percent)&&optional(r.priorityValue,percent)&&optional(r.promise,v=>text(v,120))&&
   [0,4,9,18,36].includes(r.trialCells??0)&&amount(r.reserve)&&amount(r.limit)&&
   targets.includes(r.target)&&commitments.includes(r.commitment)&&[7,28,90].includes(r.period);
}
const fieldSettings=x=>object(x)&&Object.entries(x).every(([k,v])=>
 k==='crop'?Object.hasOwn(CROPS,v):k==='density'?[.5,1,1.5].includes(v):k==='irrigation'?bool(v):k==='residues'&&['leave','collect'].includes(v));
const liquid=k=>['fresh','power','greywater','sewage','rain'].includes(k);
const argsOK={
 rules:([r])=>validRules(r),
 productionTarget:([site,recipe,target])=>count(site)&&id(recipe)&&count(target)&&target>0&&target<=10000,
 productionSetting:([key,value])=>['autoCraft','automatic'].includes(key)?bool(value):
   ['dailyBudget','restockBudget','craftBudget','expansionReserve'].includes(key)&&amount(value)&&value<=100000&&Math.round(value*100)/100===value,
 track:([park])=>list(park,2)&&park.length===2&&park.every(Number.isInteger),
 rota:([who])=>ids(who),
 dayShift:([who])=>resident(who),
 shift:([who,h])=>resident(who)&&[0,4,8].includes(h),
 welcome:([who,home,delay=0])=>resident(who)&&count(home)&&[0,7,14,28].includes(delay),
 delay:([who,day])=>resident(who)&&count(day),
 field:([x,z,shape,rot,plan])=>coord(x)&&coord(z)&&size(shape)&&rotation(rot)&&plan&&validFieldPlan(plan),
 bulk:([site,which,settings])=>count(site)&&beds(which)&&fieldSettings(settings),
 bed:([site,index,settings])=>count(site)&&count(index)&&fieldSettings(settings),
 resize:([site,shape])=>count(site)&&size(shape),
 fitting:([site,name])=>count(site)&&['ollas','pipes','trellis'].includes(name),
 rotation:([site,which,key])=>count(site)&&beds(which)&&(key==='repeat'||key==='rest'||Object.hasOwn(CROPS,key)),
 buy:([site,mode])=>count(site)&&['inherit','always','never'].includes(mode),
 renew:([site,cents])=>count(site)&&count(cents)&&cents>0,
 purchase:([key])=>id(key),
 maintenance:([site,key,on])=>count(site)&&['maintainFresh','maintainSanitation'].includes(key)&&bool(on),
 foodPlan:([key,value])=>['emergencyFood','automatic'].includes(key)?bool(value):amount(value)&&
   (key==='foodPurchaseBudget'?value<=100000:['freshDays','provisionDays','foodReserveDays'].includes(key)&&value<=7),
 procurement:([enabled])=>bool(enabled),
 judgment:([day,decision])=>count(day)&&['Kept','Needs discussion','Revisit later'].includes(decision),
 remedy:([topic,choice,who])=>id(topic)&&id(choice)&&optional(who,ids),
 build:([key,x,z,rot])=>id(key)&&coord(x)&&coord(z)&&rotation(rot),
 remove:([site,mode])=>count(site)&&id(mode),
 move:([site,x,z,rot])=>count(site)&&coord(x)&&coord(z)&&rotation(rot),
 roads:([cells,extend])=>list(cells,128)&&cells.every(p=>p&&coord(p.x)&&coord(p.z))&&bool(extend),
 link:([kind,from,to])=>liquid(kind)&&(from===-1||count(from))&&(to===-1||count(to)),
 line:([site,kind,crew])=>count(site)&&['cable','pipe'].includes(kind)&&bool(crew),
 connection:([site,mode])=>count(site)&&['on','off','remove'].includes(mode),
 service:([site,enabled])=>count(site)&&bool(enabled),
 resume:([site])=>count(site),
 remainder:([site])=>count(site),
 renewal:([site])=>count(site),
 fell:([site,recipe])=>count(site)&&id(recipe),
 repurpose:([site,key])=>count(site)&&id(key),
 waterPlan:([site,setting])=>count(site)&&(amount(setting)||['balanced','conserve','rainfed'].includes(setting))
};
export function validTerms(p){
 return object(p)&&Object.hasOwn(argsOK,p.type)&&Array.isArray(p.args)&&argsOK[p.type](p.args)&&
   list(p.subjects,subjects.length)&&p.subjects.length>0&&unique(p.subjects)&&p.subjects.every(k=>subjects.includes(k))&&
   validRules(p.rules)&&count(p.cap);
}
const validWork=rows=>members(rows)&&values(rows,row=>values(row,amount));
const validReplies=rows=>members(rows)&&values(rows,value=>text(value));
export const terms=p=>JSON.stringify([p.type,p.args,p.subjects,p.cap,p.rules]);
const details=p=>optional(p.proposer,v=>['Player','Automatic'].includes(v)||resident(v))&&
 optional(p.affected,ids)&&optional(p.sponsors,ids)&&optional(p.reasons,lines)&&optional(p.alternatives,lines)&&
 optional(p.results,r=>object(r)&&Object.entries(r).every(([k,v])=>subjects.includes(k)&&['Held','Awaiting replies','Passed'].includes(v)))&&
 optional(p.original,o=>p.type==='field'&&object(o)&&count(o.revision)&&count(o.cap)&&validReplies(o.replies)&&Array.isArray(o.args)&&argsOK.field(o.args))&&
 optional(p.amendment,v=>text(v,2000))&&optional(p.site,count)&&optional(p.heard,count);
const validProposal=(s,p)=>validTerms(p)&&count(p.id)&&p.id>0&&p.id<=s.commons.serial&&count(p.revision)&&p.revision>0&&
 text(p.label,2000)&&text(p.status,2000)&&bool(p.delegate)&&amount(p.at)&&p.at<=s.time&&validReplies(p.replies)&&
 optional(p.ballot,v=>v===terms(p))&&details(p)&&optional(p.eligible,ids)&&
 optional(p.allowTrial,bool)&&optional(p.postponed,amount)&&optional(p.failure,v=>text(v,2000))&&optional(p.waiting,v=>text(v,2000))&&
 optional(p.generated,validReplies)&&optional(p.mandate,m=>object(m)&&count(m.revision)&&count(m.cap)&&
 m.terms===terms(p)&&m.revision===p.revision&&m.cap===p.cap&&amount(m.reserve)&&m.reserve>=p.rules.reserve&&m.smaller===!!p.allowTrial);
const validTrial=t=>object(t)&&[t.site,t.cap,t.spent].every(count)&&optional(t.held,h=>values(h,count))&&
 t.spent+reservedCents(t)<=t.cap&&optional(t.reserve,amount)&&optional(t.harvest,amount)&&optional(t.short,count)&&['rain','fresh','reclaimed','cistern','hauling'].every(k=>optional(t[k],amount))&&
 optional(t.once,bool)&&optional(t.irrigation,bool)&&optional(t.crops,keys=>list(keys,2)&&keys.every(key=>Object.hasOwn(CROPS,key)));
const validBaseline=b=>object(b)&&[b.money,b.water].every(amount)&&count(b.people)&&
 optional(b.owed,amount)&&optional(b.guests,count)&&optional(b.byId,validReplies)&&optional(b.soil,v=>v===null||amount(v));
const validReview=r=>object(r)&&text(r.text,4000)&&count(r.day)&&validRules(r.rules)&&validWork(r.work)&&
 optional(r.achieved,v=>v===null||bool(v))&&optional(r.judgment,v=>argsOK.judgment([r.day,v]))&&
 list(r.testimony,40)&&r.testimony.every(v=>v&&text(v.name)&&text(v.view))&&optional(r.evidence,lines)&&optional(r.dissent,lines);
export function validCommons(s){
 const c=s.commons;
 if(!optional(s.foundingPending,bool)||s.foundingPending&&c)return false;
 if(c===undefined)return true;
 return object(c)&&c.version===1&&validRules(c.rules)&&[c.serial,c.since,c.next].every(count)&&amount(c.low)&&
   optional(c.waterByField,fields=>values(fields,f=>object(f)&&text(f.label)&&members(f.seconds)&&values(f.seconds,amount)))&&
   optional(c.supplies,v=>object(v)&&count(v.period)&&count(v.cents))&&
   optional(c.declined,rows=>object(rows)&&Object.entries(rows).every(([key,day])=>id(key)&&count(day)))&&
   list(c.queue,32)&&c.queue.every(p=>validProposal(s,p))&&unique(c.queue.map(p=>p.id))&&
   list(c.history,32)&&c.history.every(h=>text(h,6000))&&list(c.reviews,24)&&c.reviews.every(validReview)&&
   list(c.trials,1024)&&c.trials.every(t=>validTrial(t)&&s.projects.some(b=>b.id===t.site&&b.key==='field'))&&unique(c.trials.map(t=>t.site))&&
   ids(c.roster)&&ids(c.assigned)&&validWork(c.work)&&optional(c.start,validBaseline)&&
   optional(c.usedPlots,plots=>list(plots,16384)&&plots.every(v=>count(v)&&v<16384))&&
   optional(c.decisions,rows=>list(rows,32)&&rows.every(d=>validTerms(d)&&details(d)&&count(d.revision)&&count(d.id)&&count(d.day)&&text(d.label,2000)&&text(d.result)&&validReplies(d.replies)&&ids(d.eligible)))&&
   optional(c.suggestions,rows=>list(rows,8)&&rows.every(v=>v&&resident(v.proposer)&&optional(v.crop,k=>Object.hasOwn(CROPS,k))&&text(v.label)&&text(v.reason)&&count(v.day)&&id(v.topic)))&&
   optional(c.members,map=>members(map)&&values(map,v=>v===-1||count(v)))&&
   optional(c.sampled,bool)&&optional(c.shortSince,count)&&optional(c.recovered,count)&&
   optional(c.session,v=>object(v)&&ids(v.present))&&optional(c.poll,amount)&&optional(c.nextOffer,count)&&optional(c.assessedDay,count)&&optional(c.teamRequired,bool);
}
