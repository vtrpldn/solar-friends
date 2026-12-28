import {methods,subjects,targets,commitments,defaults,found,gate} from './commons.js';
import {householdWater} from './reserve.js';
import {brl} from './money.js';
import {action,add,choice,fold,heading,litres,portrait,row,stats,title,voice} from './roda-display.js';
import {proposalCard} from './roda-proposal.js';
import {decisionRecords,gardenRecords,reviewRecords} from './roda-records.js';

const sessions=new WeakMap();
const methodText={
 consent:'Everyone responds. Resolve serious objections before going ahead.',
 consensus:'Every member needs to say yes to the same terms.',
 majority:'More than half of all eligible members must agree. An absent member has a day to reply.'
};
const numbered=(options,unit)=>options.map(n=>[n,n+' '+unit]);
const asMethods=methods.map(m=>[m,title(m)]);
const goalText=rules=>{
 if(rules.target==='Village crops eaten')return (rules.share??50)+'% of meals from crops';
 if(['Clean river','Local power'].includes(rules.target))return rules.target+' · '+(rules.priorityValue??80)+'%';
 return rules.target;
};

function agreementForm(parent,s,rules,submit){
 const form=add(parent,'div','','roda-form');
 const main=add(form,'div','','roda-fields');
 const method=choice(main,'Default decision method',asMethods,rules.method);
 const reserve=choice(main,'Drinking reserve',numbered([0,10,15,30,60,120],'L'),rules.reserve);
 const target=choice(main,'Shared priority',targets,rules.target);
 const explanation=add(form,'p','','roda-prompt');
 const targetOptions=add(form,'div','','roda-fields');
 const share=choice(targetOptions,'Crop target (%)',[10,25,50,75,90,100],rules.share??50);
 const percent=choice(targetOptions,'Minimum share or quality (%)',[0,10,25,50,75,80,90,100],rules.priorityValue??80);
 const period=choice(targetOptions,'Review every',numbered([7,28,90],'days'),rules.period);
 const commitment=choice(targetOptions,'Our commitment',commitments,rules.commitment);
 const update=()=>{
  explanation.textContent=methodText[method.value];
  share.parentNode.hidden=target.value!=='Village crops eaten';
  percent.parentNode.hidden=!['Clean river','Local power'].includes(target.value);
 };
 method.onchange=target.onchange=update;
 update();
 const more=fold(form,'Commitments and decision rules','rules');
 const promise=add(add(more,'label','Our own words (optional)'),'input');
 promise.type='text';promise.maxLength=120;promise.value=rules.promise||'';
 promise.placeholder='What should we remember when we meet again?';
 const limits=add(more,'div','','roda-fields');
 const limit=choice(limits,'Major investment (R$)',[100,250,500,1000,2500],rules.limit);
 const trial=choice(limits,'One harvest without a new vote',[[0,'Review every field'],...[4,9,18,36].map(n=>[n,'Up to '+n+' cells · '+n*4+' m²'])],rules.trialCells||0);
 add(more,'p','A small trial still has to protect drinking water, stay below the spending threshold and answer objections.');
 heading(more,'How we decide by subject');
 const exceptions=add(more,'div','','roda-fields');
 const choices=subjects.map(k=>{
  const field=choice(exceptions,title(k),[['default','Follow default'],...asMethods],rules.exceptions[k]||'default');
  field.setAttribute('aria-label',k);
  return [k,field];
 });
 add(more,'p','Every relevant rule must pass. New rules apply to future proposals. A missing reply never counts as a yes.');
 const footer=row(form);
 action(footer,s.commons?'Bring changes to the roda':'Adopt founding agreement',()=>{
  const selected=Object.fromEntries(choices.filter(([,v])=>v.value!=='default').map(([k,v])=>[k,v.value]));
  const next={method:method.value,reserve:+reserve.value,target:target.value,share:+share.value,
   priorityValue:+percent.value,commitment:commitment.value,period:+period.value,limit:+limit.value,
   trialCells:+trial.value,exceptions:selected};
  if(promise.value.trim())next.promise=promise.value.trim();
  if(!s.commons){
   if(found(s,next))submit('The founding agreement is in place.');
   return;
  }
  const result=gate(s,'rules',[next],['rules'],'Change agreement · '+next.method+' · '+litres(next.reserve)+' · '+goalText(next));
  submit(result);
 },'roda-primary');
 add(footer,'span',s.commons?'Members use the current rules to decide.':'You can propose changes at a later roda.','roda-caption');
}

function waterRota(parent,s,c,submit){
 heading(parent,'Who can carry garden water?');
 add(parent,'p','Choose volunteers to cover irrigation. Leave everyone unchecked for an open rota. Paid shifts and illness can affect availability.');
 const list=add(parent,'div','','roda-volunteers');
 const volunteers=s.people.filter(r=>!r.farewell).map(r=>{
  const option=add(list,'label');
  const box=add(option,'input');box.type='checkbox';box.checked=c.assigned.includes(r.id);
  portrait(option,r.id);
  const copy=add(option,'span');
  add(copy,'strong',r.name);
  add(copy,'span',r.wellbeing?.ill?'Recovering':r.outsideJobEnabled?'Weekday shifts':'Village days');
  return {id:r.id,box};
 });
 action(row(parent),'Propose rota',()=>{
  const ids=volunteers.filter(v=>v.box.checked).map(v=>v.id);
  const names=s.people.filter(r=>ids.includes(r.id)).map(r=>r.name);
  submit(gate(s,'rota',[ids],['work','water'],'Garden water · '+(names.join(', ')||'open rota')));
 },'roda-primary');
}

export function renderCommons(s,root,again,notify){
 if(s.mode==='sandbox')return root;
 const c=s.commons,rules=c?.rules||defaults();
 const body=add(root,'div','','community-agreement');
 const session=sessions.get(s)||{tab:'meeting'};
 sessions.set(s,session);
 // A new proposal should be findable immediately even when the last visit
 // ended in a review. Keep the reader's place for ordinary redraws.
 if(c&&session.serial!==c.serial){session.serial=c.serial;session.tab='meeting';}
 function submit(message,id){
  session.tab='meeting';
  if(message)notify(message);
  again();
  id??=message?.match(/^Roda #(\d+)/)?.[1];
  const screen=document.getElementById('neighbours-screen');
  const focus=screen?.querySelector(id?'[data-proposal="'+id+'"]':'[data-proposal]')||screen?.querySelector('[data-roda-tab="meeting"]');
  if(focus){
   focus.focus({preventScroll:true});
   focus.scrollIntoView({block:'nearest'});
  }
 }
 const header=add(body,'div','','roda-head');
 const intro=add(header,'div');
 heading(intro,c?'Our agreement':'Founding agreement');
 add(intro,'p',c?'Decide by '+rules.method+' · '+(rules.promise||rules.commitment):'Decide how to act together, what to protect and what to work toward.');
 const faces=add(header,'div','','roda-faces');
 for(const person of s.people.slice(0,5))portrait(faces,person.id);
 if(s.people.length>5)add(faces,'b','+'+(s.people.length-5));
 if(!c){
  agreementForm(body,s,rules,submit);
  return add(root,'div','','roda-agenda');
 }
 stats(body,[['Shared priority',goalText(rules)],['Drinking reserve',litres(rules.reserve),litres(householdWater(s))+' available'],['Major investment',brl(rules.limit)],['Next review','Day '+(c.next+1),'Every '+rules.period+' days']]);
 const nav=add(body,'nav','','roda-tabs');nav.setAttribute('aria-label','Weekly roda');
 const panels=new Map();
 function show(id){
  for(const [key,{button,panel}] of panels){
   button.setAttribute('aria-pressed',String(id===key));panel.hidden=id!==key;
  }
  session.tab=id;
 }
 function page(id,text){
  const button=action(nav,text,()=>{
   show(id);
   panel.scrollIntoView({block:'start'});
  });
  button.dataset.rodaTab=id;
  const panel=add(body,'div','','roda-page');
  panel.id='roda-page-'+id;button.setAttribute('aria-controls',panel.id);
  panels.set(id,{button,panel});
  return panel;
 }
 const meeting=page('meeting','Discussion'+(c.queue.length?' · '+c.queue.length:''));
 const rota=page('rota','Volunteer water rota');
 const reviews=page('reviews','Evidence and weekly reviews');
 const history=page('history','Decisions');
 const rulesPage=page('rules','Propose changes to our agreement');
 show(panels.has(session.tab)?session.tab:'meeting');
 agreementForm(rulesPage,s,rules,submit);
 waterRota(rota,s,c,submit);
 reviewRecords(reviews,s,c,submit);
 decisionRecords(history,c,s);
 if(c.queue.length){
  const agendaItems=c.suggestions?.length||s.community?.agenda?.length;
  if(c.queue.length>1||agendaItems||c.trials.length){
   const jump=row(meeting);
   const choices=c.queue.map(p=>['[data-proposal="'+p.id+'"]','#'+p.id+' · '+p.label]);
   if(agendaItems)choices.unshift(['.roda-agenda','What residents raised']);
   if(c.trials.length)choices.push(['.roda-garden','Garden results']);
   const target=choice(jump,'Jump to',choices,choices[0][0]);
   target.parentNode.className='roda-jump';
   action(jump,'Go',()=>{
    const entry=meeting.querySelector(target.value);
    if(entry){entry.tabIndex=-1;entry.focus({preventScroll:true});entry.scrollIntoView({block:'start'});}
   });
  }
  add(meeting,'p','Close the Almanac and resume time to hear replies. While a proposal waits, care and existing work continue.','roda-prompt');
  for(const p of c.queue)proposalCard(meeting,s,p,submit);
 }
 const agenda=add(meeting,'div','','roda-agenda');
 if(c.suggestions?.length){
  heading(agenda,'From the residents');
  for(const suggestion of c.suggestions){
   const person=s.people.find(r=>r.id===suggestion.proposer);
   if(person)voice(agenda,person.id,person.name+' · '+suggestion.label,suggestion.reason+(suggestion.crop?' Draw a field in Build to propose a site.':''));
  }
 }
 gardenRecords(meeting,s,c,submit);
 if(c.reviews.length){
  const latest=c.reviews[0],footer=row(meeting);
  meeting.prepend(footer);
  if(latest.dissent?.length)add(footer,'span',latest.dissent.length+' unresolved concerns','roda-caption');
  add(footer,'strong','Day '+(latest.day+1)+' · '+(latest.judgment||'Our commitment is up for review'));
  action(footer,'Read the latest review',()=>{panels.get('reviews').button.click();panels.get('reviews').button.focus({preventScroll:true});});
 }
 return agenda;
}
