// Saturday morning at the swap corner. One resident carries over what the village can spare, sits
// with it while people from the farms along the road come by, and brings the rest home. Things change hands at the price they
// would fetch in town; no money is involved and nobody owes anybody anything afterwards.
// docs/village-life.md#swap-corner
import {draw,countOf,addGoods,takeGoods,clearStale,retail} from './everyday-goods.js';
import {gatherGoods,carryHome} from './errand-goods.js';
import {freshLots} from './food-storage.js';
import {materialMass} from './material-measures.js';
import {calendar,DAY,HOUR} from './weather.js';
import {farmsOn,swapped,FARMS} from './neighbours.js';
import {CROPS,seedId} from './crops.js';

export const SWAP='swap-corner';
export const SATURDAY=5,SWAP_OPENS=9,SWAP_CLOSES=11.5;
const SETS_OUT=8,LAST_SETUP=10.5,PATIENCE=.4*HOUR;
export const SPARE_SEEDS=8;       // packets of one crop the village keeps for itself
const FAIR=.15;                   // two sides of a swap may differ by this much
const LOAD_KG=16,KINDS=6;
export const WISHES={seeds:'Seeds and young trees',tools:'Garden tools',food:'Other food'};
const SEEDS=[...Object.keys(CROPS).map(seedId),'tree_starts'];
const FOOD=[...Object.keys(CROPS),'eggs','honey','milk'];
// Beyond the food a farm has over that week: what else its people could part with. Açude keeps the
// district's seed bank, Boa Vista's sheds are full of tools, and Marta raises young trees.
const KEEPS={
 'boa-vista':{seeds:['corn_seed'],tools:['garden-tools','watering-can']},
 acude:{seeds:['beans_seed','cowpea_seed','greens_seed','radish_seed'],tools:['harvest-basket']},
 'beija-flor':{seeds:['cassava_seed','pumpkin_seed','tree_starts'],tools:['harvest-basket']},
};
const MOST={seeds:5,tools:1};

export const isSwap=def=>def?.kind===SWAP;
export const swapOf=p=>p.swap??={goods:[],wish:'seeds'};
const at=s=>calendar(s.time),FARMS_AT=Object.keys(FARMS);
export const isSwapDay=s=>at(s).absoluteDay%7===SATURDAY;

/** Who comes this Saturday, when, and what they would part with. One person walks over from each
 *  farm, unless its own heavy weeks keep everyone there. */
export function swapCallers(s,p,materials){
 const day=at(s).absoluteDay,farms=farmsOn(day).filter(f=>!f.busy);
 return farms.map((farm,k)=>{
  const pick=n=>draw(p.id,day,FARMS_AT.indexOf(farm.id),n);
  const hour=SWAP_OPENS+.15+(k+pick(2)*.7)*(SWAP_CLOSES-SWAP_OPENS-.5)/farms.length;
  const wish=p.swap?.wish||'seeds',other=['seeds','food','tools'][Math.floor(pick(3)*3)];
  // Word gets round about what the village is looking for, but people bring what they have.
  const kind=pick(4)<.6?wish:other,list=(kind==='food'?Object.keys(farm.spare):KEEPS[farm.id][kind]).filter(id=>materials[id]);
  const id=list[Math.floor(pick(5)*list.length)];
  return {key:`${day}:${farm.id}`,farm:farm.id,name:farm.name,look:farm.look,hour,id,
   most:kind==='food'?farm.spare[id]:id==='tree_starts'?3:MOST[kind],staysHome:pick(6)<.5,taste:pick(7)};
 });
}
/** The best even swap for what this neighbour brought: {give,get} or nothing. */
export function evenSwap(goods,caller,materials){
 const table=goods.filter(g=>g.id!==caller.id),unit=retail(materials,caller.id);
 if(!table.length)return;
 const first=Math.floor(caller.taste*table.length),order=[...table.slice(first),...table.slice(0,first)];
 for(let n=caller.most;n>0;n--){
  const worth=n*unit,give=[];
  let value=0;
  for(const g of order){
   const price=retail(materials,g.id),q=Math.min(g.n,Math.floor((worth*(1+FAIR)-value)/price+1e-9));
   if(q>0){give.push({id:g.id,n:q});value+=q*price;}
   if(value>=worth*(1-FAIR))return {give,get:{id:caller.id,n}};
  }
 }
}
export function swapStep(s,corners,api){
 if(s.mode==='sandbox')return;
 const {hour,absoluteDay:day}=at(s);
 for(const p of corners){
  const w=p.swap;
  if(!w)continue;
  if(!isSwapDay(s)||hour<SWAP_OPENS||hour>=SWAP_CLOSES||p.removal){if(w.here?.length)w.here=[];continue;}
  if(w.last?.day!==day)w.last={day,came:0,left:0,who:[],given:{},got:{}};
  const seen=w.seen?.day===day?w.seen:w.seen={day,keys:[]};
  w.here??=[];
  for(const c of swapCallers(s,p,api.materials)){
   if(c.hour>hour||seen.keys.includes(c.key))continue;
   seen.keys.push(c.key);
   if(s.rain&&c.staysHome)continue;
   w.here.push({key:c.key,since:s.time,until:s.time+PATIENCE});
   w.last.came++;w.last.who.push(c.farm);
  }
  const host=s.people.some(r=>r.errand?.kind==='swap'&&r.errand.site===p.id&&r.errand.hosting);
  for(const v of w.here){
   // They look things over before they agree on anything.
   if(v.done||!host||s.time-v.since<.12*HOUR)continue;
   v.done=true;v.until=s.time+.15*HOUR;
   const caller=swapCallers(s,p,api.materials).find(c=>c.key===v.key),deal=caller&&evenSwap(w.goods,caller,api.materials);
   if(!deal){w.last.left++;continue;}
   for(const g of deal.give){takeGoods(w.goods,g.id,g.n);w.last.given[g.id]=(w.last.given[g.id]||0)+g.n;}
   const {id,n}=deal.get;
   addGoods(w.goods,{id,n,lots:freshLots(s,id,n,undefined,{bought:1})});
   (w.kept??={})[id]=(w.kept[id]||0)+n;
   w.last.got[id]=(w.last.got[id]||0)+n;
   const gave=deal.give.map(g=>api.text(g.id,g.n)).join(' and ');
   swapped(s,caller.farm,gave,api.text(id,n));
   api.say(`${caller.name} swapped ${api.text(id,n)} for ${gave} at ${api.label(p)}.`);
  }
  w.here=w.here.filter(v=>v.until>s.time);
 }
}

// Food for the table is held back from the market from Friday noon until the table is laid.
const wants=new WeakMap();
export function holdForSwaps(s,corners,excess,api){
 const {hour,absoluteDay:day}=at(s),plan=new Map();
 if(day%7===SATURDAY-1&&hour>=12||day%7===SATURDAY&&hour<LAST_SETUP)for(const p of corners){
  if(p.removal||swapOf(p).laid===day)continue;
  const list=[];
  let kg=0;
  const add=(id,n)=>{
   const each=materialMass({[id]:1});
   n=Math.min(n,Math.floor((LOAD_KG-kg)/each));
   if(n>0&&list.length<KINDS){list.push({id,n});kg+=n*each;}
   return Math.max(0,n);
  };
  for(const id of SEEDS)if(id!=='tree_starts')add(id,Math.min(6,(s.materials[id]||0)-SPARE_SEEDS));
  const spare=api.spare('harvest-basket');
  if(spare>0)add('harvest-basket',Math.min(2,spare));
  for(const id of Object.keys(excess).filter(id=>FOOD.includes(id)||id==='coffee').sort((a,b)=>api.value(b)-api.value(a))){
   if((s.foodStorage?.lots[id]?.[0]?.expires??Infinity)<s.time+DAY)continue;
   const n=add(id,Math.min(6,Math.floor(excess[id])));
   if(n){excess[id]-=n;if(!excess[id])delete excess[id];}
  }
  if(list.length)plan.set(p.id,list);
 }
 wants.set(s,plan);
}
const onDay=(s,from,to)=>{const {hour}=at(s);return isSwapDay(s)&&hour>=from&&hour<to;};
export const swapErrand={
 find(s,r,api){
  for(const p of api.sites(SWAP)){
   if(p.removal||s.people.some(o=>o.errand?.site===p.id)||s.time<(p.swap?.retry||0)||!api.home(r,p))continue;
   const w=swapOf(p),list=wants.get(s)?.get(p.id);
   if(w.goods.length)return {kind:'swap',site:p.id,list:[]};
   if(onDay(s,SETS_OUT,LAST_SETUP)&&w.laid!==at(s).absoluteDay&&list?.length)return {kind:'swap',site:p.id,list:list.map(g=>({...g}))};
  }
 },
 step(s,r,job,dt,api){
  const p=api.site(job.site);
  delete job.hosting;
  if(!p||p.removal||job.packed)return carryHome(s,r,job,dt,api);
  const w=swapOf(p);
  if(job.list.length){
   const got=gatherGoods(s,r,job,dt,api,'swap corner');
   if(got!=='done')return got;
  }
  const door=api.home(r,p);
  if(!door){w.retry=s.time+HOUR;return carryHome(s,r,job,dt,api);}
  r.action=job.goods?.length?'carry':'service';
  if(!api.go(s,r,door)){
   if(r.action!=='blocked')return true;
   w.retry=s.time+HOUR;
   return carryHome(s,r,job,dt,api);
  }
  if(job.goods?.length){
   if((job.time=(job.time||0)+dt)<10)return true;
   for(const g of job.goods)addGoods(w.goods,g);
   delete job.goods;job.time=0;w.laid=at(s).absoluteDay;
  }
  if(w.goods.length&&onDay(s,0,SWAP_CLOSES)){
   // Sitting at a table with neighbours is company, not labour.
   job.hosting=true;r.action='chat';
   if(w.here?.length)r.needs.social=Math.min(100,r.needs.social+dt*.12);
   return true;
  }
  const old=clearStale(w.goods,s.time);
  if(Object.keys(old).length)api.waste(materialMass(old));
  if(!w.goods.length)return false;
  if((job.time=(job.time||0)+dt)<10){r.action='service';return true;}
  job.goods=w.goods.splice(0);
  delete w.kept;
  job.packed=true;
  return true;
 },
 plan:(s,job)=>job.packed?{why:'The swap morning is over.',next:'Put what came home back on the shelves.'}:
  job.hosting?{why:'It is Saturday morning and neighbours come by to swap.',next:`Stay with the table until ${Math.floor(SWAP_CLOSES)}:30, then bring the rest home.`}:
  {why:'Neighbours come to swap on Saturday morning.',next:'Lay out what we can spare on the swap table.'},
 label:()=>'Look after the swap table',
};
export const tableCount=(p,id)=>countOf(p.swap?.goods||[],id);
const WALKS_IN=1; // hours before they are due that someone may be seen on the way
/** People from the farms to draw at the table or on their way to it, for visitors.js. */
export function swapVisitors(s,p,size,materials){
 if(!isSwapDay(s)||p.removal||p.work<=0)return [];
 const {hour}=at(s),cx=p.x+(size[0]-1)/2,cz=p.z+(size[1]-1)/2,rows=[];
 for(const c of swapCallers(s,p,materials)){
  const v=p.swap?.here?.find(v=>v.key===c.key),wait=c.hour-hour;
  if(!v&&!(wait>0&&wait<WALKS_IN&&!(s.rain&&c.staysHome)))continue;
  const a=.5+FARMS_AT.indexOf(c.farm)*.9;
  rows.push({key:`swap:${p.id}:${c.key}`,farm:c.farm,name:c.name,look:c.look,x:cx+Math.cos(a)*1.25,z:cz+Math.sin(a)*1.25,
   facing:{x:cx,z:cz},pose:v?.done?'chat':'look',...(v?{}:{arrive:wait*HOUR})});
 }
 return rows;
}
export function validSwap(p,materials){
 const w=p.swap,number=n=>Number.isFinite(n)&&n>=0;
 if(w===undefined)return true;
 const totals=o=>!!o&&typeof o==='object'&&Object.entries(o).every(([id,n])=>materials[id]&&number(n));
 return p.key===SWAP&&!!w&&Object.hasOwn(WISHES,w.wish)&&Array.isArray(w.goods)&&w.goods.length<=30&&
  w.goods.every(g=>materials[g?.id]&&Number.isInteger(g.n)&&g.n>0&&Array.isArray(g.lots)&&g.lots.every(l=>Number.isFinite(l?.expires)&&l.n>0))&&
  (w.last===undefined||[w.last?.day,w.last?.came,w.last?.left].every(number)&&Array.isArray(w.last.who)&&w.last.who.every(id=>Object.hasOwn(FARMS,id))&&totals(w.last.given)&&totals(w.last.got))&&
  (w.here===undefined||Array.isArray(w.here)&&w.here.every(v=>typeof v?.key==='string'&&/^\d+:[a-z-]+$/.test(v.key)&&number(v.since)&&number(v.until)))&&
  (w.seen===undefined||number(w.seen?.day)&&Array.isArray(w.seen.keys))&&(w.kept===undefined||totals(w.kept));
}
