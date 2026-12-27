import assert from 'node:assert/strict';
import * as THREE from 'three';
import {POLLINATION,FRUIT_SET} from '../web/v02/weekend/nature-benefits.js';
import {YOUNG,daysToFull,treeGrowth} from '../web/v02/weekend/replanting.js';
import {ensureCultivation,cultivationStep,finishFarmJob} from '../web/v02/weekend/cultivation.js';
import {biologicalStep} from '../web/v02/weekend/biological-production.js';
import {riverCenter} from '../web/v02/weekend/river-layout.js';
import {village,addSite,advance,HOUR,DAY} from './fixtures.mjs';
import {PROJECTS,save,restore,footprint,campLocation} from '../web/v02/weekend/simulation.js';
import {applySettings,DEFAULT_SETTINGS,BIOMES} from '../web/v02/weekend/world-settings.js';
import {survey,validNature,canopyNetwork} from '../web/v02/weekend/ecology.js';
import {speciesFor,fauna,inSeason} from '../web/v02/weekend/fauna.js';
import {animalRig,releaseRig} from '../web/v02/weekend/fauna-models.js';
import {fieldWildlife} from '../web/v02/weekend/field-wildlife.js';
const sample=s=>survey(s,PROJECTS,footprint,campLocation(s));
// Hourly surveys record each species once, at the same point used by Watch.
{
 const {s}=village({seed:7});
 advance(s,{seconds:.2});
 const snapshot=save(s);
 for(const corrupt of [
  n=>n.visits[1]=n.visits[0],
  n=>n.visits[0].x+=1,
  n=>n.records[n.visits[0].id].z-=1,
  n=>n.records[n.visits[0].id].count++,
  n=>n.visits.pop(),
 ]){
  const data=JSON.parse(snapshot);
  corrupt(data.nature);
  assert(!restore(JSON.stringify(data)),String(corrupt));
 }
 const loaded=restore(snapshot);
 advance(loaded,{seconds:.2});
 assert.deepEqual(loaded.nature,s.nature,'reload within the hour does not resurvey');
}
const all=new Set();
for(const biome in BIOMES){
 const {s}=village({seed:7});
 applySettings(s,{...DEFAULT_SETTINGS,biome,coast:'ocean'});
 advance(s,{seconds:.2});
 assert(validNature(s));assert.deepEqual(restore(save(s)).nature,s.nature);
 const corrupted=JSON.parse(save(s));corrupted.nature.quality=-1;
 assert.equal(restore(JSON.stringify(corrupted)),null);
 const possible=speciesFor(biome,'ocean').map(f=>f.id);
 const scene=new THREE.Scene(),animals=fieldWildlife(scene,s,new Map(),null,PROJECTS);
 for(let i=0;i<24*16;i++){
  s.time=i*HOUR+.05;s.rain=i%12===3;sample(s);
  const last=s.nature.visits;
  sample(s);assert.equal(last,s.nature.visits);
  for(const v of last){
   assert(possible.includes(v.id));
   all.add(v.id);
  }
  if(i<12){
   animals.update(.1);
   for(const v of last)assert(animals.position(v.id).toArray().every(Number.isFinite));
  }
 }
 assert(validNature(s));assert.equal(s.nature.history.length,15);
 console.log(biome,Object.keys(s.nature.records).length,possible.length);
}
assert.equal(all.size,Object.keys(fauna).length,[...Object.keys(fauna).filter(k=>!all.has(k))].join(','));
assert(!inSeason('sandpiper',6)&&inSeason('sandpiper',10));
assert(!speciesFor('amazonia','inland').some(f=>f.habitat==='sea'));
assert.equal(canopyNetwork([{x:0,z:0},{x:6,z:0},{x:12,z:0}]).length,3);
assert.equal(canopyNetwork([{x:0,z:0},{x:12,z:0}]).length,1);
for(const id in fauna){
 const rig=animalRig(id);
 for(const t of [0,.42,1.5,4]){
  rig.pose(t,.8);rig.root.updateMatrixWorld(true);
  rig.root.traverse(m=>assert(m.matrixWorld.elements.every(Number.isFinite)));
 }
 releaseRig(rig);
}
console.log('PASS wildlife surveys, restoration, seasonal ranges, connectivity, and articulated models');

// Compare equally watered plots. Only pumpkin biomass benefits from insect
// visits. The expected loss for a browsed crop must reach the harvest ledger.
function pumpkin(pollen,browsed=false){
 const {s,sites:[p]}=village({seed:91,buildings:['garden']});
 s.nature={pollen,lost:0};
 const b=ensureCultivation(s,p).beds[0];
 Object.assign(b,{crop:'pumpkin',stage:'growing',moisture:1});
 for(let i=0;i<250&&b.stage==='growing';i++){
  b.moisture=1;s.time+=DAY;cultivationStep(s,DAY,()=>true,PROJECTS);
 }
 assert.equal(b.stage,'harvestable');
 if(browsed)b.browsed=true;
 const op={farm:{bed:0,action:'harvest'}};
 finishFarmJob(s,p,op);
 return {kg:(op.harvestOutput.pumpkin||0)+p.harvestRemainder.pumpkin,lost:s.nature.lost};
}
const rich=pumpkin(1),bare=pumpkin(0),browsed=pumpkin(1,true);
assert(Math.abs(rich.kg/bare.kg-(1+POLLINATION.pumpkin))<.00001);
assert(Math.abs(browsed.kg+browsed.lost-rich.kg)<.00001&&browsed.lost>0);
function fruit(pollen){
 const {s,sites:[p]}=village({seed:93,buildings:['orchard']});
 s.nature={pollen};s.operations=[{site:p.id,recipe:'fruit',phase:'growing',growthRemaining:DAY}];
 biologicalStep(s,10,()=>true);
 return DAY-s.operations[0].growthRemaining;
}
assert(Math.abs(fruit(1)/fruit(0)-(1+FRUIT_SET.fruit))<1e-6);
{
 const {s}=village({seed:29});
 applySettings(s,{...DEFAULT_SETTINGS,biome:'pantanal'});
 advance(s,{seconds:.2});
 const pen=addSite(s,'coop',{x:Math.round(32+riverCenter(0,29)/2)+5,z:32});
 pen.animalCare={manureKg:12};s.rain=true;s.time=HOUR+.1;sample(s);
 const polluted=s.nature.quality;
 assert(polluted<1);
 // Clean water returns within days; the life in the river takes months.
 for(let h=0;h<24;h++){s.time+=HOUR;sample(s);}
 pen.animalCare.manureKg=0;s.rain=false;
 for(let h=0;h<24*10;h++){s.time+=HOUR;sample(s);}
 assert(s.nature.clean>.98);
 const low=s.nature.quality;assert(low<polluted&&low<.98);
 for(let h=0;h<24*30;h++){s.time+=HOUR;sample(s);}
 assert(s.nature.quality>low&&s.nature.quality<low+.35*(1-low),'a month brings back a part of it');
}
{
 const {s}=village({seed:7});
 applySettings(s,{...DEFAULT_SETTINGS,biome:'amazonia'});
 advance(s,{seconds:.2});
 const trees=s.projects.filter(p=>PROJECTS[p.key].kind==='wild-tree');
 for(const t of trees.slice(0,8)){t.felled=true;t.felledAt=s.time;}
 for(let i=1;i<=24*30&&!s.nature.seeds.length;i++){s.time=i*HOUR+.05;sample(s);}
 assert(s.nature.seeds.length,'a frugivore disperses seed near a cut tree');
 const site=s.projects.find(p=>p.id===s.nature.seeds[0].site);
 const seed=s.nature.seeds[0],wait=daysToFull(seed,site)*YOUNG;
 assert(wait>=365*2,'an unplanted tree needs years to give cover');
 s.time+=(wait+1)*DAY;sample(s);assert(s.nature.cover>trees.length-8);
 addSite(s,'road',{x:site.x,z:site.z});s.time+=HOUR;sample(s);
 assert(!s.nature.seeds.some(k=>k.site===site.id));
}
console.log('PASS pollination, crop losses, runoff, forest recruitment and construction exclusions');
