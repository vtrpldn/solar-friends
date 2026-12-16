import {roomFor,used,receivingStock} from './stores.js';
import {projectLabel} from './project-names.js';
import {quantityText} from './material-measures.js';

function contents(items,materials) {
  return Object.entries(items||{}).filter(([,n])=>n>0)
    .map(([id,n])=>quantityText(id,n)+' '+materials[id].name.toLowerCase()).join(' · ') || 'Empty';
}
export function storagePanel(s,defs,materials,inspect,open,onToggle){
  const panel=document.createElement('details');
  panel.className='local-stores';
  panel.open=open;
  panel.ontoggle=()=>{if(panel.isConnected)onToggle(panel.open);};
  const sites=s.projects.filter(p=>roomFor(p,defs)&&!p.removal);
  const title=document.createElement('summary');
  title.textContent='Storage locations · '+sites.length+' buildings';
  panel.append(title);
  function row(name,items,site){
    const line=document.createElement('div');
    const heading=document.createElement(site?'button':'strong');
    heading.textContent=name;
    if(site)heading.onclick=()=>inspect(site.id);
    const list=document.createElement('span');
    list.textContent=contents(items,materials);
    line.append(heading,list);panel.append(line);
  }
  for(const p of sites){
    const room=roomFor(p,defs);
    row(projectLabel(p,defs)+' · '+used(p)+' / '+room.capacity+(p.storagePaused?' · Intake paused':''),p.stores,p);
  }
  for(const r of s.people)if(r.stockRun?.picked)row(r.name+' · In transit',{[r.stockRun.id]:r.stockRun.n});
  row(s.mode==='sandbox'?'Receiving · Unlimited supplies':'Receiving crates · Unsorted supplies',receivingStock(s,defs));
  return panel;
}

export function renderShelves(p,defs,materials,change){
  const panel=document.getElementById('local-shelves');
  const room=roomFor(p,defs);
  panel.hidden=!room||!!p.removal;
  if(panel.hidden)return;
  panel.querySelector('strong').textContent=room.name+' · '+used(p)+' / '+room.capacity;
  panel.querySelector('meter').max=room.capacity;
  panel.querySelector('meter').value=used(p);
  panel.querySelector('p').textContent=contents(p.stores,materials);
  const button=panel.querySelector('button');
  button.textContent=p.storagePaused?'Resume stocking':'Pause stocking';
  button.title='Existing supplies remain available for collection.';
  button.onclick=()=>{p.storagePaused=!p.storagePaused;change();};
}
