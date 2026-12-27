// How big growing things look, and what lies on the drying floors. Everything here reads the
// village and changes nothing in it.
import * as THREE from 'three';
import {createAsset} from '../library/catalog.js';
import {BIOLOGY,GAME_DAY} from './biological-production.js';
import {loadSize} from './batch-loads.js';
import {STACKS,onStack} from './curing-stacks.js';
import {BEARING,heightShare,seedGrowth,seedlingAt,treeGrowth} from './replanting.js';
import {calendar} from './weather.js';

const STANDS={orchard:'fruit',grove:'bananas','supply-0':'wood','supply-1':'bamboo'};
const STEPS=12;
// Planted stands start as knee-high starts and fill out as their first years pass. Rounded to
// steps, so a stand is rebuilt a dozen times over its youth and not every frame.
export function standSize(s,p){
  const recipe=STANDS[p.key];
  if(!recipe||s.mode==='sandbox')return 1;
  const op=s.operations?.find(o=>o.site===p.id&&o.recipe===recipe&&!o.done);
  let progress;
  if(recipe==='wood')progress=!op?.planted?0:op.phase==='growing'?1-op.growthRemaining/(BIOLOGY.wood.days*GAME_DAY):1;
  else if(p.orchardEstablished||p.harvestCount||op?.planted&&!op.establishmentDays)progress=1;
  else progress=op?.planted?(p.establishmentGrowth||0)/(op.establishmentDays*GAME_DAY):0;
  const share=Math.round(Math.max(0,Math.min(1,progress))*STEPS)/STEPS;
  return .2+.8*heightShare(share);
}
// Each tree of a stand grows from its own roots. Bamboo culms lengthen where they stand.
export function sizeStand(model,key,size){
  if(size===1)return;
  if(key==='supply-1'){model.scale.y*=size;return;}
  for(const tree of model.children)tree.scale.multiplyScalar(size);
}

const heights=new Map(),box=new THREE.Box3();
function heightOf(asset){
  if(!heights.has(asset)){
    const model=createAsset(asset);
    model.updateMatrixWorld(true);
    heights.set(asset,box.setFromObject(model).max.y);
    model.traverse(o=>o.geometry?.dispose());
  }
  return heights.get(asset);
}
// Until it can bear flowers a wild tree has the open crown and thin stem of its young model.
export const looksYoung=(s,p)=>!!p.young&&treeGrowth(p,calendar(s.time).absoluteDay)<BEARING;
export const youngAsset=species=>`${species}-young-1`;
// The scale that gives a tree the height its growth has earned.
export function youngScale(s,p,species){
  const share=heightShare(treeGrowth(p,calendar(s.time).absoluteDay));
  return looksYoung(s,p)?share*heightOf(species)/heightOf(youngAsset(species)):share;
}
// A seedling at a stump, in steps of a tenth of the growth that makes it a standing tree.
export function seedlingStep(s,p){
  const seed=p.felled&&seedlingAt(s,p.id);
  return seed?Math.floor(seedGrowth(seed,p,calendar(s.time).absoluteDay)*30):null;
}
export function seedlingModel(species,step){
  const height=Math.max(.4,heightOf(species)*heightShare((step+.5)/30));
  const asset=`${species}-young-${height>1.2?1:0}`,model=createAsset(asset);
  model.scale.multiplyScalar(height/heightOf(asset));
  // Beside the stump, never inside it.
  model.position.set(.55,0,.3);
  return model;
}

// Bricks, blanks and blocks lying flat, then set on edge in stacks.
const DRYING_SITES={'adobe-yard':8,'drying-rack':4,press:3};
export function dryingSignature(s,p){
  const rows=DRYING_SITES[p.key];
  if(!rows)return undefined;
  if(s.mode==='sandbox')return `brick:${rows}:0`;
  let floor=0,goods='none',stacked=0,room=1;
  for(const op of s.operations||[]){
    if(op.done||op.water||op.site!==p.id||!op.planted||!['growing','process'].includes(op.phase))continue;
    const n=op.load||1;
    if(onStack(op)){stacked+=n;room=STACKS[op.recipe].batches;continue;}
    goods=STACKS[op.recipe]?(op.recipe==='air_clay'?'clay':op.recipe==='compress'?'block':'brick'):op.recipe==='season'?'poles':'straw';
    floor=Math.max(1,Math.ceil(n/loadSize(op.recipe)*rows));
  }
  return `${goods}:${floor}:${stacked?Math.max(1,Math.ceil(stacked/room*6)):0}`;
}
