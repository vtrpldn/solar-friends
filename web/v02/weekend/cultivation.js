import {tendedProjects} from './wild-land.js';
import {calendar,rainfallRate} from './weather.js';
import {cropStress,validCropStress} from './crop-stress.js';
import {materialMass} from './material-measures.js';
import {GAME_DAY,growthRate} from './biological-production.js';
import {CROPS,SEED_IDS} from './crops.js';
import {MAX_NATURE_YIELD,bedBonus} from './nature-benefits.js';
import {loadedRecipe} from './batch-loads.js';
import {FITTINGS,FIT_ACTIONS,fitError,fitSpec,finishFitting,waterFactor,supportFactor,MAX_SUPPORT,plantOnTrellis,validFittings} from './field-fittings.js';
export {CROPS};
// Most that pollinators and pest control together can add to any crop.
const MAX_BONUS=Math.max(...Object.keys(CROPS).map(MAX_NATURE_YIELD));
const bedCondition=b=>Math.min(1,b.moisture/.4)*(.3+.7*b.fertility)*(1/(1+Math.max(0,b.density-1)));
const bedSeason=(p,crop,season)=>p.key==='greenhouse'?1:Math.max(crop.season||0,season);
// Straight-line forecast for a growing bed. Weather and soil may change.
export function daysToHarvest(s,p,b){
 const crop=CROPS[b.crop],rate=bedCondition(b)*bedSeason(p,crop,growthRate(s,'vegetables'));
 return rate>0?(1-b.growth)*crop.days/rate:Infinity;
}
// Use the same timing and yield calculation for settlement, care and inspection.
// Sandbox replants are available for manual picking immediately. Start
// field losses only when their scheduled harvest comes due.
export const harvestWindowStart=b=>b.sandboxHarvestAt??b.ripeAt;
export const sandboxPickAt=b=>b.sandboxHarvestAt??b.ripeAt+GAME_DAY/4;
export function harvestFactor(b,time){
 const crop=CROPS[b.crop];
 return b.stage==='harvestable'?Math.max(0,1-Math.max(0,(time-harvestWindowStart(b))/GAME_DAY-crop.window)/crop.window):1;
}
export const harvestExpired=(b,time)=>b.stage==='harvestable'&&harvestFactor(b,time)===0;
export const harvestYield=(b,time)=>Math.floor(edibleYield(b,time));
function edibleYield(b,time){
 const health=b.stage==='failed'?0:Math.min(b.elapsed?Math.max(0,1-b.stress/b.elapsed):1,1-(b.droughtDamage||0));
 return b.w*b.d*CROPS[b.crop].yieldKg*supportFactor(b)*Math.min(b.density,1.2)/(1+Math.max(0,b.density-1)*1.5)*health*harvestFactor(b,time)*(1+(b.pollination||0))*(b.browsed?.92:1)*(1-(b.stormDamage||0))*(1-(b.grazed||0));
}
// Per-site switch for seed and compost orders. Unset follows the village Auto-buy setting.
export const farmAutoBuy=(s,p)=>p?.autoBuyInputs??s.autoBuy!==false;
// A plan applies to the next harvest. It never rewrites an active job or its inputs.
const cropId=id=>typeof id==='string'&&Object.hasOwn(CROPS,id);
export const cropPlan=b=>b.rotation&&b.rotation!==b.crop?b.rotation:'repeat';
export const restingBed=b=>b.rotation==='rest'&&b.stage==='harvested';
export function setCropPlan(b,plan){
 if(plan!=='repeat'&&plan!=='rest'&&!cropId(plan))return false;
 if(plan==='repeat'||plan===b.crop)delete b.rotation;
 else b.rotation=plan;
 return true;
}
// Game tuning in fertility points. Only the following planting can use this
// credit, and another legume consumes the opportunity without stacking it.
export const LEGUME_CREDIT=.06;
function nextPlanting(b,edibleKg){
 const crop=CROPS[b.crop];
 if(crop.legume)b.legumeCredit=LEGUME_CREDIT*Math.min(1,edibleKg/(b.w*b.d*crop.yieldKg));
 if(cropId(b.rotation))[b.crop,b.rotation]=[b.rotation,b.crop];
}
export const FARM_ACTIONS=['prepare','plant','harvest','clear','amend','collect',...Object.keys(FIT_ACTIONS)];
export const CULTIVATION_KEYS=['field','garden','greenhouse'];
// For sitesWhere: the only sites that ever have beds.
export const hasBeds=(def,p)=>CULTIVATION_KEYS.includes(p.key);
export const fieldSizeValid=size=>Array.isArray(size)&&size.length===2&&size.every(n=>Number.isInteger(n)&&n>=2&&n<=32);
export function bedLayout(p){
 if(p.key==='garden')return [-1.5,1.5].flatMap(x=>[-2.6,2.6].map(z=>({x,z,w:1.2,d:4})));
 if(p.key==='greenhouse')return [-1.2,1.2].map(x=>({x,z:0,w:1.2,d:8}));
 if(p.key!=='field'||!fieldSizeValid(p.fieldSize))return [];
 const [w,d]=p.fieldSize.map(n=>n*2), beds=[];
 // 1.2 m beds separated by 0.8 m aisles; 1 m clear headlands.
 for(let x=-w/2+1;x<=w/2-1;x+=2)for(let z=-d/2+1;z<d/2-1;z+=2){
  const length=Math.min(2,d/2-1-z);if(length>0)beds.push({x,z:z+length/2,w:1.2,d:length});
 }
 return beds;
}
export function ensureCultivation(s,p){
 if(!CULTIVATION_KEYS.includes(p.key)||p.felled)return null;
 if(p.cultivation)return p.cultivation;
 if(s.upkeep?.jobs.some(j=>j.target===p.id&&j.soil&&!j.done))return null;
 if((s.operations||[]).some(o=>o.site===p.id&&!o.done&&!o.farm&&!o.water))return null;
 p.cultivation={version:1,beds:bedLayout(p).map((g,id)=>({...g,id,stage:'unprepared',crop:'greens',density:1,irrigation:true,residues:'leave',moisture:p.soilMoisture??.75,fertility:p.soilFertility??1,organic:0,cover:0,residueKg:0,amendmentKg:0,growth:0,stress:0,elapsed:0,irrigated:0,rainLiters:0,evaporated:0,drained:0,decomposed:0,exportedKg:0,residueExportedKg:0,amendmentAppliedKg:0,soilOrganicKg:0,decomposedGasKg:0,grownBiomassKg:0,sownSeedKg:0,standingBiomassKg:0,fieldLossKg:0}))};
 delete p.repeat;
 return p.cultivation;
}
export function bedWorld(p,b,size){
 const a=(p.rotation||0)*Math.PI/2;
 return {x:p.x+(size[0]-1)/2+(Math.cos(a)*b.x+Math.sin(a)*b.z)/2,z:p.z+(size[1]-1)/2+(-Math.sin(a)*b.x+Math.cos(a)*b.z)/2};
}
export function farmRecipe(op,recipes){return op?.farm?{...recipes[op.recipe],input:op.input,output:op.harvestOutput||{},work:op.farm.work}:loadedRecipe(op?.recipe,recipes[op?.recipe],op?.load);}
export function farmJobError(s,p,b,action){
 if(!b||!FARM_ACTIONS.includes(action))return 'Choose a bed and an action.';
 if((s.operations||[]).some(o=>o.site===p.id&&!o.done&&(o.farm?.bed===b.id||(!o.farm&&!o.water))))return 'This bed already has work pending.';
 if(action==='prepare'&&restingBed(b))return 'Change the crop rotation to resume this resting bed.';
 if(action==='prepare'&&!['unprepared','harvested'].includes(b.stage))return 'Clear this bed before preparing it.';
 if(action==='plant'&&b.stage!=='prepared')return 'Prepare the soil before planting.';
 if(action==='harvest'&&harvestExpired(b,s.time))return 'The harvest has expired. Clear this bed before replanting.';
 if(action==='harvest'&&b.stage!=='harvestable')return 'This crop is not ready for harvest.';
 if(action==='clear'&&!['growing','harvestable','failed'].includes(b.stage))return 'There is no standing crop to clear.';
 if(FIT_ACTIONS[action])return fitError(b,action);
 if(action==='collect'&&b.residueKg<1)return 'At least 1 kg of residues is needed for collection.';
 return '';
}
export const seedUnits=b=>Math.max(1,Math.ceil(b.w*b.d*b.density/4));
export function farmJobSpec(b,action){
 if(FIT_ACTIONS[action])return fitSpec(b,action);
 const area=b.w*b.d;
 return {input:action==='plant'?{[`${b.crop}_seed`]:seedUnits(b)}:action==='amend'?{compost:Math.ceil(area*.5)}:{},work:Math.ceil(area*(['plant','harvest'].includes(action)?b.density:1)*({prepare:18,plant:12,harvest:15,clear:8,amend:5,collect:5}[action]))};
}
const potentialBiomass=b=>b.w*b.d*(CROPS[b.crop].yieldKg*supportFactor(b)*Math.min(b.density,1.2)/(1+Math.max(0,b.density-1)*1.5)+CROPS[b.crop].residue);
export function finishFarmJob(s,p,op){
 const b=p.cultivation.beds[op.farm.bed],crop=CROPS[b.crop],area=b.w*b.d;
 let output={};
 if(FIT_ACTIONS[op.farm.action])finishFitting(b,op.farm.action);
 else switch(op.farm.action){
 case 'prepare':b.stage='prepared';break;
 case 'plant':
  if(b.legumeCredit&&!crop.legume)b.fertility=Math.min(1,b.fertility+b.legumeCredit);
  delete b.legumeCredit;
  delete b.browsed;delete b.pollination;delete b.stormDamage;delete b.grazed;
  plantOnTrellis(b);
  if(s.mode==='sandbox'&&b.plantedAt!=null)b.sandboxHarvestAt=s.time+crop.days*GAME_DAY;
  Object.assign(b,{stage:s.mode==='sandbox'?'harvestable':'growing',growth:s.mode==='sandbox'?1:0,stress:0,elapsed:0,drySeconds:0,droughtDamage:0,plantedAt:s.time});
  {const seeds=materialMass(op.input),grown=s.mode==='sandbox'?potentialBiomass(b):0;b.sownSeedKg+=seeds;b.grownBiomassKg+=grown;b.standingBiomassKg=seeds+grown;}
  if(s.mode==='sandbox')b.ripeAt=s.time;else delete b.ripeAt;
  break;
 case 'amend':b.amendmentKg+=op.input.compost;b.amendmentAppliedKg+=op.input.compost;break;
 case 'collect':{const n=Math.floor(b.residueKg);output={scraps:n};b.residueKg-=n;b.residueExportedKg+=n;break;}
 case 'clear':case 'harvest':{
  const health=Math.min(b.elapsed?Math.max(0,1-b.stress/b.elapsed):1,1-(b.droughtDamage||0));
  const edible=op.farm.action==='harvest'?edibleYield(b,s.time):0;
  if(b.browsed&&s.nature)s.nature.lost+=edible*.08/.92;
  const carry=p.harvestRemainder??={};
  const combined=edible+(carry[b.crop]||0);
  const kg=Math.floor(combined);
  carry[b.crop]=combined-kg;
  if(kg){output[b.crop]=kg;s.firstCropDay??=calendar(s.time).absoluteDay;}
  const residues=area*crop.residue*b.growth*health;
  b.fieldLossKg+=Math.max(0,b.standingBiomassKg-edible-residues);b.standingBiomassKg=0;
  b.residueKg+=residues;
  if(b.residues==='collect'){output.scraps=Math.floor(b.residueKg);b.residueKg-=output.scraps;b.residueExportedKg+=output.scraps;}
  b.exportedKg+=kg;b.fertility=Math.max(0,b.fertility-kg/(area*20));b.stage='harvested';b.growth=0;delete b.ripeAt;delete b.sandboxHarvestAt;
  // Resolve cargo and the site's fractional carry under the original crop.
  // Clearing a failed crop or losing the whole harvest leaves the plan in place.
  if(edible>0)nextPlanting(b,edible);
  break;
 }
 }
 b.cover=Math.min(1,b.residueKg/(area*.5));
 // Only separated plant material can become construction fibre.
 if(s.industry?.separate&&output.scraps){
   output.stalks=output.scraps;delete output.scraps;
 }
 op.harvestOutput=output;
}
// `sites` lets the caller leave out the sites that never have beds (see wild-land.js).
export function cultivationStep(s,dt,useWater,defs,sites=tendedProjects(s,defs)){
 for(const p of sites){
  if(p.work<(defs[p.key]?.work||0))continue;
  const farm=ensureCultivation(s,p);if(!farm)continue;
  const trial=s.commons?.trials.find(t=>t.site===p.id);
  // Bounded steps make evaporation and decomposition stable across fast-forward.
  for(let remaining=dt;remaining>1e-8;){const step=Math.min(remaining,GAME_DAY/24),days=step/GAME_DAY;remaining-=step;
   // All beds here experience the same weather in this time slice.
   const decayRate=1-Math.exp(-days/60),amendRate=1-Math.exp(-days/30);
   const heat=Math.max(.7,Math.min(1.6,1+.05*((s.weather?.temperatureC??22)-22)));
   const rainRate=rainfallRate(s),season=growthRate(s,'vegetables');
   for(const b of farm.beds){
    const area=b.w*b.d;
    // Most beds have nothing left to rot down.
    if(b.residueKg||b.amendmentKg){
     const decay=b.residueKg*decayRate,amend=b.amendmentKg*amendRate;
     b.residueKg-=decay;b.amendmentKg-=amend;b.decomposed+=decay+amend;
     b.soilOrganicKg+=(decay+amend)*.2;b.decomposedGasKg+=(decay+amend)*.8;b.fertility=Math.min(1,b.fertility+(decay+amend)/(area*8));
    }
    b.organic=Math.min(1,b.soilOrganicKg/(area*2));b.cover=Math.min(1,b.residueKg/(area*.5));
    if(s.mode==='sandbox')continue;
    const growing=b.stage==='growing',standing=growing||b.stage==='harvestable',crop=CROPS[b.crop],capacity=area*16;
    // Hot air dries soil faster: about 5% more water per degree above 22 °C.
    const demand=area*(standing?crop.water*b.density:1)*(1-.4*b.cover)*heat*days*waterFactor(p,b);
    const rain=p.key!=='greenhouse'?area*rainRate*24*days:0;
    const refill=Math.max(0,demand-rain)+area*2*days;
    const irrigate=standing&&!harvestExpired(b,s.time)&&b.irrigation&&s.infrastructure?.nodes[p.id]?.enabled!==false&&b.moisture<.75&&rain<demand&&useWater(s,p.id,refill,true)?refill:0;
    b.irrigated+=irrigate;b.rainLiters+=rain;
    if(trial&&rain)trial.rain=(trial.rain||0)+rain;
    const available=b.moisture*capacity+rain+irrigate;
    b.evaporated+=Math.min(available,demand);b.drained+=Math.max(0,available-demand-capacity);
    b.moisture=Math.max(0,Math.min(1,(available-demand)/capacity));
    if(!standing)continue;
    if(cropStress(b,b.moisture,step,crop.dry&&{graceDays:crop.dry[0],lossDays:crop.dry[1]})==='failed'){b.stage='failed';continue;}
    const condition=bedCondition(b);
    b.elapsed+=step;b.stress+=step*(1-condition);
    if(!growing)continue;
    const before=b.growth;
    b.growth=Math.min(1,b.growth+days/crop.days*condition*bedSeason(p,crop,season));
    const extra=p.key!=='greenhouse'?(b.growth-before)*bedBonus(s,b.crop,b.hiveSupport??p.hiveSupport):0;
    if(extra)b.pollination=Math.min(MAX_NATURE_YIELD(b.crop),(b.pollination||0)+extra);
    const biomass=(b.growth-before)*potentialBiomass(b)+extra*(potentialBiomass(b)-area*crop.residue);b.grownBiomassKg+=biomass;b.standingBiomassKg+=biomass;
    if(b.growth>=1){b.stage='harvestable';b.ripeAt=s.time;}
   }
  }
 }
}
export function validCultivation(s){
 for(const p of s.projects){
  if(p.lastSandboxHarvest!==undefined&&(!Number.isFinite(p.lastSandboxHarvest)||p.lastSandboxHarvest<0||p.lastSandboxHarvest>s.time))return false;
  if(p.key==='field'&&!fieldSizeValid(p.fieldSize))return false;
  if(p.autoBuyInputs!==undefined&&(typeof p.autoBuyInputs!=='boolean'||!CULTIVATION_KEYS.includes(p.key)))return false;
  if(p.harvestRemainder && Object.entries(p.harvestRemainder).some(([crop,n])=>!Object.hasOwn(CROPS,crop)||!Number.isFinite(n)||n<0||n>=1))return false;
  if(!validFittings(p))return false;
  if(!p.cultivation)continue;
  const layout=bedLayout(p),f=p.cultivation;
  if(!CULTIVATION_KEYS.includes(p.key)||f.version!==1||!Array.isArray(f.beds)||f.beds.length!==layout.length)return false;
  for(const [i,b]of f.beds.entries()){
   if(b.plantingPaused!==undefined&&typeof b.plantingPaused!=="boolean")return false;
   if(!validCropStress(b))return false;
   if(b.browsed!==undefined&&typeof b.browsed!=='boolean'||b.pollination!==undefined&&(!Number.isFinite(b.pollination)||b.pollination<0||b.pollination>MAX_BONUS+1e-9))return false;
   if(b.grazed!==undefined&&!(b.grazed>=0&&b.grazed<=1))return false;
   if(b.stormDamage!==undefined&&!(b.stormDamage>=0&&b.stormDamage<=.6))return false;
   if(b.id!==i||['x','z','w','d'].some(k=>b[k]!==layout[i][k])||!cropId(b.crop)||![.5,1,1.5].includes(b.density)||typeof b.irrigation!=='boolean'||!['leave','collect'].includes(b.residues))return false;
   if(b.rotation!==undefined&&b.rotation!=='rest'&&!cropId(b.rotation))return false;
   if(b.legumeCredit!==undefined&&(!Number.isFinite(b.legumeCredit)||b.legumeCredit<=0||b.legumeCredit>LEGUME_CREDIT||!['harvested','prepared','planted'].includes(b.stage)))return false;
   if(!['unprepared','prepared','planted','growing','harvestable','harvested','failed'].includes(b.stage))return false;
   if(['moisture','fertility','organic','cover','growth'].some(k=>!Number.isFinite(b[k])||b[k]<0||b[k]>1))return false;
   if(['residueKg','amendmentKg','stress','elapsed','irrigated','rainLiters','evaporated','drained','decomposed','exportedKg','residueExportedKg','amendmentAppliedKg','soilOrganicKg','decomposedGasKg','grownBiomassKg','sownSeedKg','standingBiomassKg','fieldLossKg'].some(k=>!Number.isFinite(b[k])||b[k]<0)||b.stress>b.elapsed+1e-6)return false;
   if(b.sandboxHarvestAt!==undefined&&(b.stage!=='harvestable'||!Number.isFinite(b.sandboxHarvestAt)||
      b.sandboxHarvestAt!==b.ripeAt+CROPS[b.crop].days*GAME_DAY))return false;
   if(b.stage==='harvestable'&&(!Number.isFinite(b.ripeAt)||b.ripeAt>s.time||b.ripeAt<0))return false;
  }
 }
 for(const o of s.operations||[]){if(!o.farm)continue;
  const p=s.projects.find(p=>p.id===o.site),b=p?.cultivation?.beds[o.farm.bed];
  if(!b||!FARM_ACTIONS.includes(o.farm.action)||o.recipe!==`farm_${o.farm.action}`||!Number.isFinite(o.farm.work)||o.farm.work<=0||o.farm.work>10000)return false;
  if(!cropId(o.farm.crop)||![.5,1,1.5].includes(o.farm.density))return false;
  const spec=farmJobSpec({...b,crop:o.farm.crop,density:o.farm.density},o.farm.action);
  if(spec.work!==o.farm.work||JSON.stringify(spec.input)!==JSON.stringify(o.input))return false;
  if(o.waitingSeeds!==undefined&&(o.waitingSeeds!==true||o.done||!['plant','amend'].includes(o.farm.action)||o.phase!=='pickup'||o.work!==0))return false;
  if(!o.input||Object.entries(o.input).some(([id,n])=>!['compost',...Object.keys(FITTINGS),...SEED_IDS].includes(id)||!Number.isInteger(n)||n<0||n>100))return false;
  // A returning load can include pollination and a fractional kilo from other beds.
  // The bed may already have rotated, so use the harvested crop recorded on the job.
  const bonus=p.key!=='greenhouse'?MAX_NATURE_YIELD(o.farm.crop):0;
  const maxKg=Math.ceil(b.w*b.d*CROPS[o.farm.crop].yieldKg*(1+bonus)*MAX_SUPPORT);
  if(o.harvestOutput&&Object.entries(o.harvestOutput).some(([id,n])=>![o.farm.crop,'scraps','stalks'].includes(id)||!Number.isInteger(n)||n<0||n>(id==='scraps'||id==='stalks'?1000000:maxKg)))return false;
 }
 return true;
}
