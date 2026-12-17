import {DAY,rainfallRate} from './weather.js';
import {growthRate} from './biological-production.js';
export const ANIMAL_RATIONS={coop:{days:3,fodder:1,water:2,work:25,product:'eggs',dailyOutput:2,batch:6,shelfDays:7},goat_pasture:{days:1,fodder:3,water:16,work:35,product:'milk',dailyOutput:4,batch:4,shelfDays:1}};
// Game estimates per occupied pen. Grass is measured in kg of dry feed
// equivalent, manure in kg recoverable for compost after ordinary losses.
export const PASTURE_CAPACITY=4, MANURE_CAPACITY=12;
export const MANURE_PER_DAY={goat_pasture:1,coop:.2};
// A whole kilogram should become available on the same day at both tick rates.
const stableKg=kg=>Math.abs(kg-Math.round(kg))<1e-9?Math.round(kg):kg;

export function canGraze(p){
 const a=p.animalCare;
 return !!a?.grazing && a.grassKg>=1;
}

// The small paddock is rain-fed. Excluding the goats lets the grass
// recover twice as fast. Both modes slow down in dry soil and dry seasons.
function grassRate(s,grazing,moisture){
 return (grazing ? .2 : .4)*growthRate(s,'vegetables')*Math.max(0,Math.min(1,moisture/.4));
}
function growPasture(s,p,days){
 const a=p.animalCare;
 const moisture=p.soilMoisture??.75;
 const change=(rainfallRate(s)*24-2.4)*days/16;
 p.soilMoisture=Math.max(0,Math.min(1,moisture+change));
 if(a.grassKg<PASTURE_CAPACITY){
  const grown=days*grassRate(s,a.grazing,moisture+change/2);
  a.grassKg=Math.min(PASTURE_CAPACITY,stableKg(a.grassKg+grown));
 }
}
export function pastureStatus(s,p){
 const grazing=!!p.animalCare?.grazing,grassKg=p.animalCare?.grassKg??PASTURE_CAPACITY;
 const reserved=s.upkeep?.jobs.find(j=>j.target===p.id&&j.care&&!j.done&&j.partsPaid);
 const supplement=reserved?reserved.graze:canGraze(p);
 return {grazing,grassKg,capacityKg:PASTURE_CAPACITY,
  growthKgPerDay:grassKg>=PASTURE_CAPACITY?0:grassRate(s,grazing,p.soilMoisture??.75),
  fodderKg:ANIMAL_RATIONS.goat_pasture.fodder-(supplement?1:0)};
}
export function setGrazing(s,p,enabled){
 if(s.mode==='sandbox')return 'Animal supplies are unlimited in sandbox.';
 if(!p||p.removal||s.infrastructure?.nodes[p.id]?.kind!=='goat_pasture'||
    (p.key==='goat-pasture-empty'&&!p.stocked))return 'Choose a completed pen with goats.';
 if(typeof enabled!=='boolean')return 'Choose grazing or stored feed.';
 const a=ensureAnimalCare(s,p,'goat_pasture');
 a.grazing=enabled;
 // The resident must complete the ration they already picked up.
 const job=s.upkeep?.jobs.find(j=>j.target===p.id&&j.care&&!j.done&&!j.partsPaid);
 if(job)job.graze=canGraze(p);
 return '';
}

// Stock is counted in heads but goats travel in pairs. Preserve the
// condition of each displaced pair and account for time without care.
export function shelterGoats(s,p){
 (s.displacedGoats??=[]).push({health:p.animalHealth??100,at:s.time});
}
export function rehouseGoats(s,p){
 const herd=s.displacedGoats?.shift();
 if(herd)p.animalHealth=Math.max(0,herd.health-15*(s.time-herd.at)/DAY);
}
export function ensureAnimalCare(s,p,kind){
 const ration=ANIMAL_RATIONS[kind];if(!ration||p.key==='goat-pasture-empty'&&!p.stocked)return null;
 if(p.animalCare)return p.animalCare;
 const days=Math.max(0,Math.min(ration.days,((p.careUntil||0)-s.time)/DAY));
 const a=p.animalCare={version:1,feed:days*ration.fodder/ration.days,water:days*ration.water/ration.days,pending:0,lots:[],produced:0,spoiled:0,collected:0,manureKg:0};
 if(kind==='goat_pasture'){a.grazing=false;a.grassKg=PASTURE_CAPACITY;}
 // Convert only uncollected old batches. Cargo already returning remains owned by its job.
 for(const op of s.operations||[])if(!op.done&&op.site===p.id&&op.recipe===ration.product&&op.phase!=='return'){
  const progress=op.phase==='growing'?1-(op.growthRemaining||0)/(ration.days*DAY):op.ripeAt!==undefined?1:0;
  a.pending+=ration.batch*Math.max(0,Math.min(1,progress));a.produced=a.pending;
  if(op.phase==='growing')op.phase='process';
  delete op.growthRemaining;delete op.ripeAt;delete op.planted;
 }
 return a;
}
export function animalStep(s,p,kind,dt){
 const r=ANIMAL_RATIONS[kind],a=ensureAnimalCare(s,p,kind);if(!a)return;
 const days=dt/DAY,feedRate=r.fodder/r.days,waterRate=r.water/r.days;
 const fedDays=Math.min(days,a.feed/feedRate,a.water/waterRate),oldHealth=p.animalHealth??100;
 if(kind==='goat_pasture')growPasture(s,p,days);
 a.manureKg=Math.min(MANURE_CAPACITY,stableKg((a.manureKg??0)+fedDays*MANURE_PER_DAY[kind]));
 a.feed=Math.max(0,a.feed-days*feedRate);a.water=Math.max(0,a.water-days*waterRate);
 const healthy=Math.min(100,oldHealth+5*fedDays);
 p.animalHealth=Math.max(0,healthy-15*(days-fedDays));
 const generated=r.dailyOutput*fedDays*(oldHealth+healthy)/200;
 a.pending+=generated;a.produced+=generated;
 const good=a.lots.filter(l=>l.expires>s.time);a.spoiled+=a.lots.filter(l=>l.expires<=s.time).reduce((n,l)=>n+l.n,0);a.lots=good;
 const whole=Math.floor(a.pending+1e-9),room=Math.max(0,r.batch*2-a.lots.reduce((n,l)=>n+l.n,0));
 const stored=Math.min(whole,room);a.pending=Math.max(0,a.pending-whole);a.spoiled+=whole-stored;
 if(stored){const expires=s.time+r.shelfDays*DAY,last=a.lots.at(-1);if(last&&expires-last.expires<DAY/24)last.n+=stored;else a.lots.push({n:stored,expires});}
 p.careUntil=s.time+Math.min(a.feed/feedRate,a.water/waterRate)*DAY;
}
export function animalAvailable(p){return p.animalCare?.lots.reduce((n,l)=>n+l.n,0)||0;}
// Says whether an empty nest or udder is ordinary waiting or a missed ration.
export function animalWaitText(p,product){
 const a=p.animalCare,short=[a&&a.feed<=0&&'feed',a&&a.water<=0&&'drinking water'].filter(Boolean);
 return short.length?`No ${product} today: the animals are out of ${short.join(' and ')}`:`Fed and watered; the next ${product} are not ready to collect yet`;
}
export function collectAnimal(s,p,recipe,limit){
 const a=p.animalCare;if(!a)return null;let left=Math.min(limit,Math.floor(animalAvailable(p))),quantity=left,lots=[];
 for(const l of a.lots){const n=Math.min(left,l.n);if(n){lots.push({...l,n});l.n-=n;left-=n;}}
 a.lots=a.lots.filter(l=>l.n>0);a.collected+=quantity;return {output:{[recipe]:quantity},lots};
}
export function animalCareText(p){const a=p.animalCare;return a?`Health ${Math.round(p.animalHealth??100)}% · feed ${a.feed.toFixed(2)} kg · drinking water ${a.water.toFixed(1)} L · ${animalAvailable(p)} ready to collect. Health recovers gradually with daily care.`:'';}
export function validAnimalCare(s,defs){
 if(s.displacedGoats!==undefined&&(!Array.isArray(s.displacedGoats)||!s.displacedGoats.every(h=>Number.isFinite(h?.health)&&h.health>=0&&h.health<=100&&Number.isFinite(h.at)&&h.at>=0&&h.at<=s.time)))return false;
 return s.projects.every(p=>{
  const a=p.animalCare;
  if(a===undefined)return true;
  const kind=defs?.[p.key]?.kind||p.key,r=ANIMAL_RATIONS[kind];
  if(!r||a?.version!==1||(p.key==='goat-pasture-empty'&&!p.stocked))return false;
  if(kind==='goat_pasture'){
   if(typeof a.grazing!=='boolean'||!Number.isFinite(a.grassKg)||a.grassKg<0||a.grassKg>PASTURE_CAPACITY)return false;
  }else if(a.grazing!==undefined||a.grassKg!==undefined)return false;
  return ['feed','water','pending','produced','spoiled','collected','manureKg'].every(k=>Number.isFinite(a[k])&&a[k]>=0)&&
   a.manureKg<=MANURE_CAPACITY&&a.feed<=r.fodder*2&&a.water<=r.water*2&&a.pending<=r.batch&&
   Array.isArray(a.lots)&&a.lots.length<=400&&a.lots.every(l=>Number.isInteger(l.n)&&l.n>0&&l.n<=r.batch*2&&
    Number.isFinite(l.expires)&&l.expires>=0&&l.expires<=s.time+r.shelfDays*DAY+1)&&animalAvailable(p)<=r.batch*2;
 });
}
