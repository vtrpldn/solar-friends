import {reservedCents} from './trial-budget.js';
import {methods,subjects,targets,commitments,defaults,found,gate,revise,closeProposal} from './commons.js';
import {householdWater} from './reserve.js';
import {HOUR} from './weather.js';
import {brl} from './money.js';

export function renderCommons(s,root,again,notify){
 if(s.mode==='sandbox')return;
 const c=s.commons,rules=c?.rules||defaults();
 function add(parent,tag,text=''){
  const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
 }
 function button(parent,title,fn){
  const b=add(parent,'button',title);b.type='button';
  b.onclick=()=>{const result=fn();if(typeof result==='string'&&result)notify(result);again();};
 }
 function pick(parent,title,values,value){
  const select=add(add(parent,'label',title),'select');
  for(const option of values)select.add(new Option(option,option));
  select.value=value;return select;
 }
 const body=add(root,'div');body.className='community-agreement';
 add(body,'h4',c?'Our agreement':'Founding agreement');
 if(c){
  add(body,'p',rules.method+' · Protect '+rules.reserve+' L · Review on Day '+(c.next+1));
  add(body,'p',rules.target+' · '+rules.commitment);
  for(const p of c.queue){
   const box=add(body,'article');box.className='roda-question';
   add(box,'strong','#'+p.id+' · '+p.label);
   add(box,'p',p.subjects.map(k=>k+' — '+(p.rules.exceptions[k]||p.rules.method)).join(' · '));
   add(box,'p','Revision '+p.revision+' · '+p.status+' · '+s.people.filter(r=>p.replies[r.id]==='yes').length+' of '+s.people.length+' in favour');
   if(p.type==='welcome'){
    const ahead=(s.community?.arrivals||[]).length+c.queue.filter(q=>q.type==='welcome'&&q.id<p.id).length;
    const residents=s.people.length+ahead+1;
    add(box,'p','If earlier invitations go ahead, '+residents+' people need '+residents*3+' portions and '+residents*3+' L per day.');
   }
   for(const r of s.people)if(p.replies[r.id]!=='yes')add(box,'p',r.name+' · '+(p.replies[r.id]||'Awaiting reply'));
   if(p.type==='field'){
    const [x,z,size,rot,plan]=p.args;
    add(box,'p','Cell '+x+', '+z+' · '+plan.crops.join(', ')+' · '+(plan.irrigation===false?'rain only':'irrigated')+' · '+(plan.rotation==='rest'?'one harvest':'recurring'));
    const cap=pick(box,'Total allowance',[...new Set([p.cap,0,5000,15000,30000,50000,100000].map(n=>String(n/100)))],p.cap/100);
    cap.setAttribute('aria-label','Total allowance in reais');
    const update=()=>{const next=Math.round(Number(cap.value)*100);if(next!==p.cap){revise(s,p,p.args);p.cap=next;}};
    button(box,'Offer a smaller trial',()=>{
     update();const w=Math.max(2,Math.floor(size[0]/2));
     revise(s,p,[x,z,[w,size[1]],rot,{...plan,rotation:'rest'}]);
     p.label='Trial · '+w*2+' × '+size[1]*2+' m';
    });
    button(box,'Use rain only',()=>{update();revise(s,p,[x,z,size,rot,{...plan,irrigation:false}]);});
    button(box,'Delegate within limits',()=>{update();p.delegate=true;p.allowTrial=true;});
   }else button(box,'Authorize if agreed',()=>{p.delegate=true;});
   if(p.delegate)add(box,'p','Delegated · residents will act when the terms are met.');
   if(p.failure)add(box,'p','The action is on hold. Resolve the cause, then reconsider.');
   if(!p.postponed)button(box,'Postpone one week',()=>{p.postponed=s.time+7*24*HOUR;p.delegate=false;p.status='Postponed one week';});
   button(box,'Reconsider',()=>revise(s,p,p.args));
   button(box,'Withdraw',()=>closeProposal(s,p,'Withdrawn'));
  }
  for(const t of c.trials.filter(t=>s.projects.some(p=>p.id===t.site))){
   const beds=s.projects.find(p=>p.id===t.site)?.cultivation?.beds||[];
   const irrigated=beds.reduce((sum,b)=>sum+(b.irrigated||0),0);
   add(body,'p','Garden '+t.site+' · '+irrigated.toFixed(1)+' L applied to current beds · '+(t.harvest||0)+' kg brought to stores');
   add(body,'p','Garden '+t.site+' · '+brl(t.spent/100)+' paid · '+brl(reservedCents(t)/100)+' reserved of '+brl(t.cap/100)+(t.short?' · short '+brl(t.short/100):''));
   if(t.short)button(body,'Propose extra '+brl(t.short/100),()=>gate(s,'renew',[t.site,t.short],['spending'],'Increase garden allowance by '+brl(t.short/100),t.short/100));
  }
 }
 const form=c?add(body,'details'):body;
 if(c)add(form,'summary','Propose changes to our agreement');
 const method=pick(form,'Default decision method',methods,rules.method);
 add(form,'p','Consent addresses serious objections. Consensus needs everyone’s support. Majority needs more than half of all members. Allow one day for absent members. Resume time to hear replies.');
 const reserve=pick(form,'Drinking reserve (L)',[0,10,15,30,60,120],rules.reserve);
 const target=pick(form,'Shared priority',targets,rules.target);
 const details=add(form,'details');add(details,'summary','Commitments and decision rules');
 const commitment=pick(details,'Commitment',commitments,rules.commitment);
 const share=pick(details,'Crop target (%)',[10,25,50,75,90,100],rules.share??50);
 const period=pick(details,'Review every (days)',[7,28,90],rules.period);
 const limit=pick(details,'Major investment (R$)',[100,250,500,1000,2500],rules.limit);
 const choices=subjects.map(k=>[k,pick(details,k,['default',...methods],rules.exceptions[k]||'default')]);
 button(form,c?'Bring changes to the roda':'Adopt founding agreement',()=>{
  const exceptions=Object.fromEntries(choices.filter(([,v])=>v.value!=='default').map(([k,v])=>[k,v.value]));
  const next={share:+share.value,method:method.value,reserve:+reserve.value,limit:+limit.value,target:target.value,commitment:commitment.value,period:+period.value,exceptions};
  if(!c)return found(s,next);
  return gate(s,'rules',[next],['rules'],'Change agreement · '+next.method+' · '+next.reserve+' L · '+next.target+' · '+next.commitment+' · '+next.period+' days · R$'+next.limit+' · '+Object.entries(exceptions).map(([k,v])=>k+' — '+v).join(' / '));
 });
 if(!c)return;
 const helpers=add(body,'details');add(helpers,'summary','Volunteer water rota');
 const volunteers=s.people.map(r=>{
  const label=add(helpers,'label',r.name+(r.outsideJobEnabled?' · weekday shifts':''));
  const input=add(label,'input');input.type='checkbox';input.checked=c.assigned.includes(r.id);
  return {id:r.id,input};
 });
 button(helpers,'Propose rota',()=>{
  const ids=volunteers.filter(v=>v.input.checked).map(v=>v.id);
  return gate(s,'rota',[ids],['work','water'],'Garden water · '+(ids.join(', ')||'open rota'));
 });
 const report=add(body,'details');add(report,'summary','Evidence and weekly reviews');
 add(report,'p','Household water · '+householdWater(s).toFixed(1)+' L now · low '+c.low.toFixed(1)+' L');
 for(const n of [7,28]){
  const days=(s.fieldNotes?.days||[]).filter(d=>d.complete).slice(-n);
  const food={};for(const row of days)for(const [k,v] of Object.entries(row.diet||{}))food[k]=(food[k]||0)+v;
  add(report,'p',days.length+' of '+n+' days · '+days.filter(d=>d.hungry).length+' with hunger · '+(Object.entries(food).map(([k,v])=>v.toFixed(1)+' '+k).join(', ')||'No meals recorded'));
 }
 for(const r of s.people){
  const entries=Object.entries(c.work[r.id]||{}).filter(([key])=>!['missed','foregone'].includes(key));
  if(entries.length)add(report,'p',r.name+' · '+entries.map(([k,v])=>k+' '+(v/HOUR).toFixed(1)+' h').join(' · '));
 }
 for(const r of c.reviews){
  add(report,'p','Day '+(r.day+1)+' · '+r.text);
  for(const voice of r.testimony||[])add(report,'p',voice.name+' · '+voice.view);
  if(r.judgment)add(report,'strong',r.judgment);
  else for(const choice of ['Kept','Needs discussion','Revisit later'])button(report,choice,()=>gate(s,'judgment',[r.day,choice],['work'],'Day '+(r.day+1)+' review · '+choice));
 }
 for(const entry of c.history.slice(0,8))add(report,'p',entry);
}
