import {calendar} from './weather.js';

// How long a cleared place takes to become forest again, in game days (one is 24 hours).
// `full` is the tree a wild trunk in the game stands for: about 12 m tall and 15 cm thick, 72 kg of
// wood. Years to 15 cm follow measured diameter growth: about 2.5 cm a year for the quickest
// pioneers, 1.2 to 1.3 for planted canopy trees and 0.6 for slow hardwoods. Sources and the reasons
// for each species' group are in docs/naturalist-journal.md.
export const PACE={fast:{years:6,name:'fast pioneer'},medium:{years:12,name:'canopy tree'},slow:{years:25,name:'slow-growing tree'}};
const FAST=['embauba','guapuruvu','samauma','corticeira','cambara','jurema'];
const MEDIUM=['jequitiba','quaresmeira','araucaria','seringueira','castanheira','juazeiro','espinilho','acai','jucara'];
// p.key of a wild tree is its species with a `wild-` prefix (natural-resources.js).
export const paceOf=p=>{const id=p.key.slice(5);return FAST.includes(id)?PACE.fast:MEDIUM.includes(id)?PACE.medium:PACE.slow;};
// A seed dropped in open ground has no nursery months behind it and nobody to weed around it.
const UNTENDED=1.5;
export const daysToFull=(k,p)=>paceOf(p).years*365*(k.planted?1:UNTENDED);
// A third of the way a tree is about 5 m tall: it stands above the grass, casts shade and shelters
// birds. Three fifths of the way its crown can hold nests and flowers.
export const YOUNG=1/3, BEARING=.6;
// Months a nursery sapling has already grown (biological-production.js keeps the bench's 180 days).
export const SAPLING_DAYS=180;
export const MAX_NATURAL=40, MAX_SEEDS=400;
export const REPLANT='replant_tree', REPLANT_SAPLING='replant_sapling';
export const isReplant=recipe=>recipe===REPLANT||recipe===REPLANT_SAPLING;
const clamp=n=>Math.max(0,Math.min(1,n));
const today=s=>calendar(s.time).absoluteDay;
export const seedAge=(k,day)=>day-k.day+(k.start||0);
export const seedGrowth=(k,p,day)=>clamp(seedAge(k,day)/daysToFull(k,p));
export const givesCover=(k,p,day)=>seedGrowth(k,p,day)>=YOUNG;
export const seedlingAt=(s,id)=>s.nature?.seeds.find(k=>k.site===id);

// A regrown tree stands from a third of its growth on, and keeps {day, planted, start} in p.young
// until it is full-sized. Trees that were always there have no p.young.
export const treeGrowth=(p,day)=>p.felled?0:p.young?seedGrowth(p.young,p,day):1;
// Trees gain height early and girth steadily, so a stem's wood follows girth squared times height.
export const heightShare=growth=>growth**.8;
export const isBearing=(p,day)=>treeGrowth(p,day)>=BEARING;
export const timberFrom=(s,p,logs)=>Math.max(1,Math.floor(logs*treeGrowth(p,today(s))**2.8+1e-9));

// Ground a crown can use: nothing built within `gap` cells, and clear of the supplies.
export function openGround(s,p,defs,footprint,gap=1){
  if((p.x-s.stock.x)**2+(p.z-s.stock.z)**2<=16)return false;
  return !s.projects.some(q=>{
    if(defs[q.key].kind==='wild-tree')return false;
    const [w,d]=footprint(q);
    return p.x>=q.x-gap&&p.x<q.x+w+gap&&p.z>=q.z-gap&&p.z<q.z+d+gap;
  });
}
export function replantError(s,p,defs,footprint){
  if(!p?.felled||defs[p.key].kind!=='wild-tree')return 'Choose the stump of a cleared tree.';
  if(!s.nature)return 'Wait for the first survey of the land.';
  if(seedlingAt(s,p.id))return 'A young tree is already growing here.';
  if(s.nature.seeds.length>=MAX_SEEDS)return 'The village is tending as many young trees as it can.';
  if(!openGround(s,p,defs,footprint))return 'Something is built too close for a tree to grow back here.';
  return '';
}
// Cleared places worth planting first: beside standing trees, so that gaps in the canopy close.
export function replantSites(s,defs,footprint,limit=Infinity){
  const trees=s.projects.filter(p=>defs[p.key].kind==='wild-tree');
  const standing=trees.filter(p=>!p.felled||seedlingAt(s,p.id));
  const busy=new Set((s.operations||[]).filter(o=>!o.done).map(o=>o.site));
  return trees.filter(p=>p.felled&&!busy.has(p.id)&&!replantError(s,p,defs,footprint))
    .map(p=>({p,near:standing.filter(q=>Math.abs(q.x-p.x)<=6&&Math.abs(q.z-p.z)<=6).length}))
    .sort((a,b)=>b.near-a.near||a.p.id-b.p.id).slice(0,limit).map(({p})=>p);
}
export function plantSeedling(s,p,recipe=REPLANT){
  if(seedlingAt(s,p.id))return;
  s.nature.seeds.push({site:p.id,day:today(s),planted:true,...(recipe===REPLANT_SAPLING?{start:SAPLING_DAYS}:{})});
}
// Young trees that have grown tall enough stand again, and full-grown ones stop being tracked. One
// that something was built beside, or that a resident is standing under, stays a passable sapling
// until there is room. Returns the trees that stood up.
export function regrowTrees(s,defs,footprint){
  const n=s.nature,day=today(s);
  for(const p of s.projects)if(p.young&&seedGrowth(p.young,p,day)>=1)delete p.young;
  if(!n?.seeds.length)return [];
  const grown=[];
  n.seeds=n.seeds.filter(k=>{
    const p=s.projects.find(p=>p.id===k.site);
    if(!p||!givesCover(k,p,day))return true;
    if(!p.felled||s.operations?.some(o=>!o.done&&o.site===p.id)||!openGround(s,p,defs,footprint,2)||
      s.people.some(r=>Math.hypot(r.x-p.x,r.z-p.z)<1.5))return true;
    delete p.felled;delete p.felledAt;
    const {site,...young}=k;
    if(seedGrowth(k,p,day)<1)p.young=young;
    grown.push(p);
    return false;
  });
  return grown;
}
const span=days=>days<60?`${Math.max(1,Math.round(days))} days`:days<700?`${Math.round(days/30.4)} months`:`${(days/365).toFixed(days<3650?1:0).replace('.0','')} years`;
const metresTall=growth=>`about ${Math.max(.5,12*heightShare(growth)).toFixed(growth<YOUNG?1:0)} m tall`;
export const treeAgeText=(s,p)=>{
  const k=p.young;if(!k)return '';
  const day=today(s),growth=seedGrowth(k,p,day);
  return `Young tree, ${metresTall(growth)}. It gives less wood, shade and shelter than a grown one, and is full-sized in about ${span(daysToFull(k,p)-seedAge(k,day))}.`;
};
export function stumpText(s,p){
  const k=seedlingAt(s,p.id),pace=paceOf(p);
  if(!k){
    const full=pace.years*365;
    return `Replant with a native seedling. This ${pace.name} gives cover after about ${span(full*YOUNG)} and is full-sized in ${pace.years} years. A nursery sapling is six months ahead. Fruit-eating animals may reseed it on their own, which takes half as long again.`;
  }
  const day=today(s),left=daysToFull(k,p)*YOUNG-seedAge(k,day);
  return `${k.planted?'Planted young tree':'Seeded by wildlife'}, ${metresTall(seedGrowth(k,p,day))} · ${left>0?`tall enough to give cover in about ${span(left)}`:'waiting for room to grow'}`;
}
const validGrowth=(k,day)=>Number.isInteger(k?.day)&&k.day>=0&&k.day<=day&&(k.planted===undefined||k.planted===true)&&
  (k.start===undefined||k.start===SAPLING_DAYS&&k.planted===true);
export const validSeeds=(seeds,day)=>Array.isArray(seeds)&&seeds.length<=MAX_SEEDS&&
  seeds.filter(k=>!k?.planted).length<=MAX_NATURAL&&new Set(seeds.map(k=>k?.site)).size===seeds.length&&
  seeds.every(k=>k&&Number.isInteger(k.site)&&validGrowth(k,day));
export const validYoungTrees=s=>{
  const day=today(s);
  return s.projects.every(p=>p.young===undefined||p.natural===true&&!p.felled&&p.key.startsWith('wild-')&&validGrowth(p.young,day));
};
