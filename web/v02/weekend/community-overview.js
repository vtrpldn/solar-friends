import {counted} from './amounts.js';
import {applicants,availableHomes,bedsFree,welcomeHomes,PROJECTS} from './simulation.js';
import {needMeters} from './resident-needs.js';
import {profileFor} from './resident-personality.js';
import {walkText} from './garden-estimate.js';
import {HOUR} from './weather.js';
import {brl} from './money.js';
import {clock} from './village-life.js';
import {CAST,names} from '../residents/roster.js';

const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const atWork=r=>r.job!=null||r.operation!=null||r.linkJob!=null||r.removalJob!=null||r.stockRun||r.errand||r.unpack||r.action==='service'||r.action==='roadwork';
const needsHelp=r=>r.needBlocked||needMeters(r).some(([,v])=>v<25);
const filters={
  all:()=>true,
  help:needsHelp,
  work:r=>!r.outsideWork&&atWork(r),
  town:r=>r.outsideWork||r.action==='town',
  camp:r=>r.home==null,
};
function residentAgreement(s,id,anchor,openRoda){
  const c=s.commons;
  if(!c||!id||!anchor)return;
  const items=[],work=c.work[id];
  if(c.assigned.includes(id))items.push('On the garden water rota');
  if(work?.water)items.push(walkText(work.water/HOUR)+' carrying water this period');
  if(work?.missed)items.push(counted(work.missed,'missed shift')+' · estimated '+brl(work.foregone||0)+' forgone');
  const own=c.suggestions?.find(v=>v.proposer===id);
  if(own)items.push(own.label+' · '+own.reason);
  const pending=c.queue.filter(p=>p.eligible?.includes(id));
  const objection=pending.find(p=>p.replies[id]&&p.replies[id]!=='yes');
  const subject=objection||pending.find(p=>p.proposer===id)||pending[0];
  if(subject){
    const reply=subject.replies[id];
    items.push('Proposal '+subject.id+' · '+subject.label,reply==='yes'?'In favour':reply||'Has yet to reply');
  }
  if(!items.length)return;
  const section=document.createElement('section');
  section.className='resident-roda';
  const title=document.createElement('h3');
  title.textContent='At the roda';
  section.append(title);
  for(const line of items){
    const p=document.createElement('p');
    p.textContent=line;section.append(p);
  }
  if(openRoda){
    const button=document.createElement('button');
    button.type='button';button.textContent='Open weekly roda';button.onclick=openRoda;section.append(button);
  }
  anchor.after(section);
}
export function renderCommunity(s,view,openRoda){
  const query=view.querySelector('input'),filter=view.querySelector('select');
  const roster=document.getElementById('roster');
  const selected=roster.querySelector('.resident-picker[aria-pressed="true"]')?.closest('.person');
  const detail=document.getElementById('resident-detail');
  const profile=detail.querySelector('.resident-profile');
  residentAgreement(s,selected?.dataset.resident,profile?.querySelector('.resident-plan'),openRoda);
  const prompt=document.createElement('p');
  prompt.setAttribute('role','status');
  function update(){
    const term=normalize(query.value.trim());
    let found=0;
    for(const p of s.people){
      const row=roster.querySelector('[data-resident="'+p.id+'"]');
      row.hidden=!filters[filter.value](p)||!normalize(p.name+' '+profileFor(p).role).includes(term);
      if(!row.hidden)found++;
    }
    view.querySelector('output').textContent=found+' of '+s.people.length;
    // Keep the selection for clearing the filter, but remove its actions from
    // the panel while that person is hidden. Leave focus in the filter.
    if(!found||!selected||selected.hidden){
      prompt.textContent=found?'Select a resident from the list to see their profile.':'No residents match. Try another name or filter.';
      if(!prompt.parentNode)detail.replaceChildren(prompt);
    }else if(profile&&!profile.parentNode){
      detail.replaceChildren(profile);
      detail.scrollTop=0;
    }
  }
  query.oninput=filter.onchange=update;
  const beds=availableHomes(s).map(home=>({free:Math.max(0,bedsFree(s,home))})).reduce((n,p)=>n+p.free,0);
  const letters=applicants(s).length;
  const welcome=s.people.filter(p=>p.welcome?.guest===p.id).map(p=>p.name);
  const intake=CAST.every(id=>s.people.some(r=>r.id===id))?'Village full':
    letters+' in Neighbours'+(s.mode==='sandbox'?'':' · next letters in '+(7-clock(s.time).absoluteDay%7)+'d');
  view.querySelector('p').textContent=[
    counted(s.people.filter(needsHelp).length,'needs help','need help'),counted(beds,'free bed'),
    s.people.filter(filters.work).length+' on village tasks',s.people.filter(filters.town).length+' on town trips',
    welcome.length?'Settling in · '+welcome.join(', '):intake,
    ...(s.community?.arrivals||[]).map(a=>names[a.id]+(a.reason?' · retry on Day ':' moves in on Day ')+(a.day+1)),
    ...(s.commons?.queue||[]).filter(p=>p.type==='welcome').map(p=>names[p.args[0]]+' · invitation under review'),
  ].join('   /   ');
  update();
}

export function suggestBed(s,r,detail,select){
  if(r.home!=null||select.disabled)return;
  // The picker also checks the route from this resident, not just from camp.
  const eligible=new Set([...select.options].filter(o=>!o.disabled).map(o=>o.value));
  const best=welcomeHomes(s,r.id).find(({home})=>eligible.has(String(home.id)));
  if(!best)return;
  const button=document.createElement('button');
  button.type='button';
  const who=best.mates.map(m=>m.name).join(', ');
  button.textContent='Accept suggestion · '+PROJECTS[best.home.key].name+(who?' with '+who:'');
  button.onclick=()=>{select.value=String(best.home.id);select.onchange();};
  detail.append(button);
}
