import {foodReserve} from './food-storage.js';
import {stuckDecision} from './commons-policy.js';
import {nodeIndex} from './wild-land.js';
import {waterReserve,powerShortages} from './basic-needs.js';
import {spendableMoney} from './procurement-budget.js';

export const stopOptions = {
  council:'The village did not go ahead', food:'No food reserves', water:'No drinking water', power:'Power shortage at an active site',
  crops:'Crops are dying of thirst', animals:'Animals are short of feed or water',
  sanitation:'Toilets or waste tanks blocked', storage:'Full stores are blocking work', cars:'A car is out of service',
  built:'Construction finished', ripe:'A field is ready to harvest'
};
// Read from the village alerts, which cost more than a stock count. Ten game
// seconds is under five game minutes, and the same at every simulation speed.
const TROUBLES=['crops','animals','sanitation','storage','cars'],SAMPLE_SECONDS=10;
const STORY_ONLY=['food','water','crops','animals','storage','cars'];
export const defaults = s => s.mode==='sandbox' ? {} : {...(s.commons?{council:true}:{}),food:true,water:true,crops:true,animals:true,sanitation:true};
// Choices saved before a stop existed keep that stop's default.
export const chosenStops=s=>({...defaults(s),...s.advanceStops});
export function validStops(options){
  return options===undefined || (!!options && typeof options==='object' && !Array.isArray(options) &&
    Object.entries(options).every(([key,v])=>key==='cash'? Number.isFinite(v)&&v>=0&&v<=1e12 :
      Object.hasOwn(stopOptions,key)&&typeof v==='boolean'));
}
// Capture references once per advance. Rendering, banner preferences and
// scheduling yields must never determine the simulated stopping instant.
// `readTroubles(s, wanted)` supplies the alert-based stops; without it they are off.
export function advanceWatch(s,options,defs,readTroubles){
  const troubles=readTroubles&&troubleWatch(s,options,readTroubles);
  const tests=[];
  if(s.mode!=='sandbox'){
    if(options.council)tests.push(['council',()=>s.commons?.queue.filter(stuckDecision).map(p=>p.id+'/'+p.revision).join(',')]);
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
  if(!tests.length&&!troubles)return {active:[],crossing:()=>[]};
  return {active:[...tests.filter((_,i)=>seen[i]).map(label),...troubles?.active??[]],crossing(){
    const reasons=[];
    for(let i=0;i<tests.length;i++){
      const now=tests[i][1]();
      if(tests[i][0]==='council'){
        const previous=new Set((seen[i]||'').split(','));
        for(const key of (now||'').split(','))if(key&&!previous.has(key))reasons.push(label(tests[i]));
      }else if(now&&!seen[i])reasons.push(label(tests[i]));
      seen[i]=now;
    }
    if(troubles)reasons.push(...troubles.crossing());
    return reasons;
  }};
}
function troubleWatch(s,options,read){
  const wanted=new Set(TROUBLES.filter(key=>options[key]&&(s.mode!=='sandbox'||!STORY_ONLY.includes(key))));
  if(!wanted.size)return;
  const sample=()=>{
    const found=read(s,wanted),now=new Map();
    for(const key of wanted)for(const {id,detail,delay=0} of found[key]||[])
      now.set(key+':'+id,{delay,label:stopOptions[key]+' · '+detail});
    return now;
  };
  // `since` is null once a problem has been reported or was there at the start.
  let seen=new Map([...sample()].map(([id,row])=>[id,{...row,since:null}])),next=s.time+SAMPLE_SECONDS;
  return {active:[...seen.values()].map(r=>r.label),crossing(){
    if(s.time<next)return [];
    next=s.time+SAMPLE_SECONDS;
    const now=sample(),reasons=[];
    for(const [id,row] of now){
      const before=seen.get(id);
      row.since=before?before.since:s.time;
      if(row.since!==null&&s.time-row.since>=row.delay){
        reasons.push(row.label);
        row.since=null;
      }
    }
    seen=now;
    return reasons;
  }};
}
export function installStops(s,defs,root,start,readTroubles){
  const chosen=chosenStops(s);
  const controls={};
  for(const [key,title] of Object.entries(stopOptions)){
    if(s.mode==='sandbox'&&STORY_ONLY.includes(key))continue;
    const input=document.createElement('input'),label=document.createElement('label');
    input.type='checkbox';input.checked=chosen[key]===true;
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
    const active=validStops(opt)?advanceWatch(s,opt,defs,readTroubles).active:[];
    note.textContent=active.length?'Already present — '+active.join(' · ')+'. Continuing will stop on a new occurrence.':'The village pauses when a selected condition first occurs.';
    start.textContent=active.length?'Continue anyway':'Advance';
  }
  root.oninput=preview;
  return {read,preview};
}
