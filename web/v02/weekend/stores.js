import {tendedProjects} from './wild-land.js';
import {COLD_STORAGE,FOOD_SAFE,poweredCooler,coolingOrder} from './food-preservation.js';
import {materialMeasure} from './material-measures.js';
import {productionLoad} from './production-hauling.js';
import {CROPS,SEED_IDS} from './crops.js';

// Shared material totals include the items on shelves. The balance is at
// receiving. A carrier's load is checked out until physically put away.
const pantry=['meals','food','eggs','milk'];
const ingredients=[...Object.keys(CROPS),'honey','coffee'];
const tools=['garden-tools','carpentry-tools','harvest-basket','watering-can','tool_heads','tools'];
const parts=[...tools,'hardware','repair_supplies','planks','wood','electrical','plumbing','bamboo','logs','wheel_kit'];
const rooms={
  sorting:{name:'Recovery yard',capacity:160,items:['reclaimed','shards','aggregate','offcuts','adobe_bricks','dust']},
  'care-room':{name:'Medicine cabinet',capacity:24,items:['first_aid']},
  'seed-house':{name:'Seed shelves',capacity:40,items:SEED_IDS},
  home:{name:'Home pantry',capacity:12,items:pantry},
  kitchen:{name:'Kitchen stores',capacity:80,items:[...ingredients,...pantry]},
  'camp-kitchen':{name:'Kitchen shelf',capacity:24,items:[...ingredients,...pantry]},
  'shared-fridge':{name:'Shared fridge',capacity:40,items:[...ingredients,...pantry]},
  'food-safe':{name:'Shaded larder',capacity:30,items:[...ingredients,...pantry]},
  'tool-rack':{name:'Tool rack',capacity:12,items:tools},
  workshop:{name:'Workshop racks',capacity:100,items:parts},
  warehouse:{name:'Warehouse',capacity:600},
  'covered-storage':{name:'Covered stores',capacity:600},
  'camp-storage':{name:'Camp stores',capacity:80,shared:true},
  'supply-5':{name:'Timber rack',capacity:40,items:['logs','wood','planks']},
};
export const roomFor=(p,defs)=>p && p.work>=defs[p.key]?.work ? (p.billOfMaterials?.pots&&defs[p.key].kind==='warehouse'?{...rooms.warehouse,capacity:rooms.warehouse.capacity+8*p.billOfMaterials.pots}:rooms[defs[p.key].kind]) : undefined;
// For sitesWhere: the kinds of site that have shelves of their own.
export const hasRoom=def=>!!rooms[def?.kind];
export const used=p=>Object.values(p.stores||{}).reduce((a,b)=>a+b,0);
const count=(s,id)=>id==='wood'?s.wood:s.materials[id]||0;
const accepts=(room,id)=>room && !['scraps','goats','bees','hens'].includes(id) && (!room.items||room.items.includes(id));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const available=(s,defs)=>tendedProjects(s,defs).filter(p=>roomFor(p,defs)&&!p.removal);
export function receivingStock(s,defs){
  const stock={...s.materials,wood:s.wood};
  delete stock.scraps;
  for(const p of tendedProjects(s,defs))for(const [id,n] of Object.entries(p.stores||{}))stock[id]-=n;
  return stock;
}
// Shelves in an established village are furnished before the first tick.
// A dismantled building returns its batches to receiving at their current age.
const locations=new WeakMap(), shelvesByProject=new WeakMap();
export function locateShelves(s,f){
 const projects=s.projects;
 if(!projects)return;
 const old=locations.get(f);
 if(old?.projects===projects&&old.count===projects.length&&!old.dirty)return;
 const index={projects,count:projects.length};
 locations.set(f,index);
 for(const p of projects)if(!p.natural)shelvesByProject.set(p,index);
 const shelves=new Map(projects.filter(p=>p.stores).map(p=>[p.id,p.stores]));
 for(const [id,lots] of Object.entries(f.lots)){
  if(!lots.length)continue;
  const remaining=new Map();
  for(const [site,stock] of shelves)if(stock[id])remaining.set(site,stock[id]);
  for(const lot of lots)if(lot.site){
   if(remaining.get(lot.site)>=lot.n)remaining.set(lot.site,remaining.get(lot.site)-lot.n);
   else {delete lot.site;delete lot.chilled;}
  }
  for(const [site,n] of remaining){
   let left=n;
   for(const lot of lots){
    if(!left)break;
    if(lot.site)continue;
    if(lot.n>left){lots.push({...lot,n:lot.n-left});lot.n=left;}
    lot.site=site;left-=lot.n;
   }
  }
  lots.sort((a,b)=>a.expires-b.expires);
 }
}
export function putAway(p,defs,id,n,tagged=false){
  const room=roomFor(p,defs);
  if(!accepts(room,id)||p.removal||p.storagePaused)return 0;
  const amount=Math.min(n,room.capacity-used(p));
  if(amount>0){
    p.stores??={};p.stores[id]=(p.stores[id]||0)+amount;
    // Direct placement of existing supplies (including furnished presets)
    // needs to attach their ages. A delivery already carries its own batches.
    const index=!tagged&&shelvesByProject.get(p);
    if(index)index.dirty=true;
  }
  return amount;
}

// Capture pickup locations at reservation time, before a second order can
// claim the same stock. Ordinary spending and expiry also debit shelves.
export function withdraw(s,id,n,request={}){
  if(!(n>0))return;
  const sites=(s.projects||[]).filter(p=>p.stores?.[id]>0);
  const atDock=Math.max(0,count(s,id)-sites.reduce((a,p)=>a+p.stores[id],0));
  const rank=p=>p.id===request.preferred?-1:request.near?distance(p,request.near):0;
  sites.sort((a,b)=>rank(a)-rank(b)||a.id-b.id);
  const record=(site,q)=>{
    if(q>0&&request.stops)request.stops[site]=(request.stops[site]||0)+q;
    n-=q;
  };
  if(request.preferred===0||(!request.stops&&!request.preferred))record(0,Math.min(n,atDock));
  for(const p of sites){
    if(n<=0)break;
    const amount=Math.min(n,p.stores[id]);
    p.stores[id]-=amount;
    if(!p.stores[id])delete p.stores[id];
    record(p.id,amount);
  }
  if(n>0)record(0,n);
}

export function storeDestinations(s,defs,items,from) {
  const ids=Object.keys(items).filter(id=>items[id]>0&&id!=='scraps');
  if(!ids.length)return [];
  const total=ids.reduce((n,id)=>n+items[id],0);
  const score=p=>{
    const kind=defs[p.key].kind;
    // Fill local specialist shelves before falling back to bulk stores.
    const walk=distance(p,from);
    // A local warehouse takes nearby deliveries before other bulk stores.
    // Dedicated shelves still win and a long walk is never forced.
    const nearby=p.localIntake && walk<=10;
    return (kind==='home'?2:rooms[kind].items?0:nearby ? 0.5 : 1)*1000+walk;
  };
  return available(s,defs).filter(p=>{
    const room=roomFor(p,defs);
    return !p.storagePaused && (defs[p.key].kind!=='home'||s.people.some(r=>r.home===p.id))
      && ids.every(id=>accepts(room,id)) && used(p)+total<=room.capacity;
  }).sort((a,b)=>score(a)-score(b)||a.id-b.id);
}

// A new, established settlement already has supplies in its buildings.
// Fresh starts and existing saves stock shelves through resident trips.
export function furnishStores(s,defs){
  const stock=receivingStock(s,defs);
  const sites=available(s,defs);
  const fill=(p,id,n)=>{stock[id]-=putAway(p,defs,id,Math.min(n,stock[id]||0));};
  for(const p of sites.filter(p=>defs[p.key].kind==='home'))
    fill(p,'meals',s.people.filter(r=>r.home===p.id).length*2);
  for(const p of sites.filter(p=>defs[p.key].kind==='workshop'))
    for(const id of parts)fill(p,id,8);
  for(const p of sites.filter(p=>defs[p.key].kind==='kitchen'))
    for(const id of [...pantry,...ingredients])fill(p,id,12);
  for(const p of sites.filter(p=>defs[p.key].kind==='seed-house'))
    for(const id of SEED_IDS)fill(p,id,8);
  for(const p of sites.filter(p=>!roomFor(p,defs).items))
    for(const [id,n] of Object.entries(stock))if(n>0)fill(p,id,s.mode==='sandbox'?8:n);
}

// A load between two shelves is off the stock count until it is put down, but
// it still belongs to the village. Shoppers and planners must not replace it.
export function carriedStock(s,id){
  let n=0;
  for(const {stockRun:job} of s.people||[])if(job?.picked&&job.id===id)n+=job.n;
  return n;
}
export function transferable(s,id,protectedCount){
  const reserve=id==='meals'||id==='food'?1:protectedCount(s,id);
  return Math.max(0,count(s,id)-reserve);
}
// Move short-lived stock to a real shelf before it receives a cooling
// benefit. Keep household meal portions at home so pantry runs do not undo
// the trip. A warm kitchen can hand its food to a powered one.
function preservationJob(s,defs,sites,protectedCount,runs){
  if(s.mode==='sandbox'||!s.foodStorage)return;
  const nodes=s.infrastructure?.nodes||{};
  const safe=p=>defs[p.key].kind==='food-safe'&&nodes[p.id]?.enabled;
  const cold=p=>poweredCooler(nodes[p.id]);
  const options=sites.filter(p=>!p.storagePaused&&!runs.some(job=>job.to===p.id)&&(cold(p)||safe(p)));
  if(!options.length)return;
  const batches=[];
  for(const [id,lots] of Object.entries(s.foodStorage.lots))for(const lot of lots){
    if(lot.chilled||lot.preserved||lot.expires<=s.time)continue;
    if(runs.some(job=>!job.picked&&job.from===(lot.site||0)&&job.id===id))continue;
    const source=lot.site&&sites.find(p=>p.id===lot.site);
    if(lot.site&&!source)continue;
    if(source&&defs[source.key].kind==='home'&&['meals','food'].includes(id)&&s.people.some(r=>r.home===source.id))continue;
    batches.push({id,lot});
  }
  batches.sort(coolingOrder(s.foodPolicy?.coolingPriority));
  options.sort((a,b)=>Number(!!cold(b))-Number(!!cold(a)));
  for(const p of options){
    const room=roomFor(p,defs),free=room.capacity-used(p);
    if(free<=0)continue;
    let litres=(cold(p)?COLD_STORAGE:FOOD_SAFE).litres;
    for(const [id,lots] of Object.entries(s.foodStorage.lots))for(const lot of lots)
      if(lot.site===p.id&&!lot.preserved)litres-=lot.n*materialMeasure(id).m3*1000;
    for(const {id,lot} of batches){
      if(!accepts(room,id))continue;
      if(lot.site===p.id)continue;
      const fits=Math.floor((litres+1e-9)/(materialMeasure(id).m3*1000));
      const n=Math.min(lot.n,free,fits,16,transferable(s,id,protectedCount));
      if(n<1)continue;
      const amount=productionLoad({[id]:n})[id];
      if(amount)return {from:lot.site||0,to:p.id,id,n:amount,picked:false,cooling:true};
    }
  }
}
export function stockJob(s,defs,r,protectedCount){
  const sites=available(s,defs);
  if(!sites.length)return;
  const dock=receivingStock(s,defs);
  const runs=s.people.filter(other=>other!==r&&other.stockRun).map(other=>other.stockRun);
  const rank=p=>p.id===r.home?0:defs[p.key].kind==='home'?1:roomFor(p,defs).items?2:3;
  sites.sort((a,b)=>rank(a)-rank(b)||distance(a,r)-distance(b,r)||a.id-b.id);
  const cooling=preservationJob(s,defs,sites,protectedCount,runs);
  if(cooling)return cooling;
  for(const p of sites){
    const room=roomFor(p,defs),kind=defs[p.key].kind,free=room.capacity-used(p);
    if(free<=0||p.storagePaused||runs.some(job=>job.to===p.id))continue;
    const home=kind==='home', residents=s.people.filter(other=>other.home===p.id).length;
    if(home&&(!residents||used(p)>=residents*2))continue;
    const ids=home?['meals','food']:kind==='workshop'?parts:kind==='tool-rack'?tools:kind==='seed-house'?SEED_IDS:room.items?ingredients:Object.keys(dock);
    for(const id of ids){
      if(!accepts(room,id))continue;
      const goal=home?residents*3-used(p):room.items||s.mode==='sandbox'?8-(p.stores?.[id]||0):free;
      if(goal<=0)continue;
      // Prefer the shortest pickup plus delivery, not just the closest
      // source. Avoid promising the same stock to two runners.
      const reserved=from=>runs.some(job=>!job.picked&&job.from===from&&job.id===id);
      const cost=q=>distance(q,r)+distance(q,p);
      const source=sites.filter(q=>q!==p&&q.stores?.[id]&&rank(q)>rank(p)&&defs[q.key].kind!=='home'&&!reserved(q.id)&&
        (home||!(poweredCooler(s.infrastructure?.nodes[q.id])||defs[q.key].kind==='food-safe')))
        .sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0];
      if(!source&&reserved(0))continue;
      // Leave a ready serving for anyone who needs to eat during the walk.
      const limit=transferable(s,id,protectedCount);
      const n=Math.min(source?.stores[id]||dock[id]||0,goal,free,16,limit);
      if(n<1)continue;
      const amount=productionLoad({[id]:n})[id];
      if(amount)return {from:source?.id||0,to:p.id,id,n:amount,picked:false};
    }
  }
}

export function validStores(s,defs,materials){
  const validId=id=>Object.hasOwn(materials,id);
  const stock={...s.materials,wood:s.wood};
  for(const p of s.projects){
    if(p.localIntake!==undefined && (typeof p.localIntake!=='boolean'||!['warehouse','covered-storage'].includes(defs[p.key]?.kind)))return false;
    if(p.storagePaused!==undefined&&typeof p.storagePaused!=='boolean')return false;
    if(p.stores===undefined)continue;
    const room=roomFor(p,defs);
    if(!room||!p.stores||typeof p.stores!=='object'||Array.isArray(p.stores)||used(p)>room.capacity)return false;
    for(const [id,n] of Object.entries(p.stores)){
      if(!validId(id)||!accepts(room,id)||!Number.isInteger(n)||n<=0||!(stock[id]>=n))return false;
      stock[id]-=n;
    }
  }
  const site=id=>Number.isSafeInteger(id)&&id>=0;
  if(s.nextShelfCheck!==undefined&&(!Number.isFinite(s.nextShelfCheck)||s.nextShelfCheck<0))return false;
  for(const p of s.projects)if(p.loadOrigins!==undefined&&(!Array.isArray(p.loadOrigins)||!p.loadOrigins.every(site)))return false;
  for(const op of s.operations||[])if(op.pickups!==undefined&&(!Array.isArray(op.pickups)||!op.pickups.every(site)))return false;
  for(const r of s.people){
    const job=r.stockRun;
    if(job===undefined)continue;
    if(!job||!site(job.from)||!site(job.to)||!validId(job.id)||typeof job.picked!=='boolean'||
      !Number.isInteger(job.n)||job.n<1||job.n>16||productionLoad({[job.id]:job.n})[job.id]!==job.n)return false;
    if(job.picked&&(!Array.isArray(job.lots)||job.lots.length>16||
      !job.lots.every(l=>l&&Number.isFinite(l.expires)&&l.expires>=0&&Number.isInteger(l.n)&&l.n>0)||
      (job.lots.length&&job.lots.reduce((n,l)=>n+l.n,0)!==job.n)))return false;
  }
  return true;
}
