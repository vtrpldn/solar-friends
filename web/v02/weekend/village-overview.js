// Almanac → Overview. Today answers three questions in order: is anything wrong, how long will things
// last, and what comes next. The week ahead, all goals and the records each have a section of their own.
import {villageReport} from './village-report.js';
import {pageSections} from './almanac-sections.js';
import {weekSummary} from './recovery-options.js';
import {records} from './village-notebook.js';
import {goalChapter,goalList,nextGoal,siteProgress} from './goals-ui.js';
import {campLoads} from './portable-camp.js';
import {outOf} from './amounts.js';
import {PROJECTS,buildQueue} from './simulation.js';
import {projectLabel} from './project-names.js';

const ISSUES=3, SITES=3, EVENTS=12;
const topics={'':'All records',food:'Meals and imports',power:'Energy',habitat:'Habitat and harvests',
  income:'Operating cash',community:'Community life',orders:'Workshop deliveries'};

function add(parent,tag,text,cls) {
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  if(cls)node.className=cls;
  parent.append(node);
  return node;
}
// `record` lets the Almanac's Back button return to the same control.
function button(parent,text,record,action,cls) {
  const node=add(parent,'button',text,cls);
  node.type='button';
  if(record)node.dataset.record=record;
  node.onclick=action;
  return node;
}
// Shows the first rows of a list and a button for the others.
function rowsWithMore(parent,items,limit,row,noun) {
  for(const item of items.slice(0,limit))row(item);
  if(items.length<=limit)return;
  const more=button(parent,'Show '+(items.length-limit)+' more '+noun,'',()=>{
    more.remove();
    const before=parent.childElementCount;
    for(const item of items.slice(limit))row(item);
    const first=parent.children[before];
    (first.querySelector('button')||first).focus();
  },'overview-more');
}

function attention(panel,issues,open) {
  const section=add(panel,'section','','report-priorities');
  // A note such as yesterday's largest change is listed after the problems and not counted as one.
  const problems=issues.filter(i=>!i.note);
  if(!problems.length)add(section,'p','✓ Nothing needs your attention right now.','report-clear');
  else add(section,'h3',problems.length===1?'One thing needs attention':problems.length+' things need attention');
  rowsWithMore(section,[...problems,...issues.filter(i=>i.note)],ISSUES,issue=>{
    const item=add(section,'article','',issue.urgent?'urgent':'');
    item.tabIndex=-1;
    const text=add(item,'div'), title=add(text,'strong');
    if(issue.urgent)add(title,'span','Urgent');
    title.append(issue.title);
    add(text,'p',issue.detail);
    button(item,issue.action,'issue-'+issue.screen,()=>open(issue.screen,issue.options));
  },'to review');
}
function reserves(panel,readings,open,artwork) {
  const ledger=add(panel,'div','','reserve-ledger');
  for(const row of readings) {
    const card=button(ledger,'','reserve-'+row.key,()=>open(row.screen));
    const heading=add(card,'span','','reading-title');
    heading.append(artwork('resource-'+row.key),row.name);
    add(card,'strong',row.value,row.low?'falling':'');
    add(card,'span',row.text);
  }
}
function building(parent,s,report,open,artwork) {
  const section=add(parent,'section');
  if(s.unpack) {
    add(section,'h3','Setting up camp');
    add(section,'p',outOf(s.unpack.delivered.length,campLoads(s).length,'loads')+' delivered. Building starts once the camp is unpacked.');
    return;
  }
  const heading=add(section,'h3','Being built');
  if(report.building>SITES)button(heading,'See all '+report.building,'today-building',()=>open('directory',{filter:'building'}),'overview-link');
  if(!report.building)add(section,'p','Nothing right now. Press B to plan a building.');
  for(const {p:site} of buildQueue(s).slice(0,SITES)) {
    const name=projectLabel(site,PROJECTS,s);
    const line=button(section,'','site-'+site.id,()=>open('directory',{query:name}),'report-line');
    line.append(artwork(PROJECTS[site.key].asset));
    const text=add(line,'span');
    add(text,'strong',name);
    text.append(siteProgress(site));
  }
}
function today(panel,s,open,artwork,act,chapter) {
  const report=villageReport(s);
  attention(panel,report.issues,open);
  reserves(panel,report.readings,open,artwork);
  const next=add(panel,'div','','overview-next');
  if(chapter) {
    const goal=add(next,'section'), heading=add(goal,'h3',s.commons?'Shared priority':'Next goal');
    if(chapter.left>1)button(heading,'All goals','today-goals',()=>open('overview',{section:'goals'}),'overview-link');
    goal.append(nextGoal(s,chapter,act));
  }
  building(next,s,report,open,artwork);
}

function week(panel,s,open) {
  const {money,food,coming}=weekSummary(s);
  for(const [title,row,label,screen] of [['Savings after seven days',money,'Finances','finances'],['Food for seven days',food,'Food','food']]) {
    if(!row)continue;
    const line=add(panel,'article','','week-line'), text=add(line,'div');
    add(text,'span',title);
    add(text,'strong',row.value,row.low?'falling':'');
    add(text,'p',row.detail);
    button(line,label,'week-'+screen,()=>open(screen));
  }
  add(panel,'h3','Coming up');
  if(!coming.length)add(panel,'p','No harvests, deliveries or arrivals are due this week.');
  const list=add(panel,'div','','dated-list');
  rowsWithMore(list,coming,EVENTS,({when,title,detail})=>dated(list,when,title,detail),'this week');
}
function dated(list,when,title,detail) {
  const row=add(list,'div');
  row.tabIndex=-1;
  add(row,'time',when);
  const text=add(row,'span');
  add(text,detail===undefined?'span':'strong',title);
  if(detail)add(text,'span',detail);
}

function goals(panel,s,chapter,act) {
  add(panel,'h3',chapter.title).dataset.hint='goals';
  add(panel,'p',s.commons?'Review the measured goal and the commitment together.':outOf(chapter.goals.length-chapter.left,chapter.goals.length,'goals')+' reached · Chapter '+(chapter.index+1)+' of '+chapter.of);
  if(s.goals?.hidden) {
    const show=button(panel,'Show goals beside the village','',()=>{act({unhide:true});show.remove();});
  }
  panel.append(goalList(s,chapter,act,true));
}

function history(panel,s) {
  const label=add(panel,'label','Show ');
  const filter=add(label,'select');
  for(const [key,title] of Object.entries(topics))filter.add(new Option(title,key));
  filter.value=s.recordPriority||'';
  const body=add(panel,'div');
  const draw=()=>{
    body.replaceChildren();
    const {figures,events}=records(s,filter.value);
    for(const line of figures)add(body,'p',line);
    if(!events.length)return;
    add(body,'h3','What happened');
    const list=add(body,'div','','dated-list');
    rowsWithMore(list,events,EVENTS,e=>dated(list,e.day,e.text),'entries');
  };
  filter.onchange=()=>{
    if(filter.value)s.recordPriority=filter.value;else delete s.recordPriority;
    draw();
  };
  draw();
}

export function renderOverview(panel,s,open,illustrate,act) {
  const artwork=asset=>{
    const img=document.createElement('img');
    img.alt='';
    illustrate(img,asset);
    return img;
  };
  const chapter=s.unpack?null:goalChapter(s), pages=[];
  const page=(id,title,draw)=>{
    const section=document.createElement('section');
    section.className='overview-page';
    draw(section);
    pages.push([id,title,section]);
  };
  page('today','Today',el=>today(el,s,open,artwork,act,chapter));
  page('week','This week',el=>week(el,s,open));
  if(chapter)page('goals',s.commons?'Our agreement':'Goals · '+(chapter.goals.length-chapter.left)+' of '+chapter.goals.length,el=>goals(el,s,chapter,act));
  page('records','Records',el=>history(el,s));
  panel.replaceChildren(...pages.map(p=>p[2]));
  pageSections(panel,'Overview sections',pages);
}
