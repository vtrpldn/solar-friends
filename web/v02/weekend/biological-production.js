import {airRate} from '../library/physical-calibration.js';
import {cycles} from "../library/local-industry.js";
import {moveToStack,onStack} from './curing-stacks.js';
import {DRYING,DRYER_CYCLES,dryingRate,dryingStatus} from './solar-drying.js';
import {rainfallRate} from './weather.js';
import {cropStress,validCropStress} from './crop-stress.js';
import {FRUIT_SET,fruitBonus} from './nature-benefits.js';
// One game day is 24 hours for people, bills and biological growth alike.
// Reference durations and engineering assumptions: docs/economy-biology.md.
export const GAME_DAY=1440/.45;
export const BIOLOGY={
 ...DRYER_CYCLES,
 ...cycles,
 quintal_harvest:{days:70,window:7,seasonal:true},
 baby_greens:{days:21,window:3,seasonal:true},
 vegetables:{days:45,window:7,seasonal:true},greenhouse:{days:40,window:7,seasonal:false},
 // Mixed orchard: grafted citrus first bears about three years after planting, then the different
 // trees ripen in turn through the year.
 fruit:{days:120,window:14,seasonal:true,establish:975},
 // First bunch 11 to 13 months after planting, then one every six to eight months from the suckers.
 bananas:{days:210,window:14,seasonal:true,establish:155},
 wood:{days:6*365,window:Infinity,seasonal:true,plantingFraction:.1},
 // Culms are cut mature, and a new clump gives its first of them in about the fifth year.
 bamboo:{days:365,window:Infinity,seasonal:true,establish:1460},
 compost:{days:90,window:Infinity,seasonal:false},
 // Seed taken out of the pods, cobs and flesh dries in the sun and shade before it is packed.
 save_beans:{days:4,window:Infinity,seasonal:false},save_cowpea:{days:4,window:Infinity,seasonal:false},
 save_corn:{days:4,window:Infinity,seasonal:false},save_pumpkin:{days:7,window:Infinity,seasonal:false},
 // Tree seedlings grown on at the seedling bench; see NURSERY_HEAD_START.
 saplings:{days:180,window:Infinity,seasonal:false},
 eggs:{days:3,window:15,seasonal:false},milk:{days:1,window:1,seasonal:false},
 // A stingless colony stores 1 to 10 kg of honey a year. This is one yearly harvest.
 honey:{days:330,window:30,seasonal:true},
  // About one crop a year; the first after three favourable growing years, which a long dry season stretches towards four.
 coffee:{days:330,window:21,seasonal:true,establish:730},
};
// A sapling that has spent its nursery months on the bench has done that much of
// its establishment already: an orchard planted with them bears that much sooner.
export const NURSERY_HEAD_START=BIOLOGY.saplings.days;
// The bill a newly planned site draws: saplings in place of bought tree
// seedlings when the stores hold enough for the whole planting.
export function nurseryBill(bill,kind,saplings){
 if(kind!=='orchard'||!bill.tree_starts||!(saplings>=bill.tree_starts))return bill;
 const {tree_starts,...rest}=bill;return {...rest,saplings:tree_starts};
}
const nurseryRaised=site=>!!site?.billOfMaterials?.saplings;
export function seasonAt(time){
 const day=(304+(540+time*.45)/1440)%365;
 return ['Summer','Autumn','Winter','Spring'][Math.floor(((day+31)%365)/91.25)];
}
export function growthRate(s,recipe,stacked=false){
 // Stacks are covered against rain; bricks on the open floor are not.
 if(cycles[recipe]&&['Drying','Seasoning'].includes(cycles[recipe].stage))return airRate(s.weather,recipe==='sun_adobe'&&!stacked,rainfallRate(s));
 if(!BIOLOGY[recipe]?.seasonal)return 1;
 const season=seasonAt(s.time),biome=s.worldSettings?.biome||'mata-atlantica';
 const factors=biome==='amazonia'?{Summer:1,Autumn:1,Winter:.87,Spring:.9}:biome==='pantanal'?{Summer:.9,Autumn:1,Winter:.58,Spring:.82}:biome==='pampa'?{Summer:1,Autumn:.78,Winter:.42,Spring:.93}:biome==='caatinga'?{Summer:1,Autumn:.8,Winter:.3,Spring:.45}:biome==='cerrado'?{Summer:1,Autumn:.8,Winter:.45,Spring:.8}:{Summer:1,Autumn:.9,Winter:.7,Spring:1};
 return factors[season];
}
// An orchard is planted with the fruit tree that belongs to its land. Pequi and
// umbu are adapted to a long dry season: they need a fraction of the irrigation,
// sit out dry soil like timber does and keep most of their growth through it.
// Water and drought factors are authored, not agronomic figures. Both bear one crop a year, in one
// season: three times what a mixed orchard gives in each of its three pickings. Grafted pequi starts
// about three years after planting and grafted umbu about four; from seed it is nearer ten.
// See docs/economy-biology.md.
export const NATIVE_ORCHARDS={
 cerrado:{days:330,window:30,establish:730,crops:3,species:'pequi',fruit:'Pequi',water:.5,season:.8,dry:{graceDays:14,lossDays:60}},
 caatinga:{days:330,window:30,establish:1095,crops:3,species:'umbuzeiro',fruit:'Umbu',water:.25,season:.8,dry:{graceDays:14,lossDays:60}},
};
export const orchardPlanting=s=>NATIVE_ORCHARDS[s?.worldSettings?.biome]||null;
const nativeFor=(s,recipe)=>recipe==='fruit'?orchardPlanting(s):null;
// The growing cycle a recipe has on this land.
export const cropCycle=(s,recipe)=>({...BIOLOGY[recipe],...nativeFor(s,recipe)});
// Establishment that saves may hold: today's, and what older villages planted with.
const establishDays=recipe=>[BIOLOGY[recipe]?.establish,...(recipe==='fruit'?[610,...Object.values(NATIVE_ORCHARDS).map(n=>n.establish)]:[])].filter(Boolean);
const longestCycle=o=>Math.max(BIOLOGY[o.recipe].days,o.recipe==='bananas'?270:0,o.recipe==='fruit'?330:0);
export function biologyLabel(recipe){if(cycles[recipe])return cycles[recipe].stage;if(recipe?.startsWith('save_'))return 'Drying seed';if(DRYING[recipe])return 'Solar drying';return ['eggs','milk','honey'].includes(recipe)?'Next collection':recipe==='compost'?'Composting':recipe==='saplings'?'Growing on':'Growing';}
export const IRRIGATION_POLICIES={balanced:'Balanced · maintain 75% soil moisture',conserve:'Conserve water · maintain 40% soil moisture',rainfed:'Rain-fed · no stored water'};
export function honeyRate(s,site){
 return growthRate(s,'honey')*(.5+.5*(site?.forage??1));
}
function honeyStatus(s,site,remaining){
 const days=remaining/GAME_DAY/honeyRate(s,site);
 return `Next collection: about ${days.toFixed(1)} days at current forage and season · ${seasonAt(s.time)}`;
}
export function beginBiology(s,op,r){
 if(['eggs','milk'].includes(op.recipe)&&s.mode!=='sandbox')return false;
 if(!BIOLOGY[op.recipe])return false;const b=cropCycle(s,op.recipe);if(op.planted||s.mode==='sandbox')return false;
 op.planted=true;op.phase='growing';op.growthRemaining=b.days*GAME_DAY;
 const site=s.projects?.find(p=>p.id===op.site);
 // The juvenile period belongs to the trees. Only actual growth earns it.
 // A stand that has already been harvested, or was planted before stands had a juvenile period, is mature.
 if(b.crops)op.crops=b.crops;
 if(b.establish&&site&&!site.orchardEstablished&&!site.harvestCount){
  op.establishmentDays=b.establish-(op.recipe==='fruit'&&nurseryRaised(site)?NURSERY_HEAD_START:0);
  op.growthRemaining+=Math.max(0,op.establishmentDays*GAME_DAY-(site.establishmentGrowth||0));
 }
 // Lock in the pruning decision for the whole cycle, including the harvest.
 if(op.recipe==='quintal_harvest')op.mulched=!site?.collectPrunings;
 op.status=op.recipe==='honey'?honeyStatus(s,site,op.growthRemaining):DRYING[op.recipe]?dryingStatus(s,op):`${biologyLabel(op.recipe)}: ${Math.ceil(op.growthRemaining/GAME_DAY)} game days before collection work`;
 r.operation=null;r.cargo=false;r.action='idle';r.target=null;r.walk=[];return true;
}
export const CROP_CARE={quintal_harvest:{kind:'quintal',area:100,liters:80},wood:{kind:"supply-0",area:36,liters:36},bamboo:{kind:"supply-1",area:16,liters:24},baby_greens:{kind:"garden",area:8,liters:24},vegetables:{kind:"garden",area:16,liters:48},greenhouse:{kind:"greenhouse",area:24,liters:48},fruit:{kind:"orchard",area:64,liters:32},bananas:{kind:"grove",area:32,liters:48},coffee:{kind:"coffee",area:144,liters:72}};
// Resting land rebuilds its fertility through litter and roots: fallows in Brazil run five to fifteen
// years. Compost does the same work in weeks (asset-upkeep.js).
export const FALLOW_DAYS=7*365;
const cropKinds=new Set(Object.values(CROP_CARE).map(c=>c.kind));
// For sitesWhere: the only sites a crop or a compost job ever gives a soil fertility.
export const hasSoil=def=>cropKinds.has(def?.kind);
// `projects` lets the caller leave out sites that never hold soil (see wild-land.js).
export function biologicalStep(s,dt,useWater,projects=s.projects||[]){
 const active=new Set((s.operations||[]).filter(o=>!o.done&&o.phase==='growing'&&CROP_CARE[o.recipe]).map(o=>o.site));
 for(const p of projects)if(!p.cultivation&&p.soilFertility!==undefined&&!active.has(p.id))p.soilFertility=Math.min(1,p.soilFertility+dt/(FALLOW_DAYS*GAME_DAY));
 for(const op of s.operations||[]){
  if(op.done||op.droughtDamage>=1||!(op.phase==='growing'||op.phase==='process'&&op.ripeAt!==undefined))continue;
  if(cycles[op.recipe]){
   if(op.phase!=='growing')continue;
   const stage=cycles[op.recipe].stage,rate=growthRate(s,op.recipe,onStack(op));
   op.growthRemaining=Math.max(0,op.growthRemaining-dt*rate);
   moveToStack(s,op,GAME_DAY);
   op.status=rate?stage+(onStack(op)?' in the stack · ':' · ')+(op.growthRemaining/GAME_DAY).toFixed(2)+' equivalent days left':'Waiting for dry weather';
   if(!op.growthRemaining){op.phase='process';op.ripeAt=s.time;op.status='Ready for unloading';}
   continue;
  }
  if(DRYING[op.recipe]){
   if(op.phase!=='growing')continue;
   op.growthRemaining=Math.max(0,op.growthRemaining-dt*dryingRate(s));
   if(op.growthRemaining)op.status=dryingStatus(s,op);
   else {op.phase='process';op.ripeAt=s.time;op.status='Dry · waiting for a resident to unload the trays';}
   continue;
  }
  const native=nativeFor(s,op.recipe),care=CROP_CARE[op.recipe],crop=care&&(native||op.mulched)?{...care,liters:care.liters*(native?.water??.75)}:care,site=s.projects?.find(p=>p.id===op.site);
  let moisture=1,fertility=1;
  if(crop&&site){
   site.soilMoisture??=.75;site.soilFertility??=1;
   const need=crop.liters*dt/GAME_DAY;
   const rain=op.recipe!=='greenhouse'?rainfallRate(s)*24*dt/GAME_DAY*crop.area:0;
   const target=site.irrigationPolicy==='rainfed'?0:site.irrigationPolicy==='conserve'?.4:.75;
   const refill=Math.max(0,need-rain)+crop.area*2*dt/GAME_DAY;
   const irrigated=rain<need&&site.soilMoisture<=target&&target>0&&useWater?.(s,op.site,refill,true);
   site.soilMoisture=Math.max(0,Math.min(1,site.soilMoisture+(rain+(irrigated?refill:0)-need)/(crop.area*16)));
   moisture=site.soilMoisture<.1?0:Math.min(1,site.soilMoisture/.4);
   fertility=.5+.5*site.soilFertility;
   if(cropStress(op,site.soilMoisture,dt,op.recipe==='wood'?{graceDays:14,lossDays:60}:native?.dry)==='failed'){op.growthRemaining=0;op.phase='process';op.ripeAt??=s.time;op.status='Crop failed · resident clearing work remains';continue;}
  }
  if(op.phase!=='growing')continue;
  // Pollinator visits improve fruit set, represented by more frequent
  // harvests after establishment. Each load still respects hauling capacity.
  const bearing=cropCycle(s,op.recipe).days*GAME_DAY;
  const fruitSet=FRUIT_SET[op.recipe]&&op.growthRemaining<=bearing?1+fruitBonus(s,op.recipe,site?.hiveSupport):1;
  const rate=op.recipe==='honey'?honeyRate(s,site):Math.max(native?.season||0,growthRate(s,op.recipe));
  const growth=dt*rate*moisture*fertility*fruitSet;
  op.growthRemaining=Math.max(0,op.growthRemaining-growth);
  if(site&&op.establishmentDays&&!site.orchardEstablished){
   site.establishmentGrowth=(site.establishmentGrowth||0)+growth;
   if(op.growthRemaining<=bearing){
    site.orchardEstablished=true;
    delete site.establishmentGrowth;
   }
  }
  const days=op.growthRemaining/GAME_DAY;
  op.status=op.recipe==='honey'?honeyStatus(s,site,op.growthRemaining):`${native?`${native.fruit} · `:''}${biologyLabel(op.recipe)}: ${days.toFixed(1)} game days remaining · ${seasonAt(s.time)}${crop&&site?` · soil moisture ${Math.round(site.soilMoisture*100)}% · fertility ${Math.round(site.soilFertility*100)}% · up to ${crop.liters} L/day irrigation · ${IRRIGATION_POLICIES[site.irrigationPolicy||'balanced']}`:""}`;
  if(!op.growthRemaining){if(crop&&site&&!op.mulched)site.soilFertility=Math.max(0,site.soilFertility-.1);op.phase='process';op.ripeAt=s.time;op.status=['eggs','milk','honey'].includes(op.recipe)?'Ready for resident collection':'Ready for resident harvest work';}
 }
}
export function harvestOutput(s,op,recipe){
 const output={...recipe.output};
 if(op.recipe==='quintal_harvest' && op.mulched)delete output.scraps;
 for(const id of Object.keys(output))output[id]*=op.crops||1;
 if(!BIOLOGY[op.recipe]||op.ripeAt===undefined)return output;
 const b=cropCycle(s,op.recipe);
 const elapsed=Math.max(0,(s.time-op.ripeAt)/GAME_DAY);
 const health=1;
 const factor=(Number.isFinite(b.window)?Math.max(0,1-Math.max(0,elapsed-b.window)/b.window):1)*health*(1-(op.droughtDamage||0));
 for(const id of Object.keys(output))if(output[id])output[id]=Math.floor(output[id]*factor+1e-8);
 if(op.recipe==='fruit' && op.sampled)output.food=Math.max(0,output.food-1);
 return output;
}
export function biologyText(recipe,s){
 if(cycles[recipe])return ' · '+biologyLabel(recipe)+' · '+cycles[recipe].days+' base days without a worker'+(recipe==='sun_adobe'?' · Rain pauses drying':'');
 if(DRYING[recipe])return ` · ${DRYING[recipe].sunHours} full-sun hours on the trays. Clouds slow drying. Rain and darkness pause it.`;
 if(recipe==='quintal_harvest')return ' · 70 favourable days. Collect within 7 days. Mulched plots keep the 4 kg of residues on the soil.';
 const b=BIOLOGY[recipe],native=nativeFor(s,recipe);if(native)return ` · One crop a year of ${native.crops} times the usual load, the first about ${Math.round((native.establish+365)/365)} years after planting; harvest within ${native.window} days before gradual field losses · On this land the orchard is planted with ${native.fruit.toLowerCase()}, a native tree that needs ${Math.round(native.water*100)}% of the usual irrigation, survives two dry weeks and keeps growing through the dry season`;if(recipe.startsWith('save_'))return ` · ${b.days} days of drying, separate from resident work`;if(recipe==='wood')return ' · Four trees on 36 m²; six favorable growing years, longer in dry or cool conditions · 288 kg raw logs at full health, requiring processing before construction · Four replacement seedlings per later rotation · Planting, felling and hauling require resident work';return b?` · ${b.days} game days ${['eggs','milk','honey'].includes(recipe)?'between collections':'of growth/curing'}${b.establish?`, the first crop about ${((b.establish+b.days)/365).toFixed(1).replace('.0','')} years after planting`:''}, separate from resident work${b.seasonal?'; slower in unfavorable seasons':''}${Number.isFinite(b.window)?`; ${['eggs','milk','honey'].includes(recipe)?'collect':'harvest'} within ${b.window} days before gradual ${['eggs','milk','honey'].includes(recipe)?'uncollected output':'field'} losses`:''}`:'';}
export function validBiology(s,recipes){
 for(const p of s.projects||[])if(p.establishmentGrowth!==undefined){
  const recipe={coffee:'coffee',orchard:'fruit',grove:'bananas','supply-1':'bamboo'}[p.key];
  const days=recipe?Math.max(...establishDays(recipe))-(nurseryRaised(p)?NURSERY_HEAD_START:0):0;
  if(!days||p.orchardEstablished||!Number.isFinite(p.establishmentGrowth)||p.establishmentGrowth<0||p.establishmentGrowth>days*GAME_DAY)return false;
 }
 if(!(s.projects||[]).every(p=>p.collectPrunings===undefined||p.key==='quintal'&&typeof p.collectPrunings==='boolean'))return false;
 if(!(s.projects||[]).every(p=>p.irrigationPolicy===undefined||Object.hasOwn(IRRIGATION_POLICIES,p.irrigationPolicy)))return false;if(!(s.projects||[]).every(p=>[p.soilMoisture,p.soilFertility].every(n=>n===undefined||(Number.isFinite(n)&&n>=0&&n<=1))))return false;if(!(s.projects||[]).every(p=>(p.starterSeedlingsUsed===undefined||typeof p.starterSeedlingsUsed==='boolean')&&(p.orchardEstablished===undefined||typeof p.orchardEstablished==='boolean')&&(p.harvestCount===undefined||(Number.isInteger(p.harvestCount)&&p.harvestCount>=0))))return false;return (s.operations||[]).every(o=>{
 if(o.recipe==='quintal_harvest'&&o.planted ? typeof o.mulched!=='boolean' : o.mulched!==undefined)return false;
 if(!validCropStress(o))return false;
 if(o.farm)return true;
 if(o.establishmentDays!==undefined&&!establishDays(o.recipe).some(n=>o.establishmentDays===n||o.recipe==='fruit'&&o.establishmentDays===n-NURSERY_HEAD_START))return false;
 if(o.crops!==undefined&&!(o.recipe==='fruit'&&o.crops===3))return false;
 if(o.planted!==undefined&&typeof o.planted!=='boolean')return false;
 if(o.phase==='growing'&&(!BIOLOGY[o.recipe]||!o.planted||!Number.isFinite(o.growthRemaining)))return false;
 if(o.growthRemaining!==undefined&&(!BIOLOGY[o.recipe]||!Number.isFinite(o.growthRemaining)||o.growthRemaining<0||o.growthRemaining>(longestCycle(o)+(o.establishmentDays||0))*GAME_DAY))return false;
 if(o.ripeAt!==undefined&&(!Number.isFinite(o.ripeAt)||o.ripeAt<0||o.ripeAt>s.time))return false;
 return o.harvestOutput===undefined||Object.entries(o.harvestOutput).every(([id,n])=>Number.isInteger(n)&&n>=0&&n<=(recipes[o.recipe]?.output[id]??-1)*(o.load||1)*(o.crops||1));
});}
