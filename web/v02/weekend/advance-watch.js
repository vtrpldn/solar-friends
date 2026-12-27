import {foodReserve} from './food-storage.js';
import {nodeIndex} from './wild-land.js';
import {waterReserve,powerShortages} from './basic-needs.js';
import {spendableMoney} from './procurement-budget.js';

export const stopOptions = {
  food:'No food reserves', water:'No drinking water', power:'Power shortage at an active site',
  built:'Construction finished', ripe:'A field is ready to harvest'
};
export const defaults = s => s.mode==='sandbox' ? {} : {food:true,water:true};
export function validStops(options){
  return options===undefined || (!!options && typeof options==='object' && !Array.isArray(options) &&
    Object.entries(options).every(([key,v])=>key==='cash'? Number.isFinite(v)&&v>=0&&v<=1e12 :
      Object.hasOwn(stopOptions,key)&&typeof v==='boolean'));
}
// Capture references once per advance. Rendering, banner preferences and
// scheduling yields must never determine the simulated stopping instant.
export function advanceWatch(s,options,defs){
  const tests=[];
  if(s.mode!=='sandbox'){
    if(options.food)tests.push(['food',()=>foodReserve(s)===0]);
    if(options.water)tests.push(['water',()=>waterReserve(s).empty]);
    if(options.cash!=null)tests.push(['cash',()=>spendableMoney(s)<=options.cash]);
  }
  if(options.power) tests.push(['power',()=>powerShortages(s,nodeIndex(s.infrastructure).live).length>0]);
  if(options.built)for(const p of s.projects)if(p.work<defs[p.key].work && !p.natural)
    tests.push(['built',()=>p.work>=defs[p.key].work && !p.removal && s.projects.includes(p),defs[p.key].name]);
  if(options.ripe)for(const p of s.projects)for(const b of p.cultivation?.beds||[])
    tests.push(['ripe',()=>b.stage==='harvestable' && !p.removal && s.projects.includes(p),defs[p.key].name+' · bed '+(b.id+1)]);
  const seen=tests.map(([,test])=>test());
  const label=([key,,site])=>key==='cash'?'Available funds at or below R$'+options.cash.toFixed(2):
    stopOptions[key]+(site?' · '+site:'');
  if(!tests.length)return {active:[],crossing:()=>[]};
  return {active:tests.filter((_,i)=>seen[i]).map(label),crossing(){
    const reasons=[];
    for(let i=0;i<tests.length;i++){
      const now=tests[i][1]();
      if(now&&!seen[i])reasons.push(label(tests[i]));
      seen[i]=now;
    }
    return reasons;
  }};
}
export function installStops(s,defs,root,start){
  const controls={};
  for(const [key,title] of Object.entries(stopOptions)){
    if(s.mode==='sandbox'&&['food','water'].includes(key))continue;
    const input=document.createElement('input'),label=document.createElement('label');
    input.type='checkbox';input.checked=(s.advanceStops??defaults(s))[key]===true;
    input.id='stop-'+key;
    label.append(input,' '+title); root.append(label);controls[key]=input;
  }
  const cash=document.createElement('input');
  if(s.mode!=='sandbox'){
    cash.type='number';cash.min=0;cash.max=1e12;cash.step='.01';cash.placeholder='Off';
    cash.value=s.advanceStops?.cash??'';
    const label=document.createElement('label');label.append('Available R$ at or below ',cash);root.append(label);
  }
  const note=document.createElement('p');note.className='hint';root.append(note);
  function read(){
    const options=Object.fromEntries(Object.entries(controls).map(([key,x])=>[key,x.checked]));
    if(cash.value!=='')options.cash=cash.valueAsNumber;
    return options;
  }
  function preview(){
    const opt=read();
    const active=validStops(opt)?advanceWatch(s,opt,defs).active:[];
    note.textContent=active.length?'Already present — '+active.join(' · ')+'. Continuing will stop on a new occurrence.':'The village pauses when a selected condition first occurs.';
    start.textContent=active.length?'Continue anyway':'Advance';
  }
  root.oninput=preview;
  return {read,preview};
}
