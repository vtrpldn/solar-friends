// Persistent Story decisions. Weekly concerns may rotate without losing proposals.
// All actions pass through the same checks again immediately before execution.
import {DAY,HOUR,calendar} from './weather.js';
import {keeperOf} from './resident-personality.js';
import {householdWater as drinkingLitres} from './reserve.js';
import {foodReserve} from './food-storage.js';
export const methods=['consent','consensus','majority'];
export const subjects=['rules','membership','land','water','spending','work'];
export const commitments=['Share hauling fairly','Make time for care','Welcome neighbours'];
export const targets=['Drinking reserve','Village crops eaten','No missed meals','Positive operating margin'];
const actions=['field','resize','bed','welcome','build','remove','move','rules','rota','renew','rotation','buy'];
const today=s=>calendar(s.time).absoluteDay;
const active=new WeakMap();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const validNumber=n=>Number.isFinite(n)&&n>=0;
const validRules=r=>r&&methods.includes(r.method)&&r.exceptions&&Object.entries(r.exceptions).every(([k,v])=>subjects.includes(k)&&methods.includes(v))&&
 validNumber(r.reserve)&&validNumber(r.limit)&&targets.includes(r.target)&&commitments.includes(r.commitment)&&[7,28,90].includes(r.period);
export const defaults=()=>({method:'consent',exceptions:{},reserve:15,limit:500,target:targets[0],commitment:commitments[0],period:7});
export function found(s,rules=defaults()){
 if(s.mode==='sandbox'||s.commons||!validRules(rules))return false;
 s.commons={version:1,rules,serial:0,queue:[],history:[],reviews:[],since:today(s),next:today(s)+rules.period,low:drinkingLitres(s),work:{},roster:[],assigned:[],trials:[]};
 return true;
}
export function validCommons(s){
 const c=s.commons;
 if(c===undefined)return true;
 const list=(xs,n)=>Array.isArray(xs)&&xs.length<=n;
 return !!c&&c.version===1&&validRules(c.rules)&&[c.serial,c.since,c.next,c.low].every(validNumber)&&
  list(c.queue,32)&&list(c.history,32)&&list(c.reviews,24)&&list(c.trials,1024)&&list(c.roster,20)&&list(c.assigned,20)&&
  c.work&&Object.values(c.work).every(row=>row&&Object.values(row).every(validNumber))&&
  c.queue.every(p=>p&&actions.includes(p.type)&&Number.isSafeInteger(p.id)&&Array.isArray(p.args)&&p.subjects?.length&&Array.isArray(p.subjects)&&p.subjects.every(k=>subjects.includes(k))&&
    p.replies&&validNumber(p.at)&&validNumber(p.revision)&&validNumber(p.cap)&&
    (p.type!=='rules'||validRules(p.args[0]))&&
    (p.type!=='field'||Array.isArray(p.args[2])&&p.args[2].length===2&&p.args[2].every(n=>Number.isInteger(n)&&n>=2&&n<=32)))&&
  c.trials.every(t=>t&&[t.site,t.cap,t.spent].every(validNumber)&&t.spent<=t.cap)&&
  c.reviews.every(r=>r&&typeof r.text==='string')&&c.history.every(h=>typeof h==='string');
}
export function gate(s,type,args,subjects,label,estimate=0){
 const c=s.commons;
 if(!c||s.mode==='sandbox')return '';
 const applying=active.get(s);
 if(applying?.type===type&&same(applying.args,args))return '';
 let p=c.queue.find(p=>p.type===type&&same(p.args,args));
 if(!p){
  if(c.queue.length>=32)return 'Review open proposals in Neighbours first.';
  p={type,args:JSON.parse(JSON.stringify(args)),subjects,label,id:++c.serial,revision:1,at:s.time,
   rules:c.rules,replies:{},cap:Math.round(estimate*100),status:'Waiting for residents',delegate:false};
  c.queue.push(p);
 }
 return 'Roda #'+p.id+' · Review in Neighbours — '+p.label;
}
export function revise(s,p,args){
 p.args=args;p.at=s.time;p.revision++;p.replies={};p.status='Revised terms awaiting replies';p.delegate=false;
}
export function closeProposal(s,p,result){
 const c=s.commons;
 c.history.unshift('Day '+(today(s)+1)+' · '+p.label+' · '+result);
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
 if(p.type==='welcome'&&foodReserve(s)<3*(s.people.length+1+(s.community?.arrivals?.length||0))&&r===keeperOf(s.people,'food'))return 'Include the people already coming when we stock food.';
 if(p.type==='rota'&&x.includes(r.id)&&(r.wellbeing?.ill||r.leaving))return 'I cannot take this duty now.';
 if(p.type==='rules'&&x.reserve<floor&&water<floor&&r===keeperOf(s.people,'water'))return 'Restore drinking supplies before cutting our reserve.';
 if(p.subjects.includes('spending')&&p.cap>s.money*70&&r===keeperOf(s.people,'food'))return 'Keep money for groceries.';
 return 'yes';
}
export function evaluate(s,p){
 const voters=s.people.filter(r=>!r.farewell);
 for(const r of voters)if(!p.replies[r.id]&&r.outsideWork?.phase!=='away')p.replies[r.id]=response(s,r,p);
 const answers=voters.map(r=>p.replies[r.id]),yes=answers.filter(a=>a==='yes').length;
 const objections=answers.filter(a=>a&&a!=='yes');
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
 active.set(s,p);
 try{
  const error=apply(p);
  if(error){p.status=error;p.delegate=false;return;}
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
 const text=c.rules.target+' · minimum '+c.low.toFixed(1)+' L (promise '+c.rules.reserve+' L) · crops eaten '+crops+' · '+days.filter(d=>d.hungry).length+' days with hunger · '+c.rules.commitment+'. '+statement;
 c.reviews.unshift({day:today(s),rules:c.rules,work:c.work,text});c.reviews.length=Math.min(24,c.reviews.length);
 c.low=drinkingLitres(s);c.work={};c.since=today(s)-1;c.next=today(s)+c.rules.period;
 return text;
}
export function councilStep(s,apply,say){
 const c=s.commons;
 if(!c||s.time<(c.poll??0))return;
 c.poll=s.time+10;c.low=Math.min(c.low,drinkingLitres(s));
 if(today(s)>=c.next)say(s,'Roda review · '+review(s));
 if(c.roster.join()!==s.people.map(r=>r.id).join()){
  c.roster=s.people.map(r=>r.id);
  for(const p of c.queue)for(const id of Object.keys(p.replies))if(!c.roster.includes(id))delete p.replies[id];
 }
 for(const p of [...c.queue]){
  const ready=evaluate(s,p);
  if(!ready&&p.type==='field'&&p.revision===1&&p.allowTrial&&Object.values(p.replies).some(a=>a!=='yes')){
   const [x,z,[w,d],rot,plan]=p.args;
   revise(s,p,[x,z,[Math.max(2,Math.floor(w/2)),d],rot,{...plan,crops:plan?.crops||['greens'],rotation:'rest'}]);
   p.label='Resident amendment · '+p.args[2].map(n=>n*2).join(' × ')+' m for one harvest';
   p.delegate=true;say(s,p.label);continue;
  }
  if(ready&&p.delegate){implement(s,p,apply);say(s,c.queue.includes(p)?p.status:c.history[0]);}
 }
 if(c.low<c.rules.reserve&&!c.queue.some(p=>p.type==='rota')&&today(s)>=(c.nextOffer||0)){
  const volunteers=s.people.filter(r=>!r.outsideJobEnabled&&!r.wellbeing?.ill).map(r=>r.id);
  if(volunteers.length)gate(s,'rota',[volunteers],['work','water'],keeperOf(s.people,'water').name+' proposes a water rota on shift days');
  c.nextOffer=today(s)+7;
 }
}
