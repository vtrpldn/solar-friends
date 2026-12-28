// Small walks residents make for the everyday places: fetching the goats, stocking the honesty
// stall, setting up the swap table, bringing in what they grew on their own plot. One resident, one
// errand. Each kind lives with its own rules and offers `find`, `step`, `plan` and `label`.
import {goatErrand} from './goat-escapes.js';

export const ERRANDS={goats:goatErrand};
// Animals come first: they are fetched before other work and after hours too.
export const URGENT=['goats'];

export const carriesGoods=r=>!!r.errand?.goods?.length;
export function dropErrand(r){
 if(!r.errand||carriesGoods(r))return false;
 delete r.errand;
 return true;
}
/** Take up or go on with an errand. False when there is none for this resident. */
export function errandTurn(s,r,dt,api,kinds){
 if(!r.errand){
  if(r.cargo||r.energy<30||r.operation||r.stockRun)return false;
  for(const kind of kinds){
   const job=ERRANDS[kind].find(s,r,api);
   if(!job)continue;
   r.errand=job;
   r.job=null;r.workSpot=null;r.supplyGoal=null;r.linkJob=null;r.walk=[];r.target=null;
   api.begin(r);
   break;
  }
  if(!r.errand)return false;
 }
 const going=ERRANDS[r.errand.kind].step(s,r,r.errand,dt,api);
 if(!going){delete r.errand;r.cargo=false;r.target=null;r.action='idle';}
 else r.cargo=carriesGoods(r);
 return true;
}
/** What the resident would say about it (resident-task.js). */
export const errandPlan=(s,r)=>ERRANDS[r.errand.kind].plan(s,r.errand);
export const errandLabel=(s,job)=>ERRANDS[job.kind].label(s,job);

export function validErrands(s,materials){
 return s.people.every(r=>{
  const job=r.errand;
  if(job===undefined)return true;
  if(!job||!Object.hasOwn(ERRANDS,job.kind)||!s.projects.some(p=>p.id===job.site))return false;
  return job.goods===undefined||Array.isArray(job.goods)&&job.goods.length<=8&&job.goods.every(g=>validGoods(g,materials));
 });
}
export const validGoods=(g,materials)=>!!g&&Object.hasOwn(materials,g.id)&&Number.isInteger(g.n)&&g.n>0&&Array.isArray(g.lots)&&
 g.lots.every(l=>Number.isFinite(l?.expires)&&l.expires>=0&&l.n>0)&&(!g.lots.length||Math.abs(g.lots.reduce((n,l)=>n+l.n,0)-g.n)<1e-6);
