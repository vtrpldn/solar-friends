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

function replies(parent,s,p){
 const people=s.people.filter(r=>!r.farewell);
 const supported=[],pending=[],concerns=new Map();
 for(const r of people){
  const response=p.replies[r.id];
  if(!response)pending.push(r.name+(r.outsideWork?.phase==='away'?' (away)':''));
  else if(response==='yes')supported.push(r.name);
  else{
   if(!concerns.has(response))concerns.set(response,[]);
   concerns.get(response).push(r);
  }
 }
 const rules=add(parent,'div','','roda-methods');
 for(const subject of new Set([...p.subjects,...Object.keys(p.results||{})])){
  const result=p.results?.[subject]||'Awaiting replies';
  const line=add(rules,'div');
  add(line,'strong',subjectName[subject]||title(subject));
  add(line,'span',p.rules.exceptions[subject]||p.rules.method);
  add(line,'span',result,result==='Held'?'roda-warning':result==='Passed'?'roda-approved':'');
 }
 const responses=add(parent,'div','','roda-responses');
 for(const [text,group] of concerns)voice(responses,group[0].id,group.map(r=>r.name).join(', '),text);
 if(supported.length)add(responses,'p',supported.length+' of '+people.length+' in favour · '+supported.join(', '),'roda-approved');
 if(pending.length)add(responses,'p','Awaiting reply · '+pending.join(', '));
 if(p.subjects.some(k=>(p.rules.exceptions[k]||p.rules.method)==='majority')&&s.time<p.at+DAY){
  const closes=calendar(p.at+DAY);
  add(responses,'p','Majority needs '+(Math.floor(people.length/2)+1)+' votes. Reply window closes Day '+(closes.absoluteDay+1)+' at '+String(Math.floor(closes.hour)).padStart(2,'0')+':'+String(Math.floor(closes.hour%1*60)).padStart(2,'0')+'.');
 }
}

function fieldChoices(box,s,p,submit){
 const [x,z,size,rotation,plan]=p.args,trial=trialSize(size);
 const comparison=add(box,'div','','roda-choices');
 const stock=householdWater(s),floor=Math.max(p.rules.reserve,s.commons.rules.reserve);
 const first=gardenEstimate(s,x,z,size,rotation,plan);
 const reduced=gardenEstimate(s,x,z,trial,rotation,plan);
 function option(label,dimensions,estimate){
  const entry=add(comparison,'div');
  add(entry,'strong',label);
  add(entry,'span',dimension(dimensions,rotation));
  add(entry,'span',estimate.loads?estimate.demand+' L / day':'No irrigation');
  add(entry,'span',estimate.loads+' loads · '+walkText(estimate.hours));
 }
 option('Proposed',size,first);
 option('One harvest',trial,reduced);
 option('Rain only',size,{loads:0,hours:0});
 const gap=Math.max(0,first.demand+floor-stock);
 if(gap&&plan.irrigation!==false){
  const capacity=siteCapacity('rain-barrel')[0],count=Math.ceil(gap/capacity);
  const storage=add(comparison,'div');
  add(storage,'strong','Extra storage');
  add(storage,'span',count+' full rainwater barrel'+(count===1?'':'s'));
  add(storage,'span',litres(capacity*count)+' after filling');
  add(storage,'span','Build separately');
 }
 add(box,'p',litres(stock)+' in drinking tanks · protect '+litres(floor)+'. '+(plan.irrigation===false?'Crops may dry out between rains.':gap?'Store another '+litres(gap)+' to cover one dry day before household use.':'There is enough for one dry day before household use.'),'roda-prompt');
 const basis=fold(box,'How the estimates work','estimate-'+p.id);
 add(basis,'p',estimateBasis+' Rain alone may leave the crop short by '+litres(first.demand)+' per dry day.');
 const edits=row(box);
 const cap=choice(edits,'Total allowance',[...new Set([p.cap,0,5000,15000,30000,50000,100000])].sort((a,b)=>a-b).map(n=>[n/100,brl(n/100)]),p.cap/100);
 cap.setAttribute('aria-label','Total allowance in reais');
 const change=(dimensions,next)=>{
  const nextCap=Math.round(Number(cap.value)*100);
  p.original??={args:structuredClone(p.args),replies:{...p.replies},cap:p.cap,revision:p.revision};
  p.cap=nextCap;
  policy.revise(s,p,[x,z,dimensions,rotation,next]);
  p.label=dimension(dimensions,rotation)+' · '+cropNames(next)+' · '+(next.irrigation===false?'rain only':'irrigated')+' · '+brl(nextCap/100);
  submit('New terms sent for fresh replies.',p.id);
 };
 const budget=action(edits,'Revise allowance',()=>change(size,plan));budget.hidden=true;
 cap.onchange=()=>{budget.hidden=Math.round(Number(cap.value)*100)===p.cap;delegate.disabled=!budget.hidden;};
 if(size[0]>trial[0]||plan.rotation!=='rest')action(edits,'Offer a smaller trial',()=>change(trial,{...plan,rotation:'rest'}));
 if(plan.irrigation!==false)action(edits,'Use rain only',()=>change(size,{...plan,irrigation:false}));
 const footer=row(box);
 const label=add(footer,'label','','roda-check');
 const allow=add(label,'input');allow.type='checkbox';allow.checked=!!p.allowTrial;
 label.append('Allow a '+dimension(trial,rotation)+' trial for one harvest if residents object.');
 const delegate=action(footer,p.delegate?'Delegated':'Delegate within limits',()=>{
  submit(policy.authorize(s,p,allow.checked)||'Delegated within the approved budget. Close the Almanac and resume time.',p.id);
 },'roda-primary');
 delegate.disabled=allow.disabled=cap.disabled=p.delegate;
 add(box,'p','The cap covers seeds, compost, fittings and extra freight. A new footprint or a larger budget needs another decision.','roda-caption');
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
  submit('New invitation sent for fresh replies.',p.id);
 });
 revise.disabled=true;date.onchange=bed.onchange=()=>{
  revise.disabled=+bed.value===home&&(+date.value===delay||unavailable);
  box.querySelector('.roda-primary').disabled=!revise.disabled||p.delegate;
 };
}

function ruleChanges(box,rules,next){
 const list=add(box,'ul','','roda-changes');
 const values=[['method','Default method'],['target','Priority'],['commitment','Commitment'],['promise','Own words'],['reserve','Drinking reserve',' L'],['period','Review interval',' days'],['limit','Investment threshold'],['trialCells','One-harvest limit',' cells'],['share','Crop target','%'],['priorityValue','Minimum target','%']];
 function show(name,from,to,suffix=''){
  if(from!==to)add(list,'li',name+' · '+(from??'—')+suffix+' → '+(to??'—')+suffix);
 }
 for(const [key,label,unit] of values){
  if(key==='limit')show(label,brl(rules.limit),brl(next.limit));
  else show(label,rules[key],next[key],unit);
 }
 for(const subject of policy.subjects)show(subjectName[subject],rules.exceptions[subject]||'Default',next.exceptions[subject]||'Default');
}

export function proposalCard(parent,s,p,submit){
 const box=add(parent,'article','','roda-proposal');
 box.dataset.proposal=p.id;box.tabIndex=-1;
 const meta=add(box,'div','','roda-meta');
 add(meta,'span','Proposal '+p.id+' · Revision '+p.revision);
 add(meta,'span',!p.proposer||p.proposer==='Player'?'Proposed by you':'From '+nameOf(p.proposer));
 const field=p.type==='field';
 const [x,z,size,,plan]=p.args;
 add(box,'h4',field?dimension(size,p.args[3])+' · '+cropNames(plan):p.label);
 if(field){
  add(box,'p',fieldArea(size));
  add(box,'p','Cell '+x+', '+z+' · '+(plan.irrigation===false?'rain only':'irrigated')+' · '+(plan.rotation==='rest'?'one harvest':'recurring')+' · cap '+brl(p.cap/100));
  previousTerms(box,p);
  if(p.amendment)add(box,'p',p.amendment,'roda-warning');
 }
 if(p.type==='rules')ruleChanges(box,p.rules,p.args[0]);
 if(p.sponsors?.length)add(box,'p','Also raised by '+groupNames(p.sponsors));
 if(p.affected?.length)add(box,'p','Affected · '+groupNames(p.affected));
 for(const reason of p.reasons||[])add(box,'p',reason);
 replies(box,s,p);
 if(!field&&p.alternatives?.length)add(box,'p','Options · '+p.alternatives.join(' · '));
 const status=p.postponed?'Postponed until Day '+(calendar(p.postponed).absoluteDay+1):p.status;
 add(box,'p',status,p.failure||Object.values(p.results||{}).includes('Held')?'roda-warning':'roda-status');
 if(field)fieldChoices(box,s,p,submit);
 if(p.type==='welcome')welcomeChoices(box,s,p,submit);
 if(p.delegate)add(box,'p','Delegated · residents will act when the terms are met.','roda-approved');
 if(p.failure)add(box,'p','Resolve the cause, then ask the group to reconsider.');
 const footer=row(box);
 if(!field)action(footer,'Authorize if agreed',()=>{submit(policy.authorize(s,p)||'Delegated. Close the Almanac and resume time for replies.',p.id);},'roda-primary').disabled=p.delegate;
 if(p.delegate)action(footer,'Pause delegation',()=>{p.delegate=false;p.allowTrial=false;delete p.waiting;delete p.mandate;submit('Delegation paused. The community will wait for your approval.',p.id);});
 if(!p.postponed)action(footer,'Postpone one week',()=>{
  p.postponed=s.time+7*DAY;p.delegate=false;p.allowTrial=false;delete p.waiting;delete p.mandate;p.status='Postponed one week';submit('Postponed. Return in a week to decide.',p.id);
 });
 action(footer,'Reconsider',()=>{policy.revise(s,p,p.args);submit('The group will reply again.',p.id);});
 action(footer,'Withdraw',()=>{
  policy.closeProposal(s,p,'Withdrawn');
  submit(p.type==='purchase'&&p.proposer==='Automatic'?'Proposal withdrawn. Automatic purchases will not ask for this again for a week.':'Proposal withdrawn.');
 },'roda-withdraw');
}
