// The everyday places together, so simulation.js, removal and the map ask one module.
import {isStall,stallStep,holdForStalls,validStall,STALL} from './honesty-stall.js';
import {isSwap,swapStep,holdForSwaps,validSwap,SWAP} from './swap-corner.js';
import {validLabels,isFridge,labelsOn,FRIDGE} from './shared-fridge.js';
import {isPlots,plotsStep,freePlots,validPlots,PLOTS} from './own-plots.js';
import {herbStep,HERB_BED,HERBS_READY,CARE_ROOM} from './health.js';
import {sitesWhere} from './wild-land.js';
import {countPortions} from './food-storage.js';

export const EVERYDAY=[STALL,SWAP,FRIDGE,PLOTS,CARE_ROOM,HERB_BED];
const isHerbs=def=>def?.kind===HERB_BED;
// sitesWhere may hand over every project, so the kind is asked about again.
const finished=(s,defs,test)=>sitesWhere(s,defs,test).filter(p=>test(defs[p.key])&&p.work>=defs[p.key].work);

export function everydayStep(s,defs,dt,api){
 const stalls=finished(s,defs,isStall),corners=finished(s,defs,isSwap),plots=finished(s,defs,isPlots),herbs=finished(s,defs,isHerbs);
 if(herbs.length)herbStep(s,herbs,dt);
 if(stalls.length)stallStep(s,stalls,dt,api.materials);
 if(corners.length)swapStep(s,corners,api);
 if(plots.length){freePlots(s,plots);plotsStep(s,plots,dt);}
}
/** Set aside what goes to the swap table and the stall before the rest is packed for market. */
export function holdForNeighbours(s,defs,excess,api){
 holdForSwaps(s,finished(s,defs,isSwap),excess,api);
 holdForStalls(s,finished(s,defs,isStall),excess,api);
}
/** A place that is taken down gives back what stood on it, and nobody keeps walking there. */
export function clearPlace(s,p,api){
 for(const g of [...p.stall?.goods||[],...p.swap?.goods||[]])api.change(s,g.id,g.n,g.lots,'brought back');
 if(p.stall?.box)api.earn(p.stall.box);
 for(const r of s.people){
  if(r.errand?.site!==p.id||r.errand.kind==='care')continue;
  for(const g of r.errand.goods||[])api.change(s,g.id,g.n,g.lots,'brought back');
  delete r.errand;r.cargo=false;r.action='idle';r.walk=[];r.target=null;
 }
 delete p.stall;delete p.swap;delete p.labels;delete p.plots;delete p.herbs;
}
export const validEveryday=(s,materials)=>s.projects.every(p=>validStall(p,materials)&&validSwap(p,materials)&&validLabels(p)&&validPlots(p));
/** What can be seen from outside, as text the model builder reads. Changes only when the look does. */
export function everydaySignature(p,s){
 const steps=goods=>goods.map(g=>`${g.id}*${Math.min(4,Math.ceil(g.n/2))}`).join(',');
 if(p.key===STALL)return `goods:${steps(p.stall?.goods||[])}:${p.stall?.closed?'closed':'open'}`;
 if(p.key===SWAP)return `goods:${steps(p.swap?.goods||[])}`;
 if(p.key===FRIDGE)return `food:${Math.min(4,Math.ceil(countPortions(p.stores||{})/4))}:${labelsOn(s,p).length}`;
 if(p.key===HERB_BED)return `herbs:${!p.herbs?0:p.herbs.sprigs>=1?3:1+Math.floor(p.herbs.age/HERBS_READY*1.99)}`;
 if(p.key===PLOTS)return `beds:${Array.from({length:4},(_,i)=>{const b=p.plots?.[i];return !b?'grass':b.stage==='empty'?'bare':`${b.crop}/${b.stage==='ready'?4:1+Math.floor(b.growth*3)}/${b.weeds>.5?1:0}`;}).join(',')}`;
}
