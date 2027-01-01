// The agreement and what the village is deciding, inside Neighbours → Weekly roda.
import {grownUps} from './family.js';
import {targets,defaults,found,gate,whenHeard} from './commons.js';
import {householdWater} from './reserve.js';
import {brl} from './money.js';
import {shareText} from './resident-money.js';
import {action,add,choice,fold,heading,litres,portrait,row,stats,voice} from './roda-display.js';
import {proposalCard} from './roda-proposal.js';
import {decisionRecords,gardenRecords,reviewRecords} from './roda-records.js';

const numbered=(options,unit)=>options.map(n=>[n,n+' '+unit]);
const goalText=rules=>{
 if(rules.target==='Village crops eaten')return (rules.share??50)+'% of meals from our crops';
 if(['Clean river','Local power'].includes(rules.target))return rules.target+' · '+(rules.priorityValue??80)+'%';
 return rules.target;
};

// Three choices: what is kept back, what one may spend without asking, and
// what the village works toward. How it decides is always the same.
function agreementForm(parent,s,rules,submit){
 const form=add(parent,'div','','roda-form');
 const main=add(form,'div','','roda-fields');
 const reserve=choice(main,'Water we keep for drinking',numbered([0,10,15,30,60,120],'L'),rules.reserve);
 const limit=choice(main,'We ask each other before spending',[100,250,500,1000,2500].map(n=>[n,brl(n)+' or more']),rules.limit);
 const target=choice(main,'What we work toward',targets,rules.target);
 const extra=add(form,'div','','roda-fields');
 const share=choice(extra,'Meals from our own crops',numbered([10,25,50,75,90,100],'%'),rules.share??50);
 const percent=choice(extra,'How far',numbered([50,75,80,90,100],'%'),rules.priorityValue??80);
 const update=()=>{
  share.parentNode.hidden=target.value!=='Village crops eaten';
  percent.parentNode.hidden=!['Clean river','Local power'].includes(target.value);
  extra.hidden=share.parentNode.hidden&&percent.parentNode.hidden;
 };
 target.onchange=update;update();
 const footer=row(form);
 action(footer,s.commons?'Ask the village':'Adopt our agreement',()=>{
  const next={...rules,reserve:+reserve.value,limit:+limit.value,target:target.value,
   share:+share.value,priorityValue:+percent.value};
  if(!s.commons){
   if(found(s,next))submit('The friends shook on it. The agreement is in place.');
   return;
  }
  submit(gate(s,'rules',[next],['rules'],'Change our agreement · keep '+litres(next.reserve)+' · ask from '+brl(next.limit)+' · '+goalText(next)));
 },'roda-primary');
 add(footer,'span',s.commons?'A change to the agreement is decided together.':'You can change it later. The village decides changes together.','roda-caption');
}

function waterRota(parent,s,c,submit){
 add(parent,'p','Tick who carries water to the gardens. Leave everyone unticked and whoever is free does it. Each person has to say yes for themselves.');
 const list=add(parent,'div','','roda-volunteers');
 const volunteers=grownUps(s).filter(r=>!r.farewell).map(r=>{
  const option=add(list,'label');
  const box=add(option,'input');box.type='checkbox';box.checked=c.assigned.includes(r.id);
  portrait(option,r.id);
  const copy=add(option,'span');
  add(copy,'strong',r.name);
  add(copy,'span',r.wellbeing?.ill?'Recovering':r.outsideJobEnabled?'Works in town on weekdays':'In the village all week');
  return {id:r.id,box};
 });
 action(row(parent),'Ask them',()=>{
  const ids=volunteers.filter(v=>v.box.checked).map(v=>v.id);
  const names=s.people.filter(r=>ids.includes(r.id)).map(r=>r.name);
  submit(gate(s,'rota',[ids],['work','water'],'Garden water · '+(names.join(', ')||'whoever is free')));
 },'roda-primary');
}

export function renderCommons(s,root,again,notify){
 if(s.mode==='sandbox')return root;
 const c=s.commons,rules=c?.rules||defaults();
 const body=add(root,'div','','community-agreement');
 function submit(message,id){
  if(message)notify(message);
  again();
  const screen=document.getElementById('neighbours-screen');
  const focus=screen?.querySelector(id?'[data-proposal="'+id+'"]':'[data-proposal]');
  if(focus){
   focus.focus({preventScroll:true});
   focus.scrollIntoView({block:'nearest'});
  }
 }
 const header=add(body,'div','','roda-head');
 const intro=add(header,'div');
 heading(intro,'Our agreement');
 add(intro,'p',c?'What touches everyone, the friends decide together. They sit down at 18:00 when something is waiting, and every Sunday at the roda.':
   'Three things the friends settle between them. Everyday building and planting stay in your hands.');
 const faces=add(header,'div','','roda-faces');
 for(const person of s.people.slice(0,5))portrait(faces,person.id);
 if(s.people.length>5)add(faces,'b','+'+(s.people.length-5));
 if(!c){
  agreementForm(body,s,rules,submit);
  return add(root,'div','','roda-agenda');
 }
 stats(body,[['Kept for drinking',litres(rules.reserve),litres(householdWater(s))+' in the tanks'],
   ['We ask before spending',brl(rules.limit),'on one thing'],['Working toward',goalText(rules)],['What we earn',shareText(s)]]);
 if(c.queue.length){
  const waiting=add(body,'section','','roda-deciding');
  heading(waiting,'For the village to decide');
  add(waiting,'p',whenHeard(s)+'. If nobody there objects, it goes ahead by itself.','roda-caption');
  for(const p of c.queue)proposalCard(waiting,s,p,submit);
 }
 const agenda=add(body,'div','','roda-agenda');
 if(c.suggestions?.length){
  heading(agenda,'From the residents');
  for(const suggestion of c.suggestions){
   const person=s.people.find(r=>r.id===suggestion.proposer);
   if(person)voice(agenda,person.id,person.name+' · '+suggestion.label,suggestion.reason);
  }
 }
 const more=add(body,'div','','roda-more');
 agreementForm(fold(more,'Change our agreement','rules'),s,rules,submit);
 if(c.assigned.length||c.teamRequired||s.projects.some(p=>p.cultivation?.beds.some(b=>b.irrigation)))
  waterRota(fold(more,'Who carries garden water','rota'),s,c,submit);
 if(c.trials.length)gardenRecords(fold(more,'Garden budgets','gardens'),s,c,submit);
 reviewRecords(fold(more,'How we are doing','reviews'),s,c,submit);
 if(c.history.length||c.decisions?.length)decisionRecords(fold(more,'What we decided','history'),c,s);
 return agenda;
}
