import {gate} from './commons.js';
import {reservedCents} from './trial-budget.js';
import {householdWater} from './reserve.js';
import {brl} from './money.js';
import {HOUR} from './weather.js';
import {action,add,dimension,fold,heading,litres,nameOf,previousTerms,row,stats,title,voice} from './roda-display.js';
import {fieldArea,walkText} from './garden-estimate.js';

function lines(parent,values){
 if(!values?.length)return;
 const list=add(parent,'ul','','roda-lines');
 for(const item of values)add(list,'li',item);
}
export function gardenRecords(parent,s,c,submit){
 for(const t of c.trials){
  const field=s.projects.find(p=>p.id===t.site);
  if(!field)continue;
  const box=add(parent,'article','','roda-garden');
  box.dataset.fieldRecord=field.id;
  const beds=field.cultivation?.beds||[];
  const applied=beds.reduce((sum,b)=>sum+(b.irrigated||0),0);
  const reserved=reservedCents(t);
  const remaining=t.cap-t.spent-reserved;
  const label='Field'+(field.number?' '+field.number:'');
  heading(box,label+' · '+dimension(field.fieldSize,field.rotation)+(t.once?' · one harvest':''));
  add(box,'p',fieldArea(field.fieldSize,beds));
  const decision=c.decisions?.find(p=>p.id===t.proposal);
  if(decision?.amendment)add(box,'p',decision.amendment,'roda-prompt');
  add(box,'p',(t.proposal?'Proposal '+t.proposal:'Standing permission')+' · protect '+litres(Math.max(t.reserve||0,c.rules.reserve))+' for drinking');
  stats(box,[['Delivered harvest',(t.harvest||0)+' kg'],['Applied to current beds',litres(applied)],['Hauling time',walkText((t.hauling||0)/HOUR)],['Remaining',brl(remaining/100),'of '+brl(t.cap/100)]]);
  const meter=add(box,'progress');
  meter.max=Math.max(1,t.cap);meter.value=t.spent+reserved;
  meter.setAttribute('aria-label','Garden spending and reservations');
  add(box,'p',brl(t.spent/100)+' paid · '+brl(reserved/100)+' reserved for pending orders');
  add(box,'p','Fresh '+litres(t.fresh||0)+' · reclaimed '+litres(t.reclaimed||0)+' · stored rain '+litres(t.cistern||0)+' · direct rain '+litres(t.rain||0));
  if(t.blockedWater)add(box,'p','Irrigation limited to protect drinking water. Crops may dry out.','roda-warning');
  if(t.short){
   const amount=brl(t.short/100);
   const alert=row(box);
   add(alert,'strong','Next order exceeds the allowance by '+amount+'.','roda-warning');
   action(alert,'Propose extra '+amount,()=>submit(gate(s,'renew',[t.site,t.short],['spending'],'Increase allowance for '+label+' by '+amount,t.short/100)),'roda-primary');
  }
 }
}

function workLedger(parent,work){
 const entries=Object.entries(work||{});
 if(!entries.length){add(parent,'p','No duties recorded this period.');return;}
 const rows=add(parent,'div','','roda-work');
 for(const [id,duties] of entries){
  const tags=Object.entries(duties).filter(([key,t])=>!['missed','foregone'].includes(key)&&t>0)
   .map(([key,t])=>title(key)+' '+walkText(t/HOUR));
  if(duties.missed)tags.push(duties.missed+' shifts missed · estimated '+brl(duties.foregone||0)+' forgone');
  voice(rows,id,nameOf(id),tags.join(' · '));
 }
}
function reviewPanel(parent,s,r,submit){
 const box=add(parent,'article','','roda-review');
 const promise=r.rules.promise||r.rules.commitment;
 // Older reviews appended the qualitative promise to the measured result.
 const result=r.text.endsWith(' '+promise+'.')?r.text.slice(0,-promise.length-2):r.text;
 add(box,'p','Measured goal · '+result,r.achieved===true?'roda-approved':r.achieved===false?'roda-warning':'roda-status');
 const pending=s.commons.queue.find(p=>p.type==='judgment'&&p.args[0]===r.day);
 const status=r.judgment?'Village judgment · '+r.judgment:pending?'Awaiting replies on proposal '+pending.id+' · '+pending.args[1]:'Open for discussion';
 heading(box,'Our commitment · '+promise);
 add(box,'strong',status,'roda-verdict');
 if(r.dissent?.length){
  const warning=add(box,'div','','roda-warning');
  add(warning,'strong','Still in dispute');
  lines(warning,r.dissent);
 }
 const people=fold(box,'Who gave up time?','voices-'+r.day);
 people.open=r===s.commons.reviews[0];
 for(const v of r.testimony||[])voice(people,v.id,v.name,v.view);
 workLedger(fold(box,'Hours by resident','hours-'+r.day),r.work);
 lines(box,r.evidence);
 if(!r.judgment&&!pending){
  add(box,'p','How did we do? Bring your assessment to the group.');
  const choices=row(box);
  for(const answer of ['Kept','Needs discussion','Revisit later']){
   action(choices,answer,()=>submit(gate(s,'judgment',[r.day,answer],['work'],'Day '+(r.day+1)+' review · '+answer)));
  }
 }
}

function observation(parent,s,count){
 const days=(s.fieldNotes?.days||[]).slice(-count);
 const valid=days.filter(d=>d.complete);
 const diet={};
 for(const day of valid)for(const [source,n] of Object.entries(day.diet||{}))diet[source]=(diet[source]||0)+n;
 const pre=valid.length+' of '+count+' days';
 const box=add(parent,'div');
 add(box,'strong',count===1?'Yesterday':pre);
 if(!valid.length){add(box,'p','Awaiting a complete day.');return;}
 add(box,'p',Object.entries(diet).map(([k,v])=>v.toFixed(1)+' '+k).join(', ')||'No meal origins recorded.');
 const hours=valid.reduce((sum,d)=>sum+(d.hungryTime||0),0)/HOUR;
 const missed=valid.every(d=>d.dining)?valid.reduce((sum,d)=>sum+d.dining.missed,0):null;
 add(box,'p',walkText(hours)+' with acute hunger · '+(missed==null?'missed meals unverified':missed+' meals missed'));
}
export function reviewRecords(parent,s,c,submit){
 if(c.reviews.length){
  const [latest,...earlier]=c.reviews;
  heading(parent,'Day '+(latest.day+1)+' · '+latest.rules.target);
  reviewPanel(parent,s,latest,submit);
  for(const r of earlier)reviewPanel(fold(parent,'Day '+(r.day+1)+' · '+r.rules.target+' · '+(r.judgment||'No judgment yet'),'review-'+r.day),s,r,submit);
 }
 heading(parent,'This period · next review on Day '+(c.next+1));
 const stock=householdWater(s);
 stats(parent,[['Drinking stock',litres(stock)],['Lowest reading',litres(c.low)],['Promised reserve',litres(c.rules.reserve)]]);
 workLedger(parent,c.work);
 heading(parent,'Resident servings and missed meals');
 const records=add(parent,'div','','roda-choices');
 for(const count of [1,7,28])observation(records,s,count);
}

export function decisionRecords(parent,c,s){
 if(!c.history.length&&!c.decisions?.length)add(parent,'p','When a proposal closes, the terms and replies appear here.');
 for(const p of c.decisions||[]){
  const box=fold(parent,'Day '+(p.day+1)+' · '+p.label,'history-'+p.id);
  add(box,'strong',p.result);
  const field=p.site&&s.projects.find(v=>v.id===p.site&&v.key==='field');
  add(box,'p','Proposal '+p.id+' · revision '+p.revision+' · from '+nameOf(p.proposer||'Player')+(field?' · Field '+field.number:''));
  if(p.affected?.length)add(box,'p','Affected · '+p.affected.map(nameOf).join(', '));
  if(p.original){
   box.open=true;
   previousTerms(box,p,true);
  }else if(p.amendment)add(box,'p',p.amendment);
  lines(box,p.reasons);
  if(p.alternatives?.length)add(box,'p','Options considered · '+p.alternatives.join(' · '));
  const yes=[];
  for(const id of p.eligible||[]){
   const answer=p.replies?.[id];
   if(answer==='yes')yes.push(nameOf(id));
   else voice(box,id,nameOf(id),answer||'No reply recorded.');
  }
  if(yes.length)add(box,'p','In favour · '+yes.join(', '));
 }
 // Standing garden permissions also write to the legacy history, so the
 // chronology need not line up with the separate structured decision list.
 const recorded=new Set((c.decisions||[]).map(p=>'Day '+(p.day+1)+' · '+p.label+' · '+p.result));
 for(const entry of c.history){
  if(![...recorded].some(prefix=>entry.startsWith(prefix)))add(parent,'p',entry);
 }
}
