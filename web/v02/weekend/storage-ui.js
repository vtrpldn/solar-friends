import {roomFor,used,receivingStock} from './stores.js';
import {outOf, counted} from './amounts.js';
import {projectLabel} from './project-names.js';
import {pendingExports} from './physical-trade.js';
import {quantityText} from './material-measures.js';

function contents(items,materials) {
  return Object.entries(items||{}).filter(([,n])=>n>0)
    .map(([id,n])=>quantityText(id,n)+' '+materials[id].name.toLowerCase()).join(' · ') || 'Empty';
}
export function storageBreakdown(s, defs, capacity) {
  const sites = s.projects.filter(p => roomFor(p, defs));
  const receiving = receivingStock(s,defs);
  const separate = sites.reduce((n,p) => {
    const room = roomFor(p,defs);
    return n + (room.shared ? 0 : room.capacity);
  }, 0);
  const shared = sites.filter(p => roomFor(p,defs).shared);
  const reserved = {};
  for (const order of pendingExports(s))
    reserved[order.material] = (reserved[order.material] || 0) + order.quantity;
  return {sites, receiving, shared, reserved, base: capacity - separate};
}

export function storagePanel(s,defs,materials,inspect,open,onToggle,capacity){
  const panel=document.createElement('details');
  panel.className='local-stores';
  panel.open=open;
  panel.ontoggle=()=>{if(panel.isConnected)onToggle(panel.open);};
  const {sites, receiving, shared, reserved, base} = storageBreakdown(s, defs, capacity);
  const title=document.createElement('summary');
  title.textContent='Storage locations · '+counted(sites.length,'building');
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
  const dockUsed = used({stores:receiving}) + shared.reduce((sum,p) => sum + used(p), 0);
  row(s.mode==='sandbox'?'Receiving · Unlimited supplies':
    `Receiving crates · ${outOf(dockUsed,base,'spaces')}${shared.length ? ' including camp shelves' : ''}`, receiving);
  for(const p of sites){
    const room=roomFor(p,defs);
    row(projectLabel(p,defs)+' · '+outOf(used(p),room.capacity,'spaces')+(room.shared?' · Part of receiving':'')+(p.removal?' · Removal planned':p.storagePaused?' · Intake paused':''),p.stores,p);
  }
  for(const r of s.people)if(r.stockRun?.picked)row(r.name+' · In transit · '+r.stockRun.n,{[r.stockRun.id]:r.stockRun.n});
  if (Object.keys(reserved).length) row('Reserved for sale · '+used({stores:reserved}),reserved);
  return panel;
}

export function renderShelves(p,defs,materials,change){
  const panel=document.getElementById('local-shelves');
  const room=roomFor(p,defs);
  panel.hidden=!room||!!p.removal;
  if(panel.hidden)return;
  panel.querySelector('strong').textContent=room.name+' · '+outOf(used(p),room.capacity,'spaces');
  panel.querySelector('meter').max=room.capacity;
  panel.querySelector('meter').value=used(p);
  panel.querySelector('p').textContent=contents(p.stores,materials);
  const button=panel.querySelector('button');
  button.textContent=p.storagePaused?'Resume stocking':'Pause stocking';
  button.title='Existing supplies remain available for collection.';
  button.onclick=()=>{p.storagePaused=!p.storagePaused;change();};
}
