// Growing and shrinking a pen, hatching chicks and letting hens range.
// animal-care.js owns the daily needs; this module owns the player's choices.
import {animalAvailable,collectAnimal,ensureAnimalCare,herdOf,shelterGoats,raisingDays,daysToKids,HERD_SIZE} from './animal-care.js';
import {DAY} from './weather.js';

export const ANIMAL_STOCK={coop:'hens',goat_pasture:'goats'};
// About one egg in five fails to hatch, and half the chicks are cockerels.
export const CLUTCH=8;
// Hens fertilise fruit plantings whose centre is within 16 m of the coop.
export const RANGE_CELLS=8;
const FRUIT_KINDS=new Set(['quintal','orchard','grove','coffee']);
const SOIL_PER_HEN=.0033; // Fertility per hen and day, about one compost dressing a month for three hens.
const animals=kind=>kind==='coop'?'hens':'goats';

function penError(s,p,kind){
  if(s.mode==='sandbox')return 'Animal supplies are unlimited in sandbox.';
  if(!p||p.removal||!ANIMAL_STOCK[kind]||s.infrastructure?.nodes[p.id]?.kind!==kind||
     (p.key==='goat-pasture-empty'&&!p.stocked))return 'Choose a completed pen with animals.';
  return '';
}
// A ration already in someone's arms was measured for the present herd.
const rationOnItsWay=(s,p)=>s.upkeep?.jobs.some(j=>j.target===p.id&&j.care&&j.partsPaid&&!j.done);

export function growError(s,p,kind){
  const error=penError(s,p,kind);
  if(error)return error;
  const a=p.animalCare;
  if(herdOf(p)>1)return `The pen is full at ${HERD_SIZE[kind]*2} ${animals(kind)}.`;
  if(a?.brood)return 'Young '+animals(kind)+' are already on the way.';
  if(a?.joining)return `${HERD_SIZE[kind]} more ${animals(kind)} are on order.`;
  return '';
}
// `api.count` and `api.change` read and change village stock.
function moveIn(s,p,kind,api){
  const id=ANIMAL_STOCK[kind],n=HERD_SIZE[kind];
  if(api.count(s,id)<n)return false;
  api.change(s,id,-n);
  const a=ensureAnimalCare(s,p,kind);
  delete a.joining;
  delete a.clutch;
  a.herd=2;
  // A pair housed elsewhere before keeps its condition; the pen shows the average.
  const herd=kind==='goat_pasture'&&s.displacedGoats?.shift();
  const health=herd?Math.max(0,herd.health-15*(s.time-herd.at)/DAY):100;
  p.animalHealth=((p.animalHealth??100)+health)/2;
  return true;
}
// Animals in the stores move in at once. Otherwise the pen waits for an
// order, which `api.buy` places when nothing suitable is already coming.
export function growHerd(s,p,kind,api){
  const error=growError(s,p,kind);
  if(error)return error;
  if(moveIn(s,p,kind,api))return '';
  if(!api.incoming(s,ANIMAL_STOCK[kind])){
    const refused=api.buy(s,ANIMAL_STOCK[kind]);
    if(refused)return refused;
  }
  ensureAnimalCare(s,p,kind).joining=true;
  return '';
}
export function shrinkError(s,p,kind,room=Infinity){
  const error=penError(s,p,kind);
  if(error)return error;
  if(herdOf(p)<2)return 'A pen keeps at least '+HERD_SIZE[kind]+' '+animals(kind)+'.';
  if(rationOnItsWay(s,p))return 'Wait for the resident to finish this feeding.';
  if(room<HERD_SIZE[kind])return 'Make storage space before moving animals out.';
  return '';
}
export function shrinkHerd(s,p,kind,api){
  const error=shrinkError(s,p,kind,api.room(s));
  if(error)return error;
  delete p.animalCare.herd;
  if(kind==='goat_pasture')shelterGoats(s,p);
  api.change(s,ANIMAL_STOCK[kind],HERD_SIZE[kind]);
  return '';
}
export function hatchError(s,p){
  const error=penError(s,p,'coop')||growError(s,p,'coop');
  if(error)return error;
  if(p.animalCare?.clutch)return 'Already saving eggs for the hen.';
  if((p.animalHealth??100)<70)return 'The hens need at least 70% health to raise chicks.';
  return '';
}
// Residents leave the nest alone until it holds a clutch, then a hen sits.
export function hatchChicks(s,p){
  const error=hatchError(s,p);
  if(error)return error;
  ensureAnimalCare(s,p,'coop').clutch=true;
  return '';
}
// Kids stay with the herd instead of leaving for a neighbour's when weaned.
export function kidsError(s,p){
  const error=penError(s,p,'goat_pasture')||growError(s,p,'goat_pasture');
  if(error)return error;
  if((p.animalHealth??100)<70)return 'The goats need at least 70% health to raise kids.';
  return '';
}
export function raiseKids(s,p){
  const error=kidsError(s,p);
  if(error)return error;
  const a=ensureAnimalCare(s,p,'goat_pasture');
  a.brood={left:daysToKids(a)+raisingDays('goat_pasture')};
  return '';
}
export function cancelGrowth(p){
  const a=p.animalCare;
  if(!a?.joining&&!a?.clutch)return 'Nothing to cancel.';
  delete a.joining;
  delete a.clutch;
  return '';
}
function startBrooding(s,p){
  const a=p.animalCare;
  if(animalAvailable(p)<CLUTCH||s.operations?.some(o=>!o.done&&o.site===p.id&&o.recipe==='eggs'))return;
  collectAnimal(s,p,'eggs',CLUTCH);
  a.collected-=CLUTCH; // Kept under the hen, never carried to the stores.
  delete a.clutch;
  a.brood={left:raisingDays('coop')};
}
export function setRanging(s,p,enabled){
  const error=penError(s,p,'coop');
  if(error)return error;
  if(typeof enabled!=='boolean')return 'Choose ranging or the run.';
  const a=ensureAnimalCare(s,p,'coop');
  if(enabled)a.ranging=true;
  else delete a.ranging;
  return '';
}
export function fruitInRange(s,p,defs,sites=s.projects){
  return sites.filter(q=>q!==p&&!q.removal&&FRUIT_KINDS.has(defs[q.key]?.kind)&&q.work>=defs[q.key].work&&
    Math.hypot(q.x-p.x,q.z-p.z)<=RANGE_CELLS);
}
// Runs with the slow upkeep step; every change is proportional to dt.
export function herdStep(s,defs,dt,sites,api){
  if(s.mode==='sandbox')return;
  for(const p of sites){
    const a=p.animalCare;
    if(!a||p.removal)continue;
    const kind=defs[p.key].kind==='coop'?'coop':'goat_pasture';
    if(a.joining&&moveIn(s,p,kind,api))
      api.say(s,p,`${HERD_SIZE[kind]} ${animals(kind)} moved in. The herd now needs twice the feed and water.`);
    if(a.clutch)startBrooding(s,p);
    if(a.brood?.left===0){
      delete a.brood;
      a.herd=2;
      api.say(s,p,`${HERD_SIZE[kind]} young ${animals(kind)} are grown and have joined the herd. It now needs twice the feed and water.`);
    }
    if(a.ranging&&a.feed>0&&a.water>0)for(const q of fruitInRange(s,p,defs,sites))
      if(q.soilFertility<1)q.soilFertility=Math.min(1,q.soilFertility+SOIL_PER_HEN*HERD_SIZE.coop*herdOf(p)*dt/DAY);
  }
}
