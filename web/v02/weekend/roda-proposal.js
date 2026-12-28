import * as policy from './commons.js';
import {siteCapacity} from './infrastructure.js';
import {CROPS} from './crops.js';
import {brl} from './money.js';
import {DAY,calendar} from './weather.js';
import {householdWater} from './reserve.js';
import {MOVING_DAYS,welcomeHomes,PROJECTS} from './simulation.js';
import {projectLabel} from './project-names.js';
import {foodReserve} from './food-storage.js';
import {fieldArea,gardenEstimate,estimateBasis,walkText,trialSize} from './garden-estimate.js';
import {action,add,choice,dimension,fold,litres,nameOf,previousTerms,row,stats,title,voice} from './roda-display.js';

const subjectName={rules:'Agreement',membership:'Membership',land:'Land use',water:'Water',spending:'Spending',work:'Work'};
const groupNames=ids=>ids.map(nameOf).join(', ');
const cropNames=plan=>plan.crops.map(k=>CROPS[k].name).join(' + ');
const dayOf=s=>calendar(s.time).absoluteDay+1;

const listed=names=>names.length<2?names.join(''):names.slice(0,-1).join(', ')+' and '+names.at(-1);
const heard=p=>p.heard===p.revision;
// Who said what when the village last sat down over this.
function replies(parent,s,p){
 if(!heard(p))return;
 const people=s.people.filter(r=>!r.farewell);
 const supported=[],absent=[],concerns=new Map();
 for(const r of people){
  const response=p.replies[r.id];
  if(!response)absent.push(r.name);
  else if(response==='yes')supported.push(r.name);
  else{
   if(!concerns.has(response))concerns.set(response,[]);
   concerns.get(response).push(r);
  }
 }
 const responses=add(parent,'div','','roda-responses');
 for(const [text,group] of concerns)voice(responses,group[0].id,group.map(r=>r.name).join(', '),'“'+text+'”');
 if(supported.length)add(responses,'p',listed(supported)+' agreed.','roda-approved');
 if(absent.length)add(responses,'p',listed(absent)+(absent.length===1?' was':' were')+' not at the meeting.');
}

function fieldChoices(box,s,p,submit){
 const [x,z,size,rotation,plan]=p.args,trial=trialSize(size);
 const stock=householdWater(s),floor=Math.max(p.rules.reserve,s.commons.rules.reserve);
 const first=gardenEstimate(s,x,z,size,rotation,plan);
 const gap=Math.max(0,first.demand+floor-stock);
 add(box,'p',(first.loads?'Needs '+first.demand+' L on a dry day, '+first.loads+' loads carried. ':'')+litres(stock)+' in the drinking tanks, '+litres(floor)+' kept back. '+(plan.irrigation===false?'Crops may dry out between rains.':gap?'Store another '+litres(gap)+' to cover one dry day before household use.':'There is enough for one dry day before household use.'),'roda-prompt');
 const change=(dimensions,next)=>{
  p.original??={args:structuredClone(p.args),replies:{...p.replies},cap:p.cap,revision:p.revision};
  policy.revise(s,p,[x,z,dimensions,rotation,next]);
  p.label=dimension(dimensions,rotation)+' · '+cropNames(next)+' · '+(next.irrigation===false?'rain only':'irrigated')+' · '+brl(p.cap/100);
  submit('Changed. '+policy.whenHeard(s)+'.',p.id);
 };
 const edits=row(box);
 if(size[0]>trial[0]||plan.rotation!=='rest')action(edits,'Ask for a smaller plot, one harvest',()=>change(trial,{...plan,rotation:'rest'}));
 if(plan.irrigation!==false)action(edits,'Ask for rain only',()=>change(size,{...plan,irrigation:false}));
}

function welcomeChoices(box,s,p,submit){
 const [id,home,delay=0]=p.args;
 const ahead=(s.community?.arrivals||[]).filter(a=>a.day<=dayOf(s)-1+MOVING_DAYS+delay&&a.id!==id);
 const waiting=s.commons.queue.filter(q=>q.type==='welcome'&&q.id<p.id&&(q.args[2]||0)<=delay);
 if(ahead.length)add(box,'p','Already expected by then · '+groupNames(ahead.map(a=>a.id)));
 if(waiting.length)add(box,'p','Earlier invitations awaiting agreement · '+groupNames(waiting.map(q=>q.args[0])));
 stats(box,[['Food in store',foodReserve(s)+' portions'],['Drinking water',litres(householdWater(s))],['Earliest arrival','Day '+(dayOf(s)+MOVING_DAYS+delay)]]);
 const edits=row(box);
 const date=choice(edits,'Time after acceptance',[0,7,14,28].map(n=>[n,(MOVING_DAYS+n)+' days']),delay);
 const homes=welcomeHomes(s,id).map(({home:h,free})=>[h.id,projectLabel(h,PROJECTS,s)+' · '+free+' free']);
 const unavailable=!homes.some(([key])=>key===home);
 if(unavailable)homes.unshift([home,'Bed unavailable']);
 const bed=choice(edits,'Proposed home',homes,home);
 bed.parentNode.className='roda-home';
 if(unavailable)bed.options[0].disabled=true;
 const revise=action(edits,'Revise arrival',()=>{
  if(!policy.revise(s,p,[id,+bed.value,+date.value]))return;
  p.label='Welcome '+nameOf(id)+' · '+(MOVING_DAYS+Number(date.value))+' days after acceptance';
  submit('Changed. '+policy.whenHeard(s)+'.',p.id);
 });
 revise.disabled=true;date.onchange=bed.onchange=()=>{
  revise.disabled=+bed.value===home&&(+date.value===delay||unavailable);
 };
}

function ruleChanges(box,rules,next){
 const list=add(box,'ul','','roda-changes');
 const values=[['target','Working toward'],['reserve','Kept for drinking',' L'],['limit','Ask before spending'],['share','Crop target','%'],['priorityValue','Minimum target','%']];
 function show(name,from,to,suffix=''){
  if(from!==to)add(list,'li',name+' · '+(from??'—')+suffix+' → '+(to??'—')+suffix);
 }
 for(const [key,label,unit] of values){
  if(key==='limit')show(label,brl(rules.limit),brl(next.limit));
  else show(label,rules[key],next[key],unit);
 }
}

const asker=p=>!p.proposer||p.proposer==='Player'?'You asked':p.proposer==='Automatic'?'The stores are running low':nameOf(p.proposer)+' asked';
export function proposalCard(parent,s,p,submit){
 const box=add(parent,'article','','roda-proposal');
 box.dataset.proposal=p.id;box.tabIndex=-1;
 const stuck=!!p.failure||heard(p)&&!p.waiting&&Object.values(p.results||{}).includes('Held');
 const meta=add(box,'div','','roda-meta');
 add(meta,'span',asker(p));
 add(meta,'span',p.postponed>s.time?'Set aside until Day '+(calendar(p.postponed).absoluteDay+1):stuck?'Talked over':p.waiting?'Agreed':policy.whenHeard(s));
 const field=p.type==='field';
 const [x,z,size,,plan]=p.args;
 add(box,'h4',field?dimension(size,p.args[3])+' · '+cropNames(plan):p.label);
 if(field){
  add(box,'p',fieldArea(size)+' · '+(plan.irrigation===false?'rain only':'irrigated')+' · '+(plan.rotation==='rest'?'one harvest':'replanted each season')+' · about '+brl(p.cap/100));
  previousTerms(box,p);
  if(p.amendment)add(box,'p',p.amendment,'roda-warning');
 }
 if(p.type==='rules')ruleChanges(box,p.rules,p.args[0]);
 if(p.sponsors?.length)add(box,'p','Also raised by '+groupNames(p.sponsors));
 if(p.reasons?.length)add(box,'p',p.reasons.slice(0,2).join(' '),'roda-caption');
 replies(box,s,p);
 const objected=Object.values(p.replies||{}).some(v=>v!=='yes'&&!v.startsWith('Stand aside'));
 if(p.waiting||stuck&&(p.failure||!objected))add(box,'p',p.failure?'Could not start · '+p.failure:p.status,stuck?'roda-warning':'roda-status');
 if(field)fieldChoices(box,s,p,submit);
 if(p.type==='welcome')welcomeChoices(box,s,p,submit);
 const footer=row(box);
 if(stuck)action(footer,'Ask again',()=>{policy.revise(s,p,p.args);submit('Back on the agenda. '+policy.whenHeard(s)+'.',p.id);},'roda-primary');
 action(footer,'Withdraw',()=>{policy.closeProposal(s,p,'Withdrawn');submit('Withdrawn.');},'roda-withdraw');
}
