// Which building the village works on first, and why.
//
// Three things decide it, in this order:
//   1. The player's own queue (s.buildQueue). It always wins.
//   2. What the village is short of. A shortage puts the buildings that ease it
//      ahead of comforts, and a building another one waits for goes before it.
//   3. Personal taste, which only decides between jobs of similar importance
//      (assignmentScore in resident-decisions.js).
// Rules and thresholds: docs/building-order.md.
import {needsBed,platesADay} from './family.js';
import {LEISURE_KINDS} from '../library/community-defs.js';
import {basicNeeds,waterReserve,powerShortages} from './basic-needs.js';
import {PROCESSES} from './catalog-rules.js';
import {foodReserve} from './food-storage.js';
import {POWER_LOAD,nodeIndex} from './infrastructure.js';
import {strainOf,SPEAK_UP} from './wellbeing.js';
import {pathRoutes,pathId} from './path-work.js';
import {inSentence} from './project-names.js';
import {tendedProjects,WILD_KIND} from './wild-land.js';
import {HOUR} from './weather.js';

// 3 is an emergency, 2 a shortage, 1 a basic the village still lacks, 0 a comfort.
export const BANDS=['When there is time','Basics still missing','Eases a shortage','Urgent'];
// How often the village takes stock: every ten game minutes.
export const TAKE_STOCK=HOUR/6;
const NEEDS=['water','food','kitchen','beds','toilets','washing','power','storage','diet','company'];

// How directly each kind of building helps, from 3 (at once) to 1 (slowly).
const HELPS={
  water:{'water-pump':3,'groundwater-well':3,well:2,'water-storage':2,'rain-barrel':2},
  food:{'fishing-pier':3,garden:2,greenhouse:2,quintal:2,coop:2,goat_pasture:2,orchard:1,grove:1},
  kitchen:{'camp-kitchen':3,kitchen:2},
  toilets:{eco_toilet:3,biodigester:2,banana_treatment:2},
  washing:{'wash-station':3,eco_toilet:2},
  diet:{coop:3,goat_pasture:3,'fishing-pier':3,quintal:2,orchard:1,grove:1},
  power:{solar_farm:3,hydro:3,'supply-6':1},
  storage:{'covered-storage':3,'camp-storage':3,warehouse:2},
};
const GROWING=Object.keys(HELPS.food);
const isTent=key=>key.startsWith('canvas-tent');
const complete=(p,defs)=>p.work>=defs[p.key].work;
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
// Beds kept for paying guests are not beds for residents.
const bedsIn=(p,defs)=>p.lodging?0:defs[p.key].kind==='home'?defs[p.key].beds||2:isTent(p.key)?defs[p.key].beds||2:0;

// A quarter of the irrigated beds wilting: hands alone no longer keep the fields watered.
function cropsWilting(s,built){
  let beds=0,dry=0;
  for(const p of built)if(s.infrastructure.nodes[p.id]?.enabled!==false)
    for(const b of p.cultivation?.beds||[])if(b.irrigation&&b.stage==='growing'){beds++;if(b.moisture<.2)dry++;}
  return beds>0&&dry*4>=beds;
}

// What the village lacks right now. `stores` is {free,capacity,waiting} from the simulation.
export function villageShortages(s,defs,stores){
  const none=Object.fromEntries(NEEDS.map(id=>[id,{level:0,text:''}]));
  if(s.mode==='sandbox'||s.stage!=='playing'||!s.infrastructure?.nodes||!s.people.length)return none;
  const out=none,set=(id,level,text)=>{if(level>out[id].level)out[id]={level,text};};
  const nodes=nodeIndex(s.infrastructure).live,enabled=nodes.filter(n=>n.enabled!==false);
  const built=tendedProjects(s,defs).filter(p=>!p.removal&&complete(p,defs));
  const has=kinds=>built.some(p=>kinds.includes(defs[p.key].kind));
  const people=s.people.length;

  const water=waterReserve(s,enabled),hours=water.hours??Infinity;
  if(water.empty)set('water',3,'There is no drinking water.');
  else if(hours<36)set('water',hours<12||water.thirsty.length?3:2,'Drinking water lasts about '+plural(Math.max(1,Math.round(hours)),'hour')+'.');
  else if(cropsWilting(s,built))set('water',2,'Crops are wilting for want of water.');
  else if(!enabled.some(n=>n.kind==='water-pump'))set('water',1,'All water is still carried by hand.');

  const portions=foodReserve(s),days=portions/Math.max(1,platesADay(s));
  if(days<.5)set('food',3,portions?'Food lasts under half a day.':'There is no ready food.');
  else if(days<1)set('food',2,'Food lasts less than a day.');
  else if(!has(GROWING))set('food',1,'The village produces no food yet.');
  if(!has(['kitchen','camp-kitchen']))set('kitchen',days<1?2:1,'There is no kitchen to cook in.');

  const homes=built.reduce((n,p)=>n+(defs[p.key].kind==='home'?bedsIn(p,defs):0),0);
  const tents=built.reduce((n,p)=>n+(isTent(p.key)?bedsIn(p,defs):0),0)+
    (s.gear?.reduce((n,g)=>n+(g.site&&!g.packed?g.beds||0:0),0)??people);
  const arriving=s.unpack||s.gear?.some(g=>g.beds&&!g.site&&!g.packed);
  const sleepers=s.people.filter(needsBed).length;
  if(!arriving&&homes+tents<sleepers)set('beds',3,plural(sleepers-homes-tents,'resident has','residents have')+' no bed.');
  else if(homes<sleepers){
    const tired=s.people.some(r=>strainOf(r,'home')>=SPEAK_UP);
    set('beds',tired?2:1,plural(sleepers-homes,'resident still sleeps','residents still sleep')+' in a tent.');
  }

  const sanitation=basicNeeds(s).find(row=>row.id==='sanitation');
  const toilets=enabled.filter(n=>['home','eco_toilet'].includes(n.kind));
  if(sanitation.status==='alert')set('toilets',3,sanitation.summary==='Residents waiting'?'People are waiting for a toilet.':'There is no working toilet.');
  else if(sanitation.summary==='Tanks filling')set('toilets',2,'Waste tanks are almost full.');
  else if(!toilets.length)set('toilets',1,'The camp latrine is the only toilet.');
  if(s.people.some(r=>strainOf(r,'wash')>=SPEAK_UP))set('washing',2,'People go too long without a wash.');
  else if(!enabled.some(n=>['home','wash-station','eco_toilet'].includes(n.kind)))set('washing',1,'There is nowhere to wash but the camp.');

  const short=powerShortages(s,enabled);
  if(short.length)set('power',2,plural(short.length,'building is','buildings are')+' short of power.');
  else if(!hasPower(s))set('power',1,'The village has no electricity.');

  if(stores?.waiting)set('storage',2,'A delivery is waiting for storage space.');
  else if(stores&&stores.free<stores.capacity*.1)set('storage',1,'The stores are almost full.');

  const narrow=s.people.filter(r=>strainOf(r,'diet')>=SPEAK_UP).length;
  if(narrow*2>=people)set('diet',1,plural(narrow,'resident eats','residents eat')+' too much of the same.');

  const missing=s.people.filter(r=>['fun','social','place'].some(topic=>strainOf(r,topic)>=SPEAK_UP));
  const leaving=s.people.find(r=>['fun','social','place'].includes(r.wellbeing?.leaving?.topic));
  if(leaving)set('company',2,leaving.name+' may leave for want of somewhere to unwind.');
  else if(missing.length*2>=people)set('company',1,plural(missing.length,'resident misses','residents miss')+' somewhere to unwind.');
  return out;
}
const hasPower=s=>!!s.infrastructure?.grid?.enabled||nodeIndex(s.infrastructure).live.some(n=>n.enabled!==false&&(n.solarKw>0||n.kind==='hydro'));

// Called from a slow step. A shortage has to show twice in a row before the
// order changes, so one drink from a low tank does not send a crew across the village.
export function takeStock(s,defs,stores){
  if(s.villageNeeds&&s.time<s.villageNeeds.next)return false;
  const seen=villageShortages(s,defs,stores),before=s.villageNeeds?.levels;
  const levels={},last={};
  for(const id of NEEDS){
    last[id]=seen[id].level;
    levels[id]=!before||s.villageNeeds.last[id]===last[id]?last[id]:before[id]??last[id];
  }
  s.villageNeeds={next:s.time+TAKE_STOCK,levels,last};
  return true;
}
export function validBuildOrder(s){
  const q=s.buildQueue,n=s.villageNeeds;
  const levels=row=>!!row&&typeof row==='object'&&NEEDS.every(id=>[0,1,2,3].includes(row[id]));
  return (q===undefined||Array.isArray(q)&&new Set(q).size===q.length&&q.every(id=>Number.isSafeInteger(id)&&id>=0))&&
    (n===undefined||!!n&&Number.isFinite(n.next)&&n.next<=s.time+TAKE_STOCK+.001&&levels(n.levels)&&levels(n.last));
}

// ---- The player's queue -------------------------------------------------------
// p.prioritized marks the first building in it, for everything that shows a single "next" job.
function setQueue(s,ids){
  s.buildQueue=ids;
  if(!ids.length)delete s.buildQueue;
  for(const p of s.projects){
    if(p.id===ids[0])p.prioritized=true;
    else if(p.prioritized)p.prioritized=false;
  }
}
// The queue without finished buildings. A path stands under the section being laid now,
// which changes as the path grows or gets longer.
function liveQueue(s,defs,sites=tendedProjects(s,defs)){
  if(!s.buildQueue)return [];
  const byId=new Map(sites.map(p=>[p.id,p]));
  const paths=s.buildQueue.some(id=>byId.get(id)?.key==='road')?pathRoutes(sites,defs.road.work):null;
  const ids=s.buildQueue.map(id=>{
    const p=byId.get(id);
    if(p?.key==='road')return paths.get(pathId(p))?.head?.id;
    return p&&!p.removal&&!complete(p,defs)?id:undefined;
  });
  return [...new Set(ids)].filter(id=>id!==undefined);
}
export function tidyQueue(s,defs){
  if(!s.buildQueue)return;
  const ids=liveQueue(s,defs);
  if(ids.length!==s.buildQueue.length||ids.some((id,i)=>id!==s.buildQueue[i]))setQueue(s,ids);
}
export function putFirst(s,id){setQueue(s,[id,...(s.buildQueue||[]).filter(other=>other!==id)]);}
export function unqueue(s,id){setQueue(s,id===undefined?[]:(s.buildQueue||[]).filter(other=>other!==id));}
// Move one row of the list the player sees. Everything above it keeps the
// order shown, so what they arranged is what happens.
export function shiftQueued(s,defs,id,by){
  const ids=buildOrder(s,defs).map(row=>row.p.id),from=ids.indexOf(id),to=from+by;
  if(from<0||to<0||to>=ids.length)return false;
  ids.splice(to,0,...ids.splice(from,1));
  const last=Math.max(to,by>0?0:from-1,...liveQueue(s,defs).map(q=>ids.indexOf(q)));
  setQueue(s,ids.slice(0,last+1));
  return true;
}

// ---- The order ----------------------------------------------------------------
let partsFrom=null; // Which kinds of building make each material.
function makers(id){
  if(!partsFrom){
    partsFrom=new Map();
    for(const recipe of Object.values(PROCESSES))for(const out of Object.keys(recipe.output||{})){
      if(!partsFrom.has(out))partsFrom.set(out,new Set());
      partsFrom.get(out).add(recipe.kind);
    }
  }
  return partsFrom.get(id);
}

// Buildings still to finish that `p` cannot work, or cannot be built, without.
function requirements(s,p,defs,open,ready){
  const kind=defs[p.key].kind,found=[];
  if(p.localSupply)for(const id of Object.keys(p.localSupply)){
    const kinds=makers(id);
    if(!kinds||[...kinds].some(k=>ready.has(k)))continue;
    const maker=open.find(o=>o!==p&&kinds.has(defs[o.key].kind));
    if(maker&&!found.some(f=>f.p===maker))found.push({p:maker,must:true,why:'parts'});
  }
  if(POWER_LOAD[kind]&&kind==='water-pump'&&!hasPower(s)){
    const source=open.find(o=>['solar_farm','hydro'].includes(defs[o.key].kind));
    if(source)found.push({p:source,why:'power'});
  }
  if(kind==='water-pump'){
    // A pump set beside a well draws from it.
    const well=open.find(o=>defs[o.key].kind==='groundwater-well'&&Math.hypot(o.x-p.x,o.z-p.z)<=6);
    if(well)found.push({p:well,why:'water'});
  }
  return found;
}

// Every unfinished building, first to last, each with its band and the reason for its place.
// `by` is 'you', 'need', 'link' (another building waits for it) or 'time'.
export function buildOrder(s,defs){
  const sites=tendedProjects(s,defs);
  let paths;
  const open=sites.filter(p=>!p.removal&&!complete(p,defs)&&
    (p.key!=='road'||(paths??=pathRoutes(sites,defs.road.work)).get(pathId(p))?.head===p));
  if(!open.length)return [];
  const queue=liveQueue(s,defs,sites),levels=s.villageNeeds?.levels||{},ready=new Set([WILD_KIND]);
  for(const p of sites)if(!p.removal&&complete(p,defs))ready.add(defs[p.key].kind);
  // Only as many homes as there are people without one count as a need.
  let homeless=s.people.filter(needsBed).length-sites.reduce((n,p)=>n+(!p.removal&&complete(p,defs)&&defs[p.key].kind==='home'?bedsIn(p,defs):0),0);
  const started=p=>p.work>0?2:p.delivered>0?1:0;
  const needed=new Set();
  for(const p of open.filter(p=>defs[p.key].kind==='home').sort((a,b)=>started(b)-started(a)||a.id-b.id)){
    if(homeless<=0)break;
    needed.add(p);homeless-=bedsIn(p,defs);
  }
  const rows=new Map();
  for(const p of open){
    const kind=defs[p.key].kind;
    let need=null,band=0,fit=0;
    const count=(id,level,help)=>{if(level>band||level===band&&level&&help>fit){need=id;band=level;fit=help;}};
    for(const id of Object.keys(HELPS)){
      const help=HELPS[id][kind];
      if(!help||!levels[id])continue;
      // A garden started today feeds nobody this week.
      count(id,id==='food'&&help<3?Math.min(levels[id],Math.max(1,levels[id]-1)):levels[id],help);
    }
    if(kind==='home'&&needed.has(p))count('beds',levels.beds||0,2);
    if(isTent(p.key)&&levels.beds===3)count('beds',3,3);
    if(LEISURE_KINDS.includes(kind)&&levels.company)count('company',levels.company,2);
    rows.set(p,{p,band,fit,need,by:band?'need':'time',place:queue.indexOf(p.id)});
  }
  const byNeed=(a,b)=>b.band-a.band||b.fit-a.fit||started(b.p)-started(a.p)||a.p.id-b.p.id;
  const list=[...rows.values()].sort((a,b)=>(a.place<0)-(b.place<0)||(a.place<0?byNeed(a,b):a.place-b.place));
  // Bring forward what each building waits for. The player's own places stay put.
  for(const row of [...list])for(const {p,must,why} of requirements(s,row.p,defs,open,ready)){
    const link=rows.get(p),from=list.indexOf(link),to=list.indexOf(row);
    if(link.place>=0||from<to)continue;
    if(row.place<0&&!row.band&&!must)continue;
    list.splice(from,1);
    // In the player's queue it follows their building unless that one cannot start without it.
    list.splice(row.place>=0&&!must?list.indexOf(row)+1:list.indexOf(row),0,link);
    link.by='link';link.link=row.p;link.why=why;
    link.band=Math.max(link.band,row.band);
    if(row.place>=0)link.withYours=true;
  }
  return list;
}
// The well or pump that would end carrying water to thirsty beds, when it is the next building
// to start. Tending beds comes before building, so without this a village that plants first
// hauls water all day and never digs the well that would free it.
export function waterRelief(s,defs){
  if(!tendedProjects(s,defs).some(p=>p.cultivation?.beds.some(b=>b.irrigation&&b.stage==='growing')))return null;
  const next=buildOrder(s,defs).find(row=>startable(row.p));
  return next&&HELPS.water[defs[next.p.key].kind]===3?next.p:null;
}
// Same importance: residents may pick by taste within it.
export const rankOf=row=>row.place>=0||row.withYours?null:row.band+(row.by==='link'?.5:0);
export function sortByOrder(s,defs,projects){
  if(projects.length<2)return [...projects];
  const place=new Map(buildOrder(s,defs).map((row,i)=>[row.p.id,i]));
  // Every section of a path shares the place of the one being laid.
  const paths=projects.some(p=>p.key==='road')?pathRoutes(tendedProjects(s,defs),defs.road.work):null;
  const at=p=>place.get(p.key==='road'?paths.get(pathId(p))?.head?.id:p.id)??1e9;
  return projects.map(p=>[at(p),p]).sort((a,b)=>a[0]-b[0]).map(([,p])=>p);
}
// Unfinished projects a crew can go to now.
export const startable=p=>!p.pendingMaterials&&!p.localSupply;

const LINKS={
  parts:name=>'Makes parts for the '+name+'.',
  power:name=>'Powers the '+name+'.',
  water:name=>'Gives the '+name+' its water.',
};
// Used when a shortage has just passed but the order has not caught up yet.
const EASED={water:'Water was running low.',food:'Food was running low.',kitchen:'The village needs a kitchen.',beds:'People need beds.',
  toilets:'Toilets were short.',washing:'Places to wash were short.',power:'Power was short.',storage:'The stores were almost full.',diet:'People ate too much of the same.',company:'People missed somewhere to unwind.'};
// The order with a sentence for each place. `label` names a project.
export function explainOrder(s,defs,stores,label){
  const now=villageShortages(s,defs,stores);
  return buildOrder(s,defs).map(row=>{
    const def=defs[row.p.key];
    const lack=row.need&&(now[row.need].text||EASED[row.need]);
    const reason=row.place>=0?(row.place===0?'You put this first.':'Part of your order.')+(lack?' '+lack:''):
      row.by==='link'?LINKS[row.why](inSentence(label(row.link))):
      lack?lack:
      def.kind==='home'?'Everyone has a home already.':
      LEISURE_KINDS.includes(def.kind)?'Nice to have. Nobody is short of company or fun.':'Nothing is running short without it.';
    return {...row,reason};
  });
}
