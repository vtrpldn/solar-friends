// Read only while Systems is open. No new save fields or simulation steps.
import {isAway} from './away.js';
import {inboundStock,storageCapacity,storedMaterials} from './simulation.js';
import {storageProblem} from './village-alerts.js';
import {housingCoverage} from './housing-coverage.js';
import {icon} from './almanac-index.js';

export function storageReading(s){
  if(s.mode==='sandbox')return {value:'Unlimited',status:'neutral',summary:'Sandbox'};
  const capacity=storageCapacity(s),free=capacity-storedMaterials(s);
  const incoming=inboundStock(s);
  const blocked=storageProblem(s);
  const space=Math.max(0,Math.floor(free-incoming));
  return {
    value:space+' free',
    status:blocked?.urgent?'alert':blocked||!space?'watch':'good',
    summary:blocked?.title || (incoming>free?'Incoming goods need space':incoming?Math.ceil(incoming)+' reserved for arrivals':capacity+' total spaces'),
    detail:blocked?.detail || 'Free space after accounting for incoming goods.',
  };
}

// Match the red band on the Residents meters. A person already addressing
// one need can still need help with another. Keep each name on one line.
export function wellbeing(s){
  const rows=[];
  for(const r of s.people){
    if(isAway(r)||r.action==='town'||r.canoe)continue;
    const n=r.needs||{},task=r.needTask?.kind;
    const issues=[];
    if(r.energy<25&&r.tentPhase!=='inside'&&r.action!=='rest')issues.push('exhausted');
    if(n.hunger<25&&task!=='hunger')issues.push('hungry');
    if(n.hydration<25&&task!=='hydration')issues.push('thirsty');
    if(Math.min(n.bladder,n.bowels)<25&&task!=='bladder'&&task!=='bowels')issues.push('needs a toilet');
    if(n.hygiene<25&&task!=='hygiene')issues.push('needs to wash');
    if(n.social<25&&task!=='social'&&task!=='gather')issues.push('needs company');
    if(n.fun<25&&task!=='fun'&&task!=='gather')issues.push('needs recreation');
    if(issues.length)rows.push({id:r.id,name:r.name,issues});
  }
  return rows;
}

export function installSystemsSummary({state,showResident,showStorage}){
  const menu=document.getElementById('systems-menu');
  const home=menu.querySelector('[data-need=housing]');
  const stores=menu.querySelector('[data-need=storage]');
  const section=document.getElementById('wellbeing');
  const list=section.querySelector('div');
  const summary=menu.querySelector('summary');
  for(const button of menu.querySelectorAll('#supplies [data-panel]'))button.prepend(icon(button.dataset.panel));
  menu.querySelector('#tank-attention').prepend(icon('sanitation'));
  home.prepend(icon('directory'));
  stores.prepend(icon('items'));
  stores.onclick=()=>{summary.focus({preventScroll:true});showStorage();};
  function read(button,{value,status,summary,detail}){
    button.querySelector('b').textContent=value;
    button.querySelector('em').textContent=({good:'✓ ',watch:'! ',alert:'! ',neutral:'· '})[status]+summary;
    button.dataset.status=status;
    button.title=detail||summary;
  }
  function render(){
    if(!menu.open)return;
    const s=state();
    const {covered,total,homes,tents,uncovered}=housingCoverage(s);
    const selected=uncovered[0]??s.people.find(r=>r.home==null)?.id??s.people[0]?.id;
    home.disabled=selected==null;
    home.onclick=()=>{
      summary.focus({preventScroll:true});
      showResident(selected,'Work & home');
    };
    const missing=total-covered;
    read(home,{
      value:covered+' of '+total,
      status:missing?'watch':'good',
      summary:missing?missing+' without a bed':[homes&&homes+' in homes',tents&&tents+' in tents'].filter(Boolean).join(' · ')||'No residents',
      detail:homes+' residents can use homes and '+tents+' can use tents. Review Work & home.',
    });
    read(stores,storageReading(s));
    const rows=wellbeing(s);
    // Retain focus during live updates, including when a concern clears.
    const active=list.contains(document.activeElement);
    const keep=new Set(rows.map(row=>row.id));
    for(const button of [...list.children])if(!keep.has(button.dataset.person))button.remove();
    for(const {id,name,issues} of rows){
      let button=[...list.children].find(b=>b.dataset.person===id);
      if(!button){
        button=document.createElement('button');
        button.dataset.person=id;
        button.onclick=()=>{summary.focus({preventScroll:true});showResident(id,'Overview');};
        list.append(button);
      }
      const label=name+' · '+issues.join(', ');
      if(button.textContent!==label)button.textContent=label;
    }
    section.hidden=!rows.length;
    if(active&&!list.contains(document.activeElement))(list.firstElementChild||home).focus();
  }
  menu.addEventListener('toggle',render);
  return render;
}
