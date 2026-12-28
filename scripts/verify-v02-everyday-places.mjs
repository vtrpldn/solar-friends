// Honesty stall, swap corner, shared fridge and personal plots: goods and money are only ever moved.
import assert from 'node:assert/strict';
import {village,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {save,restoreWithReason,enableFastNavigation,removeProject,MATERIALS} from '../web/v02/weekend/simulation.js';
import {stallOf,visibility,buyersPerDay,bagPrice} from '../web/v02/weekend/honesty-stall.js';
import {swapOf,evenSwap,swapCallers} from '../web/v02/weekend/swap-corner.js';
import {ateFromFridge,freePortions} from '../web/v02/weekend/shared-fridge.js';
import {plotsStep,PLOT_JOBS} from '../web/v02/weekend/own-plots.js';
import {farmsOn,farmOf} from '../web/v02/weekend/neighbours.js';
import {strainBetween} from '../web/v02/weekend/friction.js';
import {calendar,weatherAt} from '../web/v02/weekend/weather.js';

const reload=s=>{
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  return state;
};
const clock=(s,day,hour)=>{while(calendar(s.time).absoluteDay%7!==day||calendar(s.time).hour<hour||calendar(s.time).hour>=hour+1)s.time+=HOUR/4;};
const all=(s,id)=>(s.materials[id]||0)+s.projects.reduce((n,p)=>n+[...p.stall?.goods||[],...p.swap?.goods||[]].reduce((m,g)=>m+(g.id===id?g.n:0),0),0)+
  s.people.reduce((n,r)=>n+(r.errand?.goods||[]).reduce((m,g)=>m+(g.id===id?g.n:0),0),0);

// Stall: residents stock it, strangers buy, the box reaches the village's savings.
{
  const {s,sites:[p]}=village({buildings:[{key:'honesty-stall',x:33,z:-26}],materials:{meals:90,pumpkin:60,eggs:48,sweet_potato:40}});
  assert(visibility(s,p)>.8,'near the gate');
  advanceUntil(s,()=>stallOf(p).goods.length>0,{seconds:DAY,message:'the stall is stocked'});
  const money=s.money,copy=reload(s);
  assert.deepEqual(copy.projects.find(o=>o.key==='honesty-stall').stall.goods.map(g=>g.n),p.stall.goods.map(g=>g.n));
  advanceUntil(s,()=>s.finances.entries.some(e=>e.category==='stall'),{seconds:2*DAY,message:'the money box is emptied'});
  const {buyers,left,owed}=p.stall.days.reduce((a,d)=>({buyers:a.buyers+d.buyers,left:a.left+d.left,owed:a.owed+d.owed}),{buyers:0,left:0,owed:0});
  console.log(`stall: ${buyers} buyers, R$ ${left.toFixed(2)} for R$ ${owed.toFixed(2)}, savings ${money.toFixed(0)} to ${s.money.toFixed(0)}`);
  assert(buyers>0&&left<=owed*1.11);
  p.x=60;p.z=40;
  assert.equal(buyersPerDay(s,p),0,'nobody sees a stall deep in the village');
}
// Swap: even value, nothing appears without something leaving, and the rest goes home.
{
  const {s,sites:[p]}=village({buildings:[{key:'swap-corner',x:40,z:0}],materials:{meals:90,pumpkin:60,beans_seed:20,corn_seed:20}});
  swapOf(p).wish='tools';
  // A Saturday that stays dry: half of the neighbours stay home in the rain.
  do{s.time+=DAY;clock(s,5,6);}while([9,9.5,10,10.5,11].some(h=>weatherAt(s,s.time+(h-6)*HOUR).rainMmPerHour>.05));
  advanceUntil(s,()=>p.swap.goods.length>0,{seconds:DAY/4,message:'the table is laid'});
  advanceUntil(s,()=>p.swap.last?.came>0&&Object.keys(p.swap.last.got).length,{seconds:DAY/6,message:'a neighbour swaps'});
  reload(s);
  advanceUntil(s,()=>!p.swap.goods.length&&!s.people.some(r=>r.errand),{seconds:DAY/3,message:'the table is cleared'});
  const {given,got,came}=p.swap.last,value=o=>Object.entries(o).reduce((n,[id,q])=>n+q*MATERIALS[id].price/MATERIALS[id].quantity,0);
  console.log('swap:',came,'came; gave',JSON.stringify(given),'got',JSON.stringify(got));
  assert(Math.abs(value(given)/value(got)-1)<=.16);
  assert(!s.finances?.entries.some(e=>e.category==='stall'));
  const caller=swapCallers(s,p,MATERIALS)[0];
  assert.equal(evenSwap([],caller,MATERIALS),undefined);
  assert.equal(new Set(p.swap.last.who).size,came,'each farm sends one person');
  assert(p.swap.last.who.some(id=>farmOf(s,id).log.some(l=>/swap corner/.test(l.text))),'the farm remembers it');
  assert(Object.values(s.community.farms).every(f=>f.owed===0),'and nobody owes anything for it');
  // A farm in its heavy weeks stays home.
  const day=calendar(s.time).absoluteDay,later=Array.from({length:365},(_,d)=>day+d).find(d=>farmsOn(d).some(f=>f.busy));
  const busy={...s,time:s.time+(later-day)*DAY},away=farmsOn(later).filter(f=>f.busy).map(f=>f.id);
  assert(swapCallers(busy,p,MATERIALS).every(c=>!away.includes(c.farm)));
}
// Fridge: a careful resident labels a portion; eating the last labelled one strains things.
{
  const {s,sites:[p]}=village({buildings:[{key:'shared-fridge',x:40,z:0}],materials:{meals:3}});
  const [nina,bento]=['nina','bento'].map((id,i)=>Object.assign(s.people[i],{id}));
  p.stores={meals:2};
  ateFromFridge(s,p,nina);
  assert.equal(p.labels.length,1,'one portion is hers');
  assert.equal(freePortions(s,p,bento),1);
  p.stores={meals:1};
  ateFromFridge(s,p,bento);
  assert.equal(strainBetween(s,nina,bento),0,'he took the free one');
  delete p.stores;
  ateFromFridge(s,p,bento);
  assert(strainBetween(s,nina,bento)>0);
  assert.equal(p.labels.length,0);
}
// Plots: taken, sown with real seed, grown, watered from a real tank and carried to the stores.
{
  const {s,sites:[p]}=village({buildings:[{key:'own-plots',x:40,z:0},'warehouse'],materials:{meals:120,beans_seed:12,radish_seed:12}});
  const seeds=()=>Object.entries(s.materials).filter(([id])=>id.endsWith('_seed')).reduce((n,[,q])=>n+q,0),before=seeds();
  advanceUntil(s,()=>p.plots?.some(b=>b.stage==='growing'&&b.crop!=='flowers'),{seconds:4*DAY,message:'someone sows a plot'});
  assert(seeds()<before,'the seed came from the stores');
  const b=p.plots.find(b=>b.crop!=='flowers'&&b.stage==='growing');
  for(let d=0;d<200&&b.stage==='growing';d++){b.moisture=.8;b.weeds=0;plotsStep(s,[p],DAY/2);}
  assert.equal(b.stage,'ready');b.ripeAt=s.time;
  const id=b.crop,had=all(s,id);
  reload(s);
  advanceUntil(s,()=>b.picked>0,{seconds:3*DAY,message:'the owner picks it'});
  assert.equal(all(s,id),had+b.picked,'what was picked is in someone’s arms or in store');
  advanceUntil(s,()=>!s.people.some(r=>r.errand),{seconds:DAY/2,message:'it reaches the stores'});
  console.log(`plots: ${p.plots.length} taken, ${b.picked} kg ${id}`);
}
// Taking a place down returns what stood on it.
{
  const {s,sites:[p]}=village({buildings:[{key:'honesty-stall',x:33,z:-26}],materials:{meals:90}});
  stallOf(p).goods.push({id:'pumpkin',n:3,lots:[{n:3,expires:s.time+20*DAY}]});p.stall.box=7;
  const money=s.money;
  removeProject(s,p.id,'demolish');
  advanceUntil(s,()=>!s.projects.includes(p),{seconds:2*DAY,message:'the stall is taken down'});
  assert.equal(all(s,'pumpkin'),3);
  assert(s.finances.entries.some(e=>e.category==='stall'&&e.amount===7),money);
}
assert(bagPrice({stall:{}},'eggs',MATERIALS)>0&&PLOT_JOBS.sow.seconds<180&&PLOT_JOBS.harvest.seconds<180);
console.log('Everyday places: stall, swap table, fridge and plots.');
