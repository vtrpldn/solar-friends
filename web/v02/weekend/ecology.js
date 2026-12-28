import {surveyReaches,reach} from './river-reaches.js';
import {bedWorld} from './cultivation.js';
import {MIGRANTS,fauna,speciesFor,inSeason} from './fauna.js';
import {DAY,HOUR,calendar} from './weather.js';
import {riverCenter,riverWidth} from './river-layout.js';
import {isCoastal,shoreZ} from './coast-layout.js';
import {landRandom} from './land-layout.js';
import {settingsFor} from './world-settings.js';
import {trackOrPlanAt} from './road-layout.js';
import {FLOWERING_TREES} from '../library/tree-species.js';
import {MAX_NATURAL,givesCover,isBearing,validSeeds,validYoungTrees} from './replanting.js';
import {hunterSupport} from './nature-benefits.js';

// One survey per game hour in play and Advance days. Visits are simulated
// records, independent of camera position, frame rate and animation detail.
const clamp=n=>Math.max(0,Math.min(1,n));
const metres=n=>(n-32)*2;
const near=(a,b,r)=>Math.abs(a.x-b.x)<=r&&Math.abs(a.z-b.z)<=r&&(a.x-b.x)**2+(a.z-b.z)**2<=r*r;
export function bankGap(p,seed){
 const z=metres(p.z);
 return Math.abs(metres(p.x)-riverCenter(z,seed))-riverWidth(z,seed);
}
// Flood-fill occupied 12 m squares. A belt of connected canopy offers
// more cover than the same stems scattered among isolated patches.
export function canopyNetwork(trees){
 const cells=new Map();
 for(const t of trees){
  const key=Math.floor((t.x+32)/6)+32*Math.floor((t.z+32)/6);
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(t);
 }
 let largest=[];
 for(const [start,group] of cells){
  const queue=[start],patch=[...group];cells.delete(start);
  for(const id of queue)for(const step of [-32,32,-1,1]){
   const next=cells.get(id+step);
   if(next){cells.delete(id+step);queue.push(id+step);patch.push(...next);}
  }
  // Orchards connect neighbouring cells but are not counted in cover.
  // Compare patches by the same tree count the journal reports.
  const cover=patch.filter(t=>!t.planted);
  if(cover.length>largest.length)largest=cover;
 }
 return largest;
}
export function activePeriod(period,hour,rain,recent){
 switch(period){
 case 'day':return hour>=6&&hour<18;
 case 'sun':return !rain&&hour>=7&&hour<17;
 case 'twilight':return hour>=5&&hour<8||hour>=16&&hour<19;
 case 'night':return hour>=19||hour<5;
 case 'rain':return recent;
 default:return true;
 }
}
// Days for river life to follow the water most of the way down, and back up. A stream sampled three
// months after an effluent stopped had not yet recovered; see docs/naturalist-journal.md.
export const RIVER_DECLINE=7, RIVER_RECOVERY=120;
// Animals settle into better cover over a season, a point of the index a day at most, and leave a
// spoiled one as slowly. Migrants come and go with their season.
const SETTLE=.03;
function drift(prev,k,migrant){
 if(migrant)return Math.round(prev*.75+k*.25);
 const gap=k-prev;
 return Math.round(Math.abs(gap)<1?k:prev+Math.sign(gap)*Math.max(1,Math.abs(gap)*SETTLE));
}
const blank=()=>({slot:-1,lastRain:-10,quality:1,visits:[],records:{},history:[],seeds:[],lost:0,raids:0,pollen:0,cover:0,corridor:0});
// Dividing by HOUR puts some exact boundaries just below an integer
// (2000 / HOUR < 15). Compare with the boundary itself, without rounding
// a fractional time just before it into the next survey.
function surveyHour(time){
 const slot=Math.floor(time/HOUR);
 return time>=(slot+1)*DAY/24?slot+1:slot;
}
export function survey(s,defs,footprint,camp){
 const slot=surveyHour(s.time);
 if(s.nature?.slot===slot||!s.landSeed)return;
 const n=s.nature??=blank();
 const {month,absoluteDay:day}=calendar(slot*HOUR+.01),hour=(slot+9)%24;
 const nextDay=n.slot<0||day!==Math.floor((n.slot+9)/24);
 n.slot=slot;
 if(s.rain)n.lastRain=slot;
 const seed=s.landSeed,world=settingsFor(seed),coast=isCoastal(seed);
 const random=landRandom(seed^Math.imul(slot+1,0x61c88647));
 const pick=list=>list[Math.floor(random()*list.length)];
 const beneficiaries=[],hives=[],trees=[],young=[],flowers=[],plots=[],homes=[],fields=[],stumps=[],groves=[];
 let load=0,shoreTrees=0;
 const loads=[];
 for(const p of s.projects){
  const def=defs[p.key];
  if(def.kind==='wild-tree'){
   if(p.felled){stumps.push(p);continue;}
   if(bankGap(p,seed)<20)shoreTrees++;
   // Cover from about 5 m up, but no nests, fruit or blossom until the crown is large enough.
   if(p.young&&!isBearing(p,day)){young.push(p);continue;}
   trees.push(p);
   if(FLOWERING_TREES[def.asset])flowers.push(p);
   continue;
  }
  const [w,d]=footprint(p);
  plots.push({x:p.x,z:p.z,w,d});
  if(p.natural)continue;
  if(def.kind==='home'&&p.work>=def.work)homes.push(p);
  if(p.cultivation&&p.key!=='greenhouse')fields.push(p);
  if(p.work>=def.work){
   const centre={x:p.x+(w-1)/2,z:p.z+(d-1)/2};
   if(def.kind==='apiary'&&!p.removal&&s.infrastructure?.nodes[p.id]?.enabled!==false)hives.push({site:p,centre});
   // Fruit trees serve as stepping stones across otherwise open land.
   if(['orchard','quintal','grove'].includes(p.key)){
    centre.planted=true;
    groves.push(centre);flowers.push(centre);
    if(p.key==='orchard')beneficiaries.push({site:p,centre});
   }else if(p.cultivation&&p.key!=='greenhouse'){
    // Keep one forage contribution per plot, but use the actual blooming beds.
    delete p.hiveSupport;
    const blooms=[];
    for(const b of p.cultivation.beds){
     const point=bedWorld(p,b,[w,d]);
     beneficiaries.push({site:b,centre:point});
     if(b.stage==='growing'&&b.growth>.38&&b.growth<.91&&['pumpkin','beans','cowpea'].includes(b.crop))blooms.push(point);
    }
    if(blooms.length)flowers.push({...blooms[0],planted:true,blooms});
   }
  }
  // Runoff risk from accumulated manure, highest on exposed wet banks.
  // Contained sewage in sealed tanks is not a river discharge.
  if(p.animalCare)loads.push({z:p.z,kg:p.animalCare.manureKg*Math.exp(-Math.max(0,bankGap(p,seed))/28)});
 }
 const clear=(p,r=1)=>!(camp&&near(p,camp,6))&&!near(p,s.stock,4)&&
  !plots.some(b=>p.x>=b.x-r&&p.x<b.x+b.w+r&&p.z>=b.z-r&&p.z<b.z+b.d+r);
 // Seedlings remain permeable habitat. One tall enough to give cover but still waiting for room to
 // stand counts toward connectivity too (see replanting.js).
 n.seeds=n.seeds.filter(k=>stumps.some(p=>p.id===k.site&&clear(p)));
 const recruits=n.seeds.map(k=>[k,stumps.find(p=>p.id===k.site)]).filter(([k,p])=>givesCover(k,p,day)).map(([,p])=>p);
 for(const p of recruits)if(bankGap(p,seed)<20)shoreTrees++;
 recruits.push(...young);
 const patch=canopyNetwork(trees.concat(recruits,groves));
 const canopy=patch.filter(t=>!t.felled&&!young.includes(t));
 n.cover=trees.length+recruits.length;
 n.corridor=patch.length;
 const bankTrees=trees.concat(recruits).filter(p=>bankGap(p,seed)<20);
 surveyReaches(s,bankTrees,loads);
 for(const p of loads)load+=p.kg*(1-.67*(n.reaches[reach(p.z)]?.buffer||0));
 const occupied=new Set(bankTrees.map(p=>reach(p.z)));
 const link=clamp(patch.length/40),waterBuffer=clamp(shoreTrees/36)*clamp(occupied.size/8);
 n.bank=waterBuffer;
 // The water itself runs clear again within days of the last manure washing in. What lives in it
 // declines over about a week of foul water and takes months to come back.
 n.clean=clamp((n.clean??n.quality)+(1-(n.clean??n.quality))*.048-load*(s.rain?.004:.00032));
 n.quality=clamp(n.quality+(n.clean-n.quality)/(24*(n.clean<n.quality?RIVER_DECLINE:RIVER_RECOVERY)));
 const pollinators=Object.keys(n.records).filter(id=>fauna[id].role==='Pollinator'&&slot-n.records[id].last<48).length;
 n.pollen=clamp(flowers.length/12+link*.25+trees.length/1600)*(.4+.2*pollinators);
 n.guard=hunterSupport(n);
 // Hourly forage survey. Hives cannot replace wild pollinators.
 for(const {site,centre} of hives){
  const forage=flowers.filter(f=>f.blooms?f.blooms.some(b=>near(centre,b,12)):near(centre,f,12));
  site.forage=Math.min(1,forage.length/4);
 }
 for(const {site,centre} of beneficiaries){
  let support=0;
  for(const hive of hives)if(near(hive.centre,centre,12))support=Math.max(support,hive.site.forage);
  if(support)site.hiveSupport=support;
  else delete site.hiveSupport;
 }
 const woodland=clamp(patch.length/30)*clamp(trees.length/125);
 const open=clamp(1-trees.length/900-plots.length/360);
 const populations={plain:open,wood:woodland,crown:woodland,nest:clamp(trees.length/30),flower:n.pollen,
  river:n.quality,bank:n.quality*(.6+.4*waterBuffer),sea:1,air:.45+.55*woodland,crop:.7};
 const species=speciesFor(world.biome,world.coast);
 if(nextDay){
  const prev=n.history.at(-1)?.index||{},index={};
  for(const f of species){
   const k=populations[f.habitat]*(inSeason(f.id,month)?100:0);
   index[f.id]=drift(prev[f.id]??k,k,MIGRANTS.includes(f.id));
  }
  n.history.push({day,index});
  if(n.history.length>15)n.history.shift();
 }
 function locate(f){
  const h=f.habitat;
  if(h==='nest'||h==='crown'){
   const tree=pick(h==='nest'?trees:canopy);
   return tree&&{x:tree.x,z:tree.z,tree:tree.id};
  }
  if(h==='flower'&&flowers.length){
   const p=pick(flowers);return {x:p.x,z:p.z,tree:!p.planted&&defs[p.key].kind==='wild-tree'?p.id:0};
  }
  for(let attempt=0;attempt<24;attempt++){
   const z=-111+random()*222,side=random()<.5?-1:1;
   let x=-110+random()*220,wz=z;
   if(h==='sea'){
    wz=shoreZ(x,seed)-2;
    if(Math.abs(x-riverCenter(wz,seed))<riverWidth(wz,seed)+8)continue;
   }else if(h==='river'||h==='bank'){
    const width=riverWidth(z,seed);
    if(f.id==='boto'&&width<4)continue;
    x=riverCenter(z,seed)+side*(h==='river'?width*.22:width+3);
   }else if(h==='wood'){
    const tree=pick(patch);if(!tree)return null;
    x=metres(tree.x)+3;wz=metres(tree.z)+2;
   }else if(h==='crop'&&fields.length){
    const field=pick(fields);x=metres(field.x)-3;wz=metres(field.z);
   }
   const p={x:32+x/2,z:32+wz/2};
   if(Math.max(Math.abs(x),Math.abs(wz))>122||!clear(p,h==='plain'?3:.5))continue;
   if(coast&&h!=='sea'&&wz>shoreZ(x,seed)-8)continue;
   if(h!=='river'&&bankGap(p,seed)<(h==='plain'?5:2))continue;
   if(h==='plain'&&(trackOrPlanAt(s,p.x,p.z,3)||trees.some(t=>near(p,t,2.6))))continue;
   return p;
  }
 }
 n.visits=[];
 const candidates=[];
 for(const f of species){
  if(!inSeason(f.id,month)||!activePeriod(f.period,hour,s.rain,slot-n.lastRain<=4))continue;
  const suitability=populations[f.habitat];
  if(!suitability||f.rare&&(suitability<.35||random()>.12))continue;
  if(f.id==='firefly'&&slot-n.lastRain>24&&random()>.28)continue;
  if(['river','bank'].includes(f.habitat)&&random()>suitability)continue;
  const score=random()*suitability*(.5+n.history.at(-1).index[f.id]/200)*(n.records[f.id]?1:1.55);
  candidates.push({f,score});
 }
 candidates.sort((a,b)=>b.score-a.score);
 for(const {f} of candidates){
  const pos=locate(f);if(!pos)continue;
  const record=n.records[f.id]??={first:slot,count:0};
  record.count++;record.last=slot;record.x=pos.x;record.z=pos.z;
  n.visits.push({id:f.id,...pos});
  if(n.visits.length===4)break;
 }
 if(n.visits.some(v=>fauna[v.id].role==='Seed disperser')&&stumps.length&&n.seeds.filter(k=>!k.planted).length<MAX_NATURAL){
  const stump=pick(stumps);
  if(clear(stump)&&trees.some(t=>near(stump,t,12))&&!n.seeds.some(k=>k.site===stump.id)&&random()<.12)
   n.seeds.push({site:stump.id,day});
 }
 // One small browsing event per day at most, only at an exposed, ripe bed.
 if(s.mode!=='sandbox'&&day!==n.lastRaid&&random()<.04*(1-.5*n.guard)){
  const visitor=n.visits.find(v=>['coati','deer','rhea','cavy','ant','capybara'].includes(v.id)&&fields.some(p=>near(v,p,9)));
  const field=visitor&&fields.find(p=>near(p,visitor,9)&&!homes.some(b=>near(b,p,7)));
  const bed=field?.cultivation.beds.find(b=>b.stage==='harvestable'&&!b.browsed&&['radish','greens','corn','pumpkin','beans','cowpea'].includes(b.crop));
  if(bed){bed.browsed=true;n.lastRaid=day;n.raids++;n.raider=visitor.id;}
 }
}
export function validNature(s){
 const n=s.nature;if(!validYoungTrees(s))return false;if(n===undefined)return true;
 const point=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&p.x>=-32&&p.x<=96&&p.z>=-32&&p.z<=96;
 const known=id=>typeof id==='string'&&Object.hasOwn(fauna,id);
 return n&&Number.isSafeInteger(n.slot)&&n.slot>=0&&n.slot<=surveyHour(s.time)&&
  ['quality','pollen'].every(k=>Number.isFinite(n[k])&&n[k]>=0&&n[k]<=1)&&
  ['guard','bank','clean'].every(k=>n[k]===undefined||Number.isFinite(n[k])&&n[k]>=0&&n[k]<=1)&&
  ['cover','corridor','raids','lastRain'].every(k=>Number.isSafeInteger(n[k]))&&Number.isFinite(n.lost)&&n.lost>=0&&
  (n.raider===undefined||known(n.raider))&&Array.isArray(n.visits)&&n.visits.length<=4&&
  n.visits.every(v=>point(v)&&known(v.id)&&(v.tree===undefined||Number.isSafeInteger(v.tree)))&&
  n.records&&typeof n.records==='object'&&!Array.isArray(n.records)&&Object.entries(n.records).every(([id,r])=>known(id)&&point(r)&&Number.isSafeInteger(r.count)&&r.count>0&&Number.isInteger(r.first)&&Number.isInteger(r.last)&&r.first>=0&&r.first<=r.last&&r.last<=n.slot&&
   r.count<=r.last-r.first+1&&(r.count===1)===(r.first===r.last)&&
   (r.last!==n.slot||n.visits.some(v=>v.id===id&&v.x===r.x&&v.z===r.z)))&&
  new Set(n.visits.map(v=>v.id)).size===n.visits.length&&
  n.visits.every(v=>n.records[v.id]?.last===n.slot)&&Array.isArray(n.history)&&n.history.length>0&&n.history.length<=15&&n.history.every(h=>Number.isInteger(h.day)&&h.index&&Object.entries(h.index).every(([id,value])=>known(id)&&Number.isInteger(value)&&value>=0&&value<=100))&&
  validSeeds(n.seeds,calendar(s.time).absoluteDay);
}
