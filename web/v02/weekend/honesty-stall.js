// A stall with a price board and a money box, for people driving past the road gate. Residents carry
// over what the village can spare; nobody minds the stall. Most buyers pay what the board says.
// Traffic, stopping and payment are authored estimates: docs/village-life.md#roadside-honesty-stall
import {draw,countOf,addGoods,takeGoods,hasStale,clearStale,freshness,retail} from './everyday-goods.js';
import {FOOD_DAYS} from './food-storage.js';
import {materialMass} from './material-measures.js';
import {roadOf} from './road-layout.js';
import {calendar,DAY,HOUR} from './weather.js';
import {CROPS} from './crops.js';
import {brl} from './money.js';
import {gatherGoods,carryHome} from './errand-goods.js';

export const STALL='honesty-stall';
export const OPENS=7,CLOSES=18;
export const PASSING=100,STOPPING=.05;   // vehicles on an ordinary day, and the share that would stop
export const WEEKEND=1.5,IN_RAIN=.3;
const FULL_VIEW=8,OUT_OF_SIGHT=22;       // cells from the road gate
export const PRICES={low:{share:.65,draw:1.2,name:'Cheap'},fair:{share:.8,draw:1,name:'Fair'},high:{share:.95,draw:.65,name:'Town price'}};
// What goes in one buyer's bag, and how many bags of each thing the shelf has room for.
const BAG={eggs:6},BAGS=5,KINDS=5;
export const SOLD_HERE=[...Object.keys(CROPS),'eggs','honey','coffee'];
export const CRAFT='harvest-basket';
const bag=id=>BAG[id]||1;
const LOAD_KG=16;

export const isStall=def=>def?.kind===STALL;
const open=p=>!p.removal&&p.stall?.closed!==true;
export function stallOf(p){return p.stall??={goods:[],box:0,flow:0,buyers:0,days:[]};}
const today=s=>calendar(s.time).absoluteDay;
export const onShelf=(p,id)=>countOf(p.stall?.goods||[],id);
// The road runs outside the gate, so this is how much of it can see the stall.
export function visibility(s,p){
 const {gate}=roadOf(s),away=Math.hypot(p.x-32-gate.x/2,p.z-32-gate.z/2);
 return Math.max(0,Math.min(1,(OUT_OF_SIGHT-away)/(OUT_OF_SIGHT-FULL_VIEW)));
}
const fresh=(s,goods)=>goods.length?goods.reduce((n,g)=>n+freshness(g,s.time),0)/goods.length:0;
const sellable=(s,p)=>p.stall.goods.filter(g=>g.n>=bag(g.id)&&(!g.lots.length||g.lots.at(-1).expires>s.time));
export function buyersPerDay(s,p){
 const goods=p.stall?sellable(s,p):[];
 if(!goods.length||!open(p))return 0;
 const weekend=today(s)%7>=5;
 return PASSING*STOPPING*(weekend?WEEKEND:1)*(s.rain?IN_RAIN:1)*visibility(s,p)*
  (goods.length>2?1:goods.length>1?.8:.6)*(.4+.6*fresh(s,goods))*PRICES[p.stall.price||'fair'].draw;
}
export const bagPrice=(p,id,materials)=>Math.max(.5,Math.round(2*bag(id)*retail(materials,id)*PRICES[p.stall?.price||'fair'].share)/2);

// Two in three put in exactly what the board says; a few round up, some are short, one in ten forgets.
const paid=u=>u<.1?0:u<.25?.7:u<.9?1:1.1;
function serve(s,p,materials){
 const st=p.stall,k=st.buyers++,goods=sellable(s,p),wanted=1+Math.floor(draw(p.id,k,1)*2.4);
 let owed=0;
 for(let i=0;i<wanted&&goods.length;i++){
  const [g]=goods.splice(Math.floor(draw(p.id,k,2+i)*goods.length),1);
  owed+=bagPrice(p,g.id,materials);
  takeGoods(st.goods,g.id,bag(g.id));
 }
 const left=Math.round(owed*paid(draw(p.id,k,9))*10)/10,day=today(s);
 st.box=Math.round((st.box+left)*100)/100;
 let row=st.days.at(-1);
 if(row?.day!==day){st.days.push(row={day,buyers:0,owed:0,left:0});st.days=st.days.slice(-14);}
 row.buyers++;row.owed+=owed;row.left+=left;
}
export function stallStep(s,stalls,dt,materials){
 if(s.mode==='sandbox')return;
 const {hour}=calendar(s.time);
 if(hour<OPENS||hour>=CLOSES)return;
 for(const p of stalls){
  if(!p.stall?.goods.length)continue;
  p.stall.flow+=buyersPerDay(s,p)*dt/((CLOSES-OPENS)*HOUR);
  while(p.stall.flow>=1){p.stall.flow--;if(sellable(s,p).length)serve(s,p,materials);}
 }
}

// What residents mean to carry over. It is held back from the town market, which would otherwise
// take every spare kilo first. Food close to spoiling still goes to town.
const wants=new WeakMap();
export function holdForStalls(s,stalls,excess,api){
 const plan=new Map();
 for(const p of stalls){
  if(!open(p)||visibility(s,p)<=0)continue;
  const need=[];
  const ids=Object.keys(excess).filter(id=>SOLD_HERE.includes(id)&&excess[id]>=bag(id));
  // Keep what is already on the shelf topped up, then add variety, the dearest first.
  ids.sort((a,b)=>Number(onShelf(p,b)>0)-Number(onShelf(p,a)>0)||api.value(b)*bag(b)-api.value(a)*bag(a));
  let kinds=new Set(stallOf(p).goods.map(g=>g.id)).size;
  for(const id of ids){
   const has=onShelf(p,id);
   if(!has&&kinds>=KINDS)continue;
   const first=s.foodStorage?.lots[id]?.[0]?.expires??Infinity;
   if(first<s.time+DAY*Math.max(.6,(FOOD_DAYS[id]||0)/4))continue;
   const n=Math.min(Math.floor(excess[id]/bag(id)),BAGS-Math.floor(has/bag(id)))*bag(id);
   if(n<=0)continue;
   if(!has)kinds++;
   need.push({id,n});excess[id]-=n;
   if(!excess[id])delete excess[id];
  }
  if(p.stall.crafts&&onShelf(p,CRAFT)<2){
   const n=Math.min(2-onShelf(p,CRAFT),api.spare(CRAFT));
   if(n>0)need.push({id:CRAFT,n});
  }
  plan.set(p.id,need);
 }
 wants.set(s,plan);
}
function tripReason(s,p,need){
 const {hour}=calendar(s.time),st=p.stall;
 if(hour<6||hour>=CLOSES+1)return '';
 const bags=need.reduce((n,g)=>n+g.n/bag(g.id),0);
 if(hour<CLOSES-1&&bags>=(st.goods.length?4:1))return 'stock';
 if(st.box&&(hour>=CLOSES-1.5||st.box>=60)||hasStale(st.goods,s.time))return 'box';
 return '';
}
export const stallErrand={
 find(s,r,api){
  for(const p of api.sites(STALL)){
   if(!p.stall||p.removal||s.people.some(o=>o.errand?.site===p.id))continue;
   const need=wants.get(s)?.get(p.id)||[],reason=tripReason(s,p,need);
   if(!reason||s.time<(p.stall.retry||0)||!api.home(r,p))continue;
   const list=[];
   let kg=0;
   if(reason==='stock')for(const g of need){
    const n=Math.min(g.n,Math.floor((LOAD_KG-kg)/materialMass({[g.id]:1})/bag(g.id))*bag(g.id));
    if(n>0){list.push({id:g.id,n});kg+=materialMass({[g.id]:n});}
   }
   return {kind:'stall',site:p.id,list};
  }
 },
 step(s,r,job,dt,api){
  const p=api.site(job.site);
  if(!p?.stall||p.removal)return carryHome(s,r,job,dt,api);
  if(job.list.length){
   const got=gatherGoods(s,r,job,dt,api,'honesty stall');
   if(got!=='done')return got;
  }
  const door=api.home(r,p);
  if(!door){p.stall.retry=s.time+HOUR;return carryHome(s,r,job,dt,api);}
  r.action=job.goods?.length?'carry':'service';
  if(!api.go(s,r,door)){
   if(r.action!=='blocked')return true;
   p.stall.retry=s.time+HOUR;
   return carryHome(s,r,job,dt,api);
  }
  r.work+=dt;
  if((job.time=(job.time||0)+dt)<12)return true;
  const st=p.stall;
  const old=clearStale(st.goods,s.time);
  if(Object.keys(old).length)api.waste(materialMass(old));
  for(const g of job.goods||[])addGoods(st.goods,g);
  delete job.goods;
  if(st.box){
   api.earn(st.box);
   api.say(`${r.name} emptied the box at ${api.label(p)}: ${brl(st.box)}.`);
   st.box=0;
  }
  return false;
 },
 plan:(s,job)=>job.list.length||job.goods?.length?{why:'We have more than we can eat, and people stop at the roadside stall.',next:'Put it on the stall shelf and check the money box.'}:
  {why:'The money box at the roadside stall needs emptying.',next:'Take what is in the box and clear away anything old.'},
 label:()=>'Stock the roadside stall',
};
export function stallReading(s,p,materials){
 const st=stallOf(p),week=st.days.filter(d=>d.day>today(s)-7),sum=k=>week.reduce((n,d)=>n+d[k],0);
 const view=visibility(s,p);
 return {view,box:st.box,buyers:sum('buyers'),left:sum('left'),owed:sum('owed'),perDay:buyersPerDay(s,p),
  goods:st.goods.map(g=>({id:g.id,n:g.n,price:bagPrice(p,g.id,materials),bag:bag(g.id),old:freshness(g,s.time)<.35})),
  place:view>=1?'Everyone on the road sees it':view>.05?`About ${Math.round(view*100)}% of the traffic sees it`:'Too far from the road gate to be seen'};
}
export function validStall(p,materials){
 const st=p.stall;
 if(st===undefined)return true;
 return p.key===STALL&&!!st&&[st.box,st.flow,st.buyers].every(n=>Number.isFinite(n)&&n>=0)&&(st.price===undefined||Object.hasOwn(PRICES,st.price))&&
  Array.isArray(st.goods)&&st.goods.length<=12&&st.goods.every(g=>[...SOLD_HERE,CRAFT].includes(g?.id)&&materials[g.id]&&Number.isInteger(g.n)&&g.n>0&&Array.isArray(g.lots)&&g.lots.every(l=>Number.isFinite(l?.expires)&&l.n>0))&&
  Array.isArray(st.days)&&st.days.length<=14&&st.days.every(d=>[d?.day,d?.buyers,d?.owed,d?.left].every(n=>Number.isFinite(n)&&n>=0));
}
