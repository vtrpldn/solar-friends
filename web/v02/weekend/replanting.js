import {calendar} from './weather.js';

// Game days from a seedling to habitat, and to a standing tree. Real pioneer trees on wet
// Brazilian land close a canopy in two to three years; the game runs about eight times faster so
// that a cleared grove can come back within a village's life. A planted, watered seedling has a
// long head start over one an animal dropped.
export const REGROWTH={planted:{cover:45,tree:120},natural:{cover:120,tree:270}};
export const MAX_NATURAL=40, MAX_SEEDS=400;
export const REPLANT='replant_tree';
const stages=k=>REGROWTH[k.planted?'planted':'natural'];
export const seedAge=(k,day)=>day-k.day;
export const givesCover=(k,day)=>seedAge(k,day)>=stages(k).cover;
export const seedGrowth=(k,day)=>Math.max(0,Math.min(1,seedAge(k,day)/stages(k).tree));
const today=s=>calendar(s.time).absoluteDay;
export const seedlingAt=(s,id)=>s.nature?.seeds.find(k=>k.site===id);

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
export function plantSeedling(s,p){
  if(seedlingAt(s,p.id))return;
  s.nature.seeds.push({site:p.id,day:today(s),planted:true});
}
// Full-grown young trees stand again. One that something was built beside, or that a resident is
// standing under, stays a passable sapling until there is room. Returns the trees that came back.
export function regrowTrees(s,defs,footprint){
  const n=s.nature,day=today(s);
  if(!n?.seeds.length)return [];
  const grown=[];
  n.seeds=n.seeds.filter(k=>{
    if(seedGrowth(k,day)<1)return true;
    const p=s.projects.find(p=>p.id===k.site);
    if(!p?.felled||s.operations?.some(o=>!o.done&&o.site===p.id)||!openGround(s,p,defs,footprint,2)||
      s.people.some(r=>Math.hypot(r.x-p.x,r.z-p.z)<1.5))return true;
    delete p.felled;delete p.felledAt;
    grown.push(p);
    return false;
  });
  return grown;
}
export function stumpText(s,p){
  const k=seedlingAt(s,p.id);
  if(!k)return `Replant with a native seedling: cover for wildlife in about ${REGROWTH.planted.cover} days, a full tree in ${REGROWTH.planted.tree}. Fruit-eating animals may reseed it on their own, which takes ${REGROWTH.natural.tree}.`;
  const left=Math.max(0,stages(k).tree-seedAge(k,today(s)));
  return `${k.planted?'Planted seedling':'Seeded by wildlife'} · ${left?`a full tree in about ${left} days`:'waiting for room to grow'}${givesCover(k,today(s))?' · already gives cover':''}`;
}
export const validSeeds=(seeds,day)=>Array.isArray(seeds)&&seeds.length<=MAX_SEEDS&&
  seeds.filter(k=>!k?.planted).length<=MAX_NATURAL&&new Set(seeds.map(k=>k?.site)).size===seeds.length&&
  seeds.every(k=>k&&Number.isInteger(k.site)&&Number.isInteger(k.day)&&k.day>=0&&k.day<=day&&(k.planted===undefined||k.planted===true));
