// Persistent Story decisions. Weekly concerns may rotate without losing proposals.
// All actions pass through the same checks again immediately before execution.
import {reservedCents} from './trial-budget.js';
import {validFieldPlan} from './field-plan.js';
import {DAY,HOUR,calendar} from './weather.js';
import {keeperOf} from './resident-personality.js';
import {householdWater as drinkingLitres} from './reserve.js';
import {BUILDING} from './finances.js';
import {foodReserve} from './food-storage.js';
export const methods=['consent','consensus','majority'];
export const subjects=['rules','membership','land','water','spending','work'];
export const commitments=['Share hauling fairly','Make time for care','Welcome neighbours'];
export const targets=['Drinking reserve','Village crops eaten','No missed meals','Positive operating margin'];
const actions=['fitting','purchase','bulk','remedy','judgment','field','resize','bed','welcome','build','remove','move','rules','rota','renew','rotation','buy','track'];
const today=s=>calendar(s.time).absoluteDay;
const active=new WeakMap();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const validNumber=n=>Number.isFinite(n)&&n>=0;
const validRules=r=>r&&methods.includes(r.method)&&r.exceptions&&Object.entries(r.exceptions).every(([k,v])=>subjects.includes(k)&&methods.includes(v))&&
 (r.share===undefined||validNumber(r.share)&&r.share<=100)&&validNumber(r.reserve)&&validNumber(r.limit)&&targets.includes(r.target)&&commitments.includes(r.commitment)&&[7,28,90].includes(r.period);
export const defaults=()=>({method:'consent',exceptions:{},reserve:15,limit:500,target:targets[0],commitment:commitments[0],period:7});
function baseline(s){
 return {water:drinkingLitres(s),money:s.money,people:s.people.length,river:s.nature?.clean??null};
}
export function found(s,rules=defaults()){
 if(s.mode==='sandbox'||s.commons||!validRules(rules))return false;
 delete s.foundingPending;
 s.commons={version:1,start:baseline(s),rules,serial:0,queue:[],history:[],reviews:[],since:today(s),next:today(s)+rules.period+1,low:drinkingLitres(s),work:{},roster:[],assigned:[],trials:[]};
 return true;
}
export function validCommons(s){
 const c=s.commons;
 if(s.foundingPending!==undefined&&(typeof s.foundingPending!=='boolean'||s.foundingPending&&c))return false;
 if(c===undefined)return true;
 const list=(xs,n)=>Array.isArray(xs)&&xs.length<=n;
 return !!c&&c.version===1&&validRules(c.rules)&&[c.serial,c.since,c.next,c.low].every(validNumber)&&
  list(c.queue,32)&&list(c.history,32)&&list(c.reviews,24)&&list(c.trials,1024)&&list(c.roster,20)&&list(c.assigned,20)&&
  c.work&&Object.values(c.work).every(row=>row&&Object.values(row).every(validNumber))&&
  c.queue.every(p=>p&&actions.includes(p.type)&&Number.isSafeInteger(p.id)&&Array.isArray(p.args)&&p.subjects?.length&&Array.isArray(p.subjects)&&p.subjects.every(k=>subjects.includes(k))&&
    typeof p.label==='string'&&validRules(p.rules)&&typeof p.delegate==='boolean'&&
    p.replies&&typeof p.replies==='object'&&Object.values(p.replies).every(v=>typeof v==='string')&&validNumber(p.at)&&validNumber(p.revision)&&validNumber(p.cap)&&
    (p.type!=='rules'||validRules(p.args[0]))&&
    (p.type!=='track'||Array.isArray(p.args[0])&&p.args[0].length===2&&p.args[0].every(Number.isInteger))&&
    (p.type!=='rota'||Array.isArray(p.args[0])&&p.args[0].every(id=>typeof id==='string'))&&
    (p.type!=='bulk'||Array.isArray(p.args[1])&&p.args[1].every(Number.isInteger)&&!!p.args[2])&&
    (p.type!=='fitting'||['ollas','pipes','trellis'].includes(p.args[1]))&&
    (p.type!=='rotation'||Array.isArray(p.args[1])&&p.args[1].every(Number.isInteger))&&
    (p.type!=='renew'||Number.isSafeInteger(p.args[1])&&p.args[1]>0)&&
    (p.type!=='field'||p.args[4]&&validFieldPlan(p.args[4])&&Array.isArray(p.args[2])&&p.args[2].length===2&&p.args[2].every(n=>Number.isInteger(n)&&n>=2&&n<=32)))&&
  c.trials.every(t=>t&&[t.site,t.cap,t.spent].every(validNumber)&&(!t.held||Object.values(t.held).every(n=>Number.isSafeInteger(n)&&n>=0))&&t.spent+reservedCents(t)<=t.cap)&&
  (!c.start||[c.start.money,c.start.water].every(Number.isFinite))&&
  c.reviews.every(r=>r&&typeof r.text==='string'&&validRules(r.rules)&&r.work&&Array.isArray(r.testimony)&&r.testimony.every(v=>v&&typeof v.name==='string'&&typeof v.view==='string'))&&c.history.every(h=>typeof h==='string');
}
export function gate(s,type,args,subjects,label,estimate=0){
 const c=s.commons;
 if(!c||s.mode==='sandbox'){
  if(s.foundingPending&&s.mode!=='sandbox')return 'Set the founding agreement in Neighbours → Weekly roda before deciding this.';
  return '';
 }
 const applying=active.get(s);
 if(applying?.type===type&&same(applying.args,args))return '';
 if(type==='bed'&&applying?.type==='bulk'&&applying.args[0]===args[0]&&applying.args[1].includes(args[1])&&same(applying.args[2],args[2]))return '';
 let p=c.queue.find(p=>p.type===type&&same(p.args,args));
 if(!p){
  if(c.queue.length>=32)return 'Review open proposals in Neighbours first.';
  p={type,args:JSON.parse(JSON.stringify(args)),subjects,label,id:++c.serial,revision:1,at:s.time,
   proposer:'Player',eligible:s.people.map(r=>r.id),rules:c.rules,replies:{},cap:Math.round(estimate*100),status:'Waiting for residents',delegate:false};
  c.queue.push(p);
 }
 return 'Roda #'+p.id+' · Review in Neighbours — '+p.label;
}
export function revise(s,p,args){
 delete p.postponed;delete p.failure;delete p.allowTrial;p.args=args;p.at=s.time;p.revision++;p.replies={};p.status='Revised terms awaiting replies';p.delegate=false;
}
export function closeProposal(s,p,result){
 const c=s.commons;
 const dissent=s.people.filter(r=>p.replies[r.id]&&p.replies[r.id]!=='yes').map(r=>r.name+' — '+p.replies[r.id]);
 c.history.unshift(['Day '+(today(s)+1),p.label,result,...dissent].join(' · '));
 c.history.length=Math.min(32,c.history.length);
 c.queue=c.queue.filter(q=>q!==p);
}
function response(s,r,p){
 const [x,z,size,,plan]=p.args, water=drinkingLitres(s),floor=p.rules.reserve;
 if(p.type==='field'&&plan?.irrigation!==false){
  const risk=water<floor+size[0]*size[1];
  if(risk&&r===keeperOf(s.people,'water')&&plan?.rotation!=='rest')return 'Protect drinking water. Try one harvest first.';
  if(risk&&r.outsideJobEnabled&&size[0]*size[1]>18)return 'Extra hauling competes with my paid shift. Reduce the plot.';
  if(water<floor&&r.needs.hydration<35)return 'I need drinking water before we irrigate.';
 }
 if(p.type==='field'&&plan.irrigation===false&&r===keeperOf(s.people,'water')&&water<floor)return 'Stand aside — I prefer storage before planting.';
 if(p.type==='welcome'&&foodReserve(s)<3*(s.people.length+1+(s.community?.arrivals?.length||0))&&r===keeperOf(s.people,'food'))return 'Include the people already coming when we stock food.';
 if(p.type==='judgment'&&z==='Kept'){
  const prior=s.commons.reviews.find(v=>v.day===x);
  if(prior?.work[r.id]?.missed&&prior.rules.commitment===commitments[0])return 'I missed paid work. I want to revisit fairness.';
 }
 if(p.type==='rota'&&x.includes(r.id)&&(r.wellbeing?.ill||r.leaving))return 'I cannot take this duty now.';
 if(p.type==='rules'&&x.reserve<floor&&water<floor&&r===keeperOf(s.people,'water'))return 'Restore drinking supplies before cutting our reserve.';
 if(p.subjects.includes('spending')&&p.cap>s.money*70&&r===keeperOf(s.people,'food'))return 'Keep money for groceries.';
 return 'yes';
}
export function evaluate(s,p){
 const voters=s.people.filter(r=>!r.farewell);
 for(const r of voters)if(!p.replies[r.id]&&r.outsideWork?.phase!=='away')p.replies[r.id]=response(s,r,p);
 p.eligible=voters.map(r=>r.id);
 const answers=voters.map(r=>p.replies[r.id]),yes=answers.filter(a=>a==='yes').length;
 const objections=answers.filter(a=>a&&a!=='yes'&&!a.startsWith('Stand aside'));
 const hold=p.subjects.filter(k=>{
  const rule=p.rules.exceptions[k]||p.rules.method;
  if(rule==='majority')return yes<=voters.length/2||answers.includes(undefined)&&s.time<p.at+DAY;
  return !voters.length||answers.includes(undefined)||(rule==='consensus'?yes<voters.length:objections.length>0);
 });
 p.status=hold.length?'Waiting on '+hold.join(', '):'Agreed · authorize execution';
 return hold.length===0;
}
export function implement(s,p,apply){
 if(!s.commons?.queue.includes(p)||!p.delegate||!evaluate(s,p))return;
 if(p.type==='field'&&p.args[4].irrigation!==false&&s.commons.assigned.length&&!s.people.some(r=>s.commons.assigned.includes(r.id)&&!r.wellbeing?.ill&&!r.farewell)){
  p.status=p.failure='The agreed water team is unavailable. Review the rota.';p.delegate=false;return;
 }
 if(p.type==='rota'&&p.args[0].some(id=>!s.people.some(r=>r.id===id&&!r.farewell&&!r.wellbeing?.ill))){
  p.delegate=false;p.status='A volunteer is unavailable. Revise the rota.';return;
 }
 active.set(s,p);
 try{
  const error=apply(p);
  if(error){p.failure=p.status=error;p.delegate=false;return;}
  closeProposal(s,p,'Agreed and applied once · revision '+p.revision);
 }finally{active.delete(s);}
}
export function recordDuty(s,r,kind,dt){
 const c=s.commons;
 if(c){const row=c.work[r.id]??={};row[kind]=(row[kind]||0)+dt;}
 r.contributed=(r.contributed??r.work??0)+dt;
}
export function review(s){
 const c=s.commons,days=(s.fieldNotes?.days||[]).filter(d=>d.day>c.since&&d.complete);
 const total=k=>days.reduce((a,d)=>a+(d.diet?.[k]||0),0);
 const meals=days.reduce((a,d)=>a+Object.values(d.diet||{}).reduce((v,n)=>v+n,0),0);
 const crops=meals&&!total('unknown')?Math.round(total('grown')*100/meals)+'%':'unverified';
 const work=s.people.map(r=>({r,h:(c.work[r.id]?.water||0)/HOUR}));
 const busiest=work.sort((a,b)=>b.h-a.h)[0];
 const statement=busiest?.h>0?busiest.r.name+' carried water for '+busiest.h.toFixed(1)+' h. '+(busiest.r.outsideJobEnabled?'Can someone cover my shift days?':'Who can share the next round?'):'No water runs recorded.';
 const start=c.start||baseline(s),end=baseline(s);
 const before='From '+start.water.toFixed(1)+' to '+end.water.toFixed(1)+' L · savings R$'+start.money.toFixed(2)+' to R$'+end.money.toFixed(2);
 const outcome=days.reduce((v,d)=>v+d.harvest,0)+' kg harvested · '+days.filter(d=>d.unmet).length+' days with unmet power · '+days.filter(d=>d.illness?.length).length+' nights with illness';
 const text=c.rules.target+' · minimum '+c.low.toFixed(1)+' L (promise '+c.rules.reserve+' L) · crops eaten '+crops+' · '+days.filter(d=>d.hungry).length+' days with hunger · '+c.rules.commitment+'. '+statement;
 const margin=(s.finances?.daily||[]).filter(d=>d.day>c.since&&d.day<today(s)).reduce((v,d)=>v+Object.entries(d.categories).reduce((sum,[k,cents])=>BUILDING.includes(k)?sum:sum+cents,0),0)/100;
 const evidence=[c.low>=c.rules.reserve,meals&&!total('unknown')?total('grown')/meals>=(c.rules.share??50)/100:null,days.every(d=>!d.hungry),margin>0][targets.indexOf(c.rules.target)];
 const result=!days.length||days.length!==today(s)-1-c.since||evidence==null?'Incomplete evidence':evidence?'Target met':'Target missed';
 const missing=Object.values(c.work).reduce((sum,r)=>sum+(r.missed||0),0);
 const income=Object.values(c.work).reduce((sum,r)=>sum+(r.foregone||0),0);
 const testimony=work.map(({r,h})=>({name:r.name,view:c.work[r.id]?.missed?'I missed a paid shift. Can we move my chores?':h>1?'I spent '+h.toFixed(1)+' hours carrying water.':r.wellbeing?.ill?'I had to stop for illness.':'I could keep my routine.'}));
 c.reviews.unshift({start,end,day:today(s),rules:c.rules,work:c.work,testimony,text:result+' · '+text+' '+before+' · '+outcome+'. Operating margin R$'+margin.toFixed(2)+' · '+missing+' missed shifts (estimated R$'+income.toFixed(2)+' forgone).'});c.reviews.length=Math.min(24,c.reviews.length);
 c.start=end;c.low=drinkingLitres(s);c.work={};c.since=today(s)-1;c.next=today(s)+c.rules.period;
 return c.reviews[0].text;
}
export function councilStep(s,apply,say){
 const c=s.commons;
 if(!c||s.time<(c.poll??0))return;
 c.poll=s.time+10;c.low=Math.min(c.low,drinkingLitres(s));
 if(today(s)>=c.next)say(s,'Roda review · '+review(s));
 if(c.roster.join()!==s.people.map(r=>r.id).join()){
  c.roster=s.people.map(r=>r.id);
  c.assigned=c.assigned.filter(id=>c.roster.includes(id));
  for(const p of c.queue)for(const id of Object.keys(p.replies))if(!c.roster.includes(id))delete p.replies[id];
 }
 for(const p of [...c.queue]){
  if(p.postponed>s.time&&!p.delegate)continue;
  delete p.postponed;
  if(p.failure&&!p.delegate){p.status=p.failure;continue;}
  const ready=evaluate(s,p);
  if(!ready&&p.type==='field'&&p.allowTrial&&Object.values(p.replies).some(a=>a!=='yes')){
   const [x,z,[w,d],rot,plan]=p.args;
   const objection=s.people.find(r=>p.replies[r.id]&&p.replies[r.id]!=='yes');
   p.amendment=objection?objection.name+' · '+p.replies[objection.id]:'';
   p.proposer=objection?.id||p.proposer;
   revise(s,p,[x,z,[Math.max(2,Math.floor(w/2)),d],rot,{...plan,crops:plan?.crops||['greens'],rotation:'rest'}]);
   p.label=p.amendment+' · Resident amendment · '+p.args[2].map(n=>n*2).join(' × ')+' m for one harvest';
   p.delegate=true;say(s,p.label);continue;
  }
  if(ready&&p.delegate){implement(s,p,apply);say(s,c.queue.includes(p)?p.status:c.history[0]);}
 }
 if(drinkingLitres(s)<c.rules.reserve&&!c.queue.some(p=>p.type==='rota')&&today(s)>=(c.nextOffer||0)){
  const volunteers=s.people.filter(r=>!r.outsideJobEnabled&&!r.wellbeing?.ill).map(r=>r.id);
  if(volunteers.length){
   const sponsor=keeperOf(s.people,'water');
   gate(s,'rota',[volunteers],['work','water'],sponsor.name+' proposes a water rota on shift days');
   const offer=c.queue.find(p=>p.type==='rota');
   if(offer)offer.proposer=sponsor.id;
  }
  c.nextOffer=today(s)+7;
 }
}
