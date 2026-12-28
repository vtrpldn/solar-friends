import {passesOver} from './resident-control.js';
import {weathering} from './house-comfort.js';
import {practise} from './resident-decisions.js';
import {STARTING_BUDGETS} from './starting-budgets.js';
import { brl } from "./money.js";
import {ANIMAL_RATIONS,animalStep,ensureAnimalCare,canGraze,rationFor,herdOf,daysOfCare} from './animal-care.js';
import {projectMaterials} from './project-materials.js';
import {leaveGate,LATCH} from './goat-escapes.js';
import {projectExists,sitesWhere} from './wild-land.js';
import {activeTrips} from "./trip-state.js";
import {CROP_CARE,GAME_DAY} from './biological-production.js';
// Days between services. Roofs follow the yearly check in Brazilian home maintenance plans and panels
// the five to six months between cleanings found in Brazilian studies; the rest are engineering
// assumptions. Sources: docs/economy-power.md.
export const INTERVALS={home:365,shed:365,warehouse:365,kitchen:120,workshop:120,
 'water-pump':180,well:180,'groundwater-well':365,solar_farm:180,hydro:60,greenhouse:180};
// When residents step in. Early service keeps output high; waiting saves supplies until a neglected
// building needs an overhaul, which takes twice the work and extra parts.
export const SERVICE_RULES=Object.freeze({85:'Early · keep output high',70:'Routine',45:'Late · save supplies'});
export const OVERHAUL_BELOW=40,BREAKS_BELOW=15;
const validRule=n=>n===undefined||Object.hasOwn(SERVICE_RULES,n);
export const serviceRule=(s,p)=>p.serviceAt??s.upkeep?.serviceAt??70;
export function setServiceRule(s,p,rule){
 if(rule===null){if(p)delete p.serviceAt;return !!p;}
 if(!Object.hasOwn(SERVICE_RULES,rule))return false;
 (p||upkeep(s)).serviceAt=Number(rule);return true;
}
const OVERHAUL_PARTS={'water-pump':'plumbing',well:'plumbing','groundwater-well':'plumbing',solar_farm:'electrical',hydro:'electrical',kitchen:'electrical',workshop:'electrical'};
export const overhaulParts=kind=>({tools:1,hardware:2,[OVERHAUL_PARTS[kind]||'roofing']:1});
const compostDose=crop=>Math.ceil(crop.area*.25);
const cropByKind = new Map();
for (const crop of Object.values(CROP_CARE)) {
 if (!cropByKind.has(crop.kind)) cropByKind.set(crop.kind, crop);
}
const REPLACEMENT_YEARS={'water-pump':10,well:10,solar_farm:25,home:20,shed:20,warehouse:20,kitchen:20};
// Taking off and laying a clay tile roof: SINAPI 97647 (0.156 h/m²) plus 94201 (0.698 h/m²).
const ROOF_HOURS_PER_M2=.85,HOUR=GAME_DAY/24;
// Person-hours to swap worn equipment, or to strip and relay a roof of the building's size.
function replacementHours(d,parts){
 if(parts.panels)return 2+parts.panels;
 if(parts.pumps)return 4;
 const m2=d.construction?.roofArea??(d.size?d.size[0]*d.size[1]*4:0);
 return Math.max(4,Math.ceil(m2*ROOF_HOURS_PER_M2));
}
// Jobs saved before replacements had their own times.
const OLD_REPLACEMENT_HOURS=13.5;
const replacementWork=job=>(job.replacementHours??OLD_REPLACEMENT_HOURS)*HOUR;
// Kinds upkeepStep has anything to do for; a battery or a solar upgrade is checked per building.
const upkeepKinds=new Map();
const upkeepKind=kind=>{
 let known=upkeepKinds.get(kind);
 if(known===undefined)upkeepKinds.set(kind,known=!!(INTERVALS[kind]||REPLACEMENT_YEARS[kind]||cropByKind.has(kind)||ANIMAL_RATIONS[kind]));
 return known;
};
// Loose natural resources and plain structures need no upkeep at all. Only a home can gain solar
// panels later, and homes are always on the list.
const needsUpkeep=(d,p)=>upkeepKind(d?.kind)||p.solarUpgrade||(p.billOfMaterials||d?.materials)?.batteries>0;
const isCarport=d=>d?.kind==='carport';
export const keepsAnimals=d=>!!ANIMAL_RATIONS[d?.kind];
export const ANIMAL_CARE=ANIMAL_RATIONS;
export function upkeep(s){return s.upkeep??={version:1,automatic:true,dailyBudget:100,restockBudget:STARTING_BUDGETS.restock,day:-1,used:0,vehicles:[{condition:100,km:0},{condition:100,km:0}],jobs:[]};}
export function animalCareError(s,p,kind){
 if(s.mode==='sandbox')return 'Animal supplies are unlimited in sandbox.';
 const care=ANIMAL_CARE[kind];
 if(!p||p.removal||!care||s.infrastructure?.nodes[p.id]?.kind!==kind||
    (p.key==='goat-pasture-empty'&&!p.stocked))return 'Choose a completed site with animals.';
 if(s.upkeep?.jobs.some(j=>j.target===p.id&&j.care&&!j.done))return 'Care already queued.';
 // At most two whole rations fit. Residents always bring one full ration.
 const a=p.animalCare,ration=rationFor(p,kind);
 if(a&&(a.feed>ration.fodder||a.water>ration.water))return 'No room for another full ration yet.';
 return '';
}
// Care usually starts six hours before the troughs empty. From 17:00,
// make a round for pens that would fall due before residents are up again,
// so forage and water can still be fetched in daylight.
function needsRation(s,p){
 const hoursLeft=(p.careUntil-s.time)*24/GAME_DAY;
 if(hoursLeft<=6)return true;
 const hour=(9+s.time*24/GAME_DAY)%24;
 return hour>=17 && hour+hoursLeft<=24+8+6;
}
export function queueAnimalCare(s,p,kind){
 const message=animalCareError(s,p,kind);
 if(message)return message;
 ensureAnimalCare(s,p,kind);
 const job={target:p.id,care:kind,work:0,partsPaid:false,done:false};
 if(herdOf(p)>1)job.herd=herdOf(p);
 if(kind==='goat_pasture')job.graze=canGraze(p);
 upkeep(s).jobs.push(job);
 return '';
}
// A manual request can take over a paused routine repair, keeping paid
// parts and work. Replacements have different bills and remain separate.
export function pausedRepair(s,p){
  if(s.upkeep?.automatic!==false)return;
  return s.upkeep.jobs.find(j=>j.target===p.id&&!j.done&&!j.requested&&
    !j.care&&!j.soil&&!j.battery&&!j.replacementParts);
}
export function requestService(s,p,defs){
  if(s.mode==='sandbox'||s.stage!=='playing'||!p||p.removal||!INTERVALS[defs[p.key].kind]||p.work<defs[p.key].work)
    return 'Service is unavailable here.';
  if(assetCondition(p)>=100)return 'Already in full working order.';
  const u=upkeep(s);
  const paused=pausedRepair(s,p);
  if(paused){
    paused.requested=true;
    return '';
  }
  if(u.jobs.some(j=>j.target===p.id&&!j.done))return 'Service already scheduled.';
  u.jobs.push({target:p.id,work:0,partsPaid:false,done:false,requested:true});
  return '';
}
export function assetCondition(p){return p.condition??100;}
// Output of pumps, generators and machines: 90% when routine service falls due, a little over
// a third when badly worn, then nothing once it breaks down. Panels have no moving parts: they only
// get dirty, and even after years without cleaning they give about half their output.
export function serviceFactor(p,kind){
 const c=assetCondition(p);
 if(kind==='solar_farm'&&c<70)return .55+c/70*.35;
 return c>=95?1:c>=70?1-(95-c)/250:c>=BREAKS_BELOW?.35+(c-BREAKS_BELOW)/(70-BREAKS_BELOW)*.55:0;
}
// Carmakers ask for a service every 12 months even when a car is hardly driven. Engineering
// assumption: sun and rain on tyres, wipers and paint bring that forward to 9 months in the open.
export const VEHICLE_WEATHER_DAYS={open:270,sheltered:365};
// Half the usual 10,000 km: dirt roads and short trips count as severe use.
const VEHICLE_SERVICE_KM=5000;
export function carsSheltered(s,defs){return sitesWhere(s,defs,isCarport).some(p=>isCarport(defs[p.key])&&!p.removal&&p.work>=defs[p.key].work);}
export function recordVehicleDistance(s,index,km){const v=upkeep(s).vehicles[index];v.km+=km;v.condition=Math.max(0,v.condition-km*30/VEHICLE_SERVICE_KM);}
export function upkeepStep(s, defs, dt, refreshAsset) {
 if(s.mode==='sandbox')return;const u=upkeep(s),day=Math.floor((540+s.time*.45)/1440);
 if(u.day!==day){u.day=day;u.used=0;u.restockSpent=0;}
 for(const p of sitesWhere(s,defs,needsUpkeep)){const d=defs[p.key];if(p.removal||p.work<d.work)continue;
  const shell=p.localDesign&&d.kind==='home'?p.billOfMaterials:null;
  const interval=INTERVALS[d.kind]/weathering(shell,s.rain);
  if(REPLACEMENT_YEARS[d.kind]){
   p.assetAgeDays=(p.assetAgeDays||0)+dt/GAME_DAY;
   if(u.automatic&&p.assetAgeDays>=REPLACEMENT_YEARS[d.kind]*365&&!u.jobs.some(j=>j.target===p.id&&!j.done)){
    const bill=projectMaterials(p,defs),parts=d.kind==='solar_farm'?{panels:bill.panels||1,electrical:1}:['well','water-pump'].includes(d.kind)?{pumps:1,plumbing:1}:Object.fromEntries(['tiles','roofing','wood','hardware','thatch','seasoned','beams','plaster'].filter(id=>bill[id]).map(id=>[id,id==='wood'?Math.ceil(bill[id]*.25):bill[id]]));
    u.jobs.push({target:p.id,replacementParts:parts,replacementHours:replacementHours(d,parts),work:0,partsPaid:false,done:false});
   }
  }
  const agingBattery = (projectMaterials(p, defs)?.batteries || 0) > 0 || p.solarUpgrade;
  if(agingBattery){
    p.batteryAgeDays=(p.batteryAgeDays||0)+dt/GAME_DAY;
    if(u.automatic&&p.batteryAgeDays>=8*365&&!u.jobs.some(j=>j.target===p.id&&!j.done))u.jobs.push({target:p.id,battery:true,work:0,partsPaid:false,done:false});
  }
  const crop=cropByKind.get(d.kind);
  if(crop&&!p.cultivation&&(p.soilFertility??1)<.7&&!u.jobs.some(j=>j.target===p.id&&!j.done))u.jobs.push({target:p.id,soil:true,compost:compostDose(crop),work:0,partsPaid:false,done:false});
  const care=ANIMAL_CARE[d.kind];
  if(care&&(p.key!=='goat-pasture-empty'||p.stocked)){
    // Goats that got out feed themselves on whatever they find (goat-escapes.js).
    if(!p.strays)animalStep(s,p,d.kind,dt);
    const job=u.jobs.find(j=>j.target===p.id&&j.care&&!j.done);
    // Grass can recover while the resident waits for supplies.
    if(job&&!job.partsPaid){
      if(d.kind==='goat_pasture')job.graze=canGraze(p);
      if(herdOf(p)>1)job.herd=herdOf(p);
      else delete job.herd;
    }
    if(!job&&needsRation(s,p))queueAnimalCare(s,p,d.kind);
  }
  if(interval){
   p.condition=Math.max(0,assetCondition(p)-dt/GAME_DAY*30/interval);
   if(u.automatic&&p.condition<serviceRule(s,p)&&!u.jobs.some(j=>j.target===p.id&&!j.done))u.jobs.push({target:p.id,work:0,partsPaid:false,done:false});
  }
  if(interval&&p.condition<OVERHAUL_BELOW){
   const job=u.jobs.find(j=>j.target===p.id&&!j.done&&!j.partsPaid&&!j.overhaul&&!j.care&&!j.soil&&!j.battery&&!j.replacementParts);
   if(job)job.overhaul=overhaulParts(d.kind);
  }
  if(interval || agingBattery) refreshAsset?.(p);
 }
 const weatherDays=VEHICLE_WEATHER_DAYS[carsSheltered(s,defs)?'sheltered':'open'];
 for(const v of u.vehicles)v.condition=Math.max(0,v.condition-dt/GAME_DAY*30/weatherDays);
 for(let i=0;i<2;i++)if(u.automatic&&u.vehicles[i].condition<70&&!u.jobs.some(j=>j.vehicle===i&&!j.done))u.jobs.push({vehicle:i,work:0,partsPaid:false,done:false});
 if(u.jobs.length)u.jobs=u.jobs.filter(j=>!j.done&&(j.vehicle!==undefined||projectExists(s,defs,j.target)));
}
// The ration a job brings, for the herd it was queued to feed.
export function careSupplies(job){
 const care=ANIMAL_CARE[job.care],n=job.herd??1;
 return {fodder:care.fodder*n,water:care.water*n,work:care.work};
}
export function serviceParts(job){
 if(job.care)return {fodder:careSupplies(job).fodder-(job.graze?1:0)};
 return job.replacementParts||job.overhaul||(job.soil?{compost:job.compost}:job.battery?{batteries:1,electrical:1}:{tools:1,hardware:1});
}
export const serviceCost=(parts,materials)=>Object.entries(parts).reduce((n,[id,q])=>n+q*materials[id].price/materials[id].quantity,0);
export function performUpkeep(s,r,dt,go,changeMaterial,materials,carDoor,useWater,workSpot,careOnly=false,serviceShelf){
 const u=upkeep(s);if(r.cargo||r.removalJob||r.outsideWork||(r.operation&&r.action!=='service'))return false;
 const ready=j=>{
  if(passesOver(r,j))return false;
  if(careOnly&&!j.care)return false;
  if(!j.care&&s.people.some(other=>other!==r&&other.action==='service'))return false;
  const node=s.infrastructure?.nodes[j.target];
  if(j.care&&!j.waterPaid&&node&&node.water[0]+1e-8<careSupplies(j).water){
   j.status='Waiting for animal drinking water';return false;
  }
  if(j.done||!(u.automatic||j.requested||j.care||j.soil)||(j.person&&j.person!==r.id&&s.people.some(p=>p.id===j.person&&(p.action==='service'||(p.action==='collect'&&!p.operation&&!p.job&&!p.stockRun))))||(j.vehicle!==undefined&&activeTrips(s).some(t=>t.vehicle===j.vehicle)))return false;
  if(j.partsPaid)return true;
  const care=ANIMAL_CARE[j.care],parts=serviceParts(j);
  if(!care&&!j.soil&&serviceCost(parts,materials)>u.dailyBudget){
   j.status='Needs a daily materials allowance of '+brl(serviceCost(parts,materials));return false;
  }
  const unavailable=Object.entries(parts).some(([id,n])=>(id==='wood'?s.wood:(s.materials[id]||0))<n);
  if(unavailable||(!care&&!j.soil&&u.used+serviceCost(parts,materials)>u.dailyBudget)){
   j.status=care?'Needs animal fodder':j.soil?'Needs mature compost for soil care':j.replacementParts?'Needs replacement equipment or roof materials, or a higher service budget':j.battery?'Needs a replacement battery, electrical supplies or a higher service budget':'Needs tools, fasteners or a higher daily service budget';
   return false;
  }
  return true;
 };
 // Check building access before claiming parts. Even a paid job can lose
 // its approach while a resident is away, so let later repairs proceed.
 let position;
 const job=u.jobs.find(j=>{
  if(!ready(j))return false;
  if(j.vehicle!==undefined||j.care||j.soil||!workSpot)return true;
  const site=s.projects.find(p=>p.id===j.target);
  if(!site)return true;
  position=workSpot(s,r,site);
  if(position)return true;
  j.status='No accessible service position';
  if(j.person===r.id)delete j.person;
  return false;
 });
 if(!job)return false;
 const p=job.vehicle===undefined?s.projects.find(p=>p.id===job.target):null;
 if(job.vehicle===undefined&&!p){job.done=true;return false;}
 const care=job.care&&careSupplies(job);
 // Reserve the errand on departure. Only a resident still collecting for
 // upkeep or servicing the site holds the claim through the next turn.
 if(job.person!==r.id){
  for(const other of u.jobs)if(other.person===r.id)delete other.person;
  job.person=r.id;
 }
 r.job=null;r.workSpot=null;r.supplyGoal=null;r.linkJob=null;
 if(!job.partsPaid){
  const parts=serviceParts(job);
  const source=serviceShelf?.(s,r,parts)||{point:s.stock};
  if(!go(s,r,source.point)){
   job.status=care?'Collecting fodder':'Collecting service supplies';
   r.action='collect';return true;
  }
  for(const [id,n]of Object.entries(parts)){
   changeMaterial(s,id,-n,undefined,care?'animal care':'maintenance',source);
  }
  if(!care&&!job.soil)u.used+=serviceCost(parts,materials);
  job.status=care?'Carrying fodder':'Carrying service supplies';
  job.partsPaid=true;
 }
 r.operation=null;r.action='service';
 const target=p?(position||(workSpot?workSpot(s,r,p):{x:p.x-1,z:p.z})):carDoor(job.vehicle);
 if(!target){job.status="No accessible service position";r.action="idle";return false;}
 if(!go(s,r,target))return true;
 if(care&&!job.waterPaid){if(!useWater(s,p.id,care.water,false)){job.status='Waiting for animal drinking water';return true;}job.waterPaid=true;}
 job.status=care?'Feeding and caring for animals':job.soil?'Spreading compost over the planting area':job.replacementParts?'Replacing worn equipment or roof materials':job.battery?'Replacing the battery':job.overhaul?'Overhauling a neglected building':'Resident servicing equipment';job.work+=dt*practise(s,r,care?'animals':job.soil?'farming':'utilities',dt);r.work+=dt;r.energy=Math.max(0,r.energy-dt*.012);
 if(job.work>=(care?.work||(job.replacementParts?replacementWork(job):job.soil?60:job.battery?360:job.overhaul?480:240))){
  if(care){
   const a=ensureAnimalCare(s,p,job.care);
   if(job.graze)a.grassKg-=1;
   a.feed+=care.fodder;
   a.water+=care.water;
   p.careUntil=s.time+daysOfCare(p,job.care)*GAME_DAY;
   if(job.care==='goat_pasture'&&leaveGate(s,p,r)==='fit'){
    for(const [id,n]of Object.entries(LATCH))changeMaterial(s,id,-n,undefined,'maintenance');
    p.latch=true;delete p.gateOpen;
   }
  }else if(job.soil)p.soilFertility=Math.min(1,(p.soilFertility??1)+.3);
  else if(job.replacementParts){p.assetAgeDays=0;p.condition=100;}
  else if(job.battery)p.batteryAgeDays=0;
  else if(p)p.condition=100;
  else u.vehicles[job.vehicle].condition=100;
  job.done=true;r.action='idle';
 }
 return true;
}
export function upkeepText(s){const u=upkeep(s);return `${u.jobs.length} service jobs · ${brl(u.used)} / ${brl(u.dailyBudget)} daily materials allowance. Routine service uses one tool pack, one fastener pack and 108 resident-minutes. Below 40% condition a building needs an overhaul with more parts and twice the work. Battery replacement uses a battery unit, one electrical pack and 162 resident-minutes; capacity falls to 80% over eight years. Pumps are replaced after 10 years, roofs after 20 and panels after 25; these use the actual replacement parts. Swapping a pump takes 4 resident-hours and relaying a roof just under one per square metre. Supplies must already be in stores. ${u.jobs.some(j=>j.status?.startsWith('Needs'))?'Service is waiting for materials or budget.':''}`;}
function validCareJobs(s,jobs){
 const reserved=new Set();
 for(const j of jobs){
  if(!j.care){if(j.graze!==undefined||j.herd!==undefined)return false;continue;}
  if(j.vehicle!==undefined||j.soil||j.battery||j.replacementParts)return false;
  const p=s.projects.find(p=>p.id===j.target);
  if(j.herd!==undefined&&j.herd!==2)return false;
  if(!p?.animalCare||j.care!==(p.key==='goat-pasture-empty'&&p.stocked?'goat_pasture':p.key))return false;
  if(j.waterPaid!==undefined&&(typeof j.waterPaid!=='boolean'||(j.waterPaid&&!j.partsPaid)))return false;
  if((j.done||j.work>0)&&!j.waterPaid)return false;
  if(j.care==='goat_pasture'){
   if(typeof j.graze!=='boolean'||(!j.partsPaid&&j.graze!==canGraze(p)))return false;
   if(j.graze&&!j.done&&!(p.animalCare?.grassKg>=1))return false;
  }else if(j.graze!==undefined)return false;
  if(j.done)continue;
  if(reserved.has(j.target))return false;
  reserved.add(j.target);
 }
 return true;
}
const validOverhaul=j=>!!j.overhaul&&!j.care&&!j.soil&&!j.battery&&!j.replacementParts&&Object.entries(j.overhaul).every(([id,n])=>['tools','hardware','plumbing','electrical','roofing'].includes(id)&&Number.isInteger(n)&&n>0&&n<=2);
export function validUpkeep(s){if(!validRule(s.upkeep?.serviceAt)||!s.projects.every(p=>validRule(p.serviceAt)))return false;
 if(!s.projects.every(p=>(p.assetAgeDays===undefined||(Number.isFinite(p.assetAgeDays)&&p.assetAgeDays>=0))&&(p.batteryAgeDays===undefined||(Number.isFinite(p.batteryAgeDays)&&p.batteryAgeDays>=0))&&(p.animalHealth===undefined||(Number.isFinite(p.animalHealth)&&p.animalHealth>=0&&p.animalHealth<=100))&&(p.careUntil===undefined||(Number.isFinite(p.careUntil)&&p.careUntil>=0))&&(p.condition===undefined||(Number.isFinite(p.condition)&&p.condition>=0&&p.condition<=100))))return false;
 const u=s.upkeep;if(u===undefined)return true;
 if(!Array.isArray(u?.jobs)||u.jobs.length>514||!validCareJobs(s,u.jobs))return false;
 return u?.version===1&&[u.restockBudget,u.restockSpent].every(n=>n===undefined||(Number.isFinite(n)&&n>=0&&n<=100000))&&typeof u.automatic==='boolean'&&Number.isFinite(u.dailyBudget)&&u.dailyBudget>=0&&u.dailyBudget<=100000&&Number.isFinite(u.used)&&u.used>=0&&Number.isInteger(u.day)&&Array.isArray(u.vehicles)&&u.vehicles.length===2&&u.vehicles.every(v=>Number.isFinite(v.condition)&&v.condition>=0&&v.condition<=100&&Number.isFinite(v.km)&&v.km>=0)&&Array.isArray(u.jobs)&&u.jobs.length<=514&&u.jobs.every(j=>(j.requested===undefined||j.requested===true)&&Number.isFinite(j.work)&&j.work>=0&&(j.replacementHours===undefined||(!!j.replacementParts&&Number.isFinite(j.replacementHours)&&j.replacementHours>0&&j.replacementHours<=1000))&&j.work<=(j.replacementParts?replacementWork(j)+1:j.overhaul?481:361)&&(j.overhaul===undefined||validOverhaul(j))&&(j.replacementParts===undefined||(j.replacementParts&&Object.entries(j.replacementParts).every(([id,n])=>['panels','electrical','pumps','plumbing','tiles','roofing','wood','hardware','thatch','seasoned','beams','plaster'].includes(id)&&Number.isInteger(n)&&n>0&&n<=100000)))&&typeof j.partsPaid==='boolean'&&typeof j.done==='boolean'&&(j.battery===undefined||typeof j.battery==='boolean')&&(j.soil===undefined||(j.soil===true&&Number.isInteger(j.compost)&&j.compost>0&&j.compost<=Math.max(...Object.values(CROP_CARE).map(compostDose))))&&(!j.care||!!ANIMAL_CARE[j.care])&&(j.vehicle===undefined?s.projects.some(p=>p.id===j.target):[0,1].includes(j.vehicle)))&&s.projects.every(p=>p.condition===undefined||(Number.isFinite(p.condition)&&p.condition>=0&&p.condition<=100));
}
