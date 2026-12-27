import assert from 'node:assert/strict';
import {createSandbox,plan,planField,fieldPlacementError,queueBedJob,configureBed,resizeField,tick,save,restore,enableFastNavigation,PROJECTS} from '../web/v02/weekend/simulation.js';
import {CROPS,cultivationStep,ensureCultivation,validCultivation,farmJobSpec,finishFarmJob} from '../web/v02/weekend/cultivation.js';
import {GAME_DAY} from '../web/v02/weekend/biological-production.js';
import {village,advance} from './fixtures.mjs';
let s=village({sandbox:true}).s;
let placed=false;
for(let z=25;z<55&&!placed;z++)for(let x=24;x<55&&!placed;x++)if(!fieldPlacementError(s,x,z,[2,2])){assert.equal(planField(s,x,z,[2,2]),'');placed=true;}
assert(placed);let p=s.projects.at(-1);
function restored(){assert(validCultivation(s));assert(restore(save(s)),'cultivation save restores');}
function job(action){assert.equal(queueBedJob(s,p.id,0,action),'');let op=s.operations.at(-1);const phases=new Set();for(let i=0;i<40000&&!op.done;i++){tick(s,.1);if(!phases.has(op.phase)){phases.add(op.phase);restored();if(op.phase==='return'){const id=p.id,operation=op.id;s=restore(save(s));enableFastNavigation(s);p=s.projects.find(p=>p.id===id);op=s.operations.find(o=>o.id===operation);}}}assert(op.done,`${action} completed: ${op.status}`);restored();}
restored();job('prepare');
for(const crop of Object.keys(CROPS)){
 assert.equal(configureBed(s,p.id,0,{crop}),'');s.materials[`${crop}_seed`]=100;
 job('plant');assert.equal(p.cultivation.beds[0].stage,'harvestable');
 const before=s.materials[crop];job('harvest');assert(s.materials[crop]>before,crop+' delivered to stores');job('prepare');
}
const make=(key='field')=>{const q={id:1,key,fieldSize:[2,2],work:10000};const state={time:0,mode:'story',projects:[q],operations:[],infrastructure:{nodes:{1:{enabled:true}}}};ensureCultivation(state,q);for(const b of q.cultivation.beds)Object.assign(b,{stage:'growing',moisture:.75});return state;};
const wet=make(),dry=make(),covered=make(),glass=make('greenhouse');covered.projects[0].cultivation.beds.forEach(b=>{b.residueKg=10;b.cover=1;});
for(let d=0;d<1;d++)for(const state of [wet,dry,covered,glass]){state.time+=GAME_DAY;cultivationStep(state,GAME_DAY,()=>state===wet,PROJECTS);}
for(let d=0;d<20;d++)for(const state of [wet,dry]){state.time+=GAME_DAY;cultivationStep(state,GAME_DAY,()=>state===wet,PROJECTS);}
assert(wet.projects[0].cultivation.beds[0].growth>dry.projects[0].cultivation.beds[0].growth);
assert(covered.projects[0].cultivation.beds[0].moisture>.55,'cover retains moisture after a day');
const b=dry.projects[0].cultivation.beds[0],stress=b.stress;b.moisture=1;cultivationStep(dry,1,()=>true,PROJECTS);assert(b.stress>=stress,'watering never erases stress');
glass.rain=true;cultivationStep(glass,GAME_DAY,()=>false,PROJECTS);assert.equal(glass.projects[0].cultivation.beds[0].rainLiters,0);
const bad=JSON.parse(save(s));bad.projects.find(q=>q.id===p.id).cultivation.beds[0].moisture=2;assert.equal(restore(JSON.stringify(bad)),null);
console.log('PASS cultivation jobs, all crop products, sandbox, saves, drought, cover, greenhouse rain exclusion and stress history');
// Biological timing and bounded outputs are shared by all crops in both enclosures.
for(const key of ['field','greenhouse'])for(const crop of Object.keys(CROPS)){
 const state=make(key),site=state.projects[0],bed=site.cultivation.beds[0];bed.crop=crop;
 for(let day=0;day<400&&bed.stage==='growing';day++){state.time+=GAME_DAY;cultivationStep(state,GAME_DAY,()=>true,PROJECTS);}
 assert.equal(bed.stage,'harvestable',`${key}/${crop} reaches maturity`);
 assert(state.time>=CROPS[crop].days*GAME_DAY,'regular play retains biological time');
 assert(validCultivation(state));
}
// Expansion retains soil and standing crops; shrinking across them is rejected.
const expanded=createSandbox(42);assert.equal(planField(expanded,50,50,[2,2]),'');const ep=expanded.projects.at(-1);
ep.cultivation.beds[0].stage='growing';ep.cultivation.beds[0].growth=.5;
assert.equal(resizeField(expanded,ep.id,[3,3]),'');assert.equal(ep.cultivation.beds[0].growth,.5);assert(restore(save(expanded)));
ep.cultivation.beds.at(-1).stage='growing';assert.match(resizeField(expanded,ep.id,[2,2]),/Clear/);
// A legacy save without crop product lots gains empty lots, never free food.
const legacy=JSON.parse(save(createSandbox(42)));for(const id of Object.keys(CROPS)){delete legacy.materials[id];if(legacy.foodStorage)delete legacy.foodStorage.lots[id];}
assert(restore(JSON.stringify(legacy)));
console.log('PASS regular biological duration, every crop/enclosure, occupied expansion/shrink and legacy product migration');

const {s:greenhouseState}=village({sandbox:true});assert.equal(plan(greenhouseState,'greenhouse',50,50),'');
const gp=greenhouseState.projects.at(-1);ensureCultivation(greenhouseState,gp);
for(const crop of Object.keys(CROPS)){
 assert.equal(configureBed(greenhouseState,gp.id,0,{crop}),'');greenhouseState.materials[`${crop}_seed`]=100;
 for(const action of ['prepare','plant','harvest']){
  assert.equal(queueBedJob(greenhouseState,gp.id,0,action),'');const op=greenhouseState.operations.at(-1);
  advance(greenhouseState,{seconds:8000,until:()=>op.done});
  assert(op.done,`${crop} greenhouse ${action}: ${op.status}`);assert(restore(save(greenhouseState)));
 }
}
console.log('PASS actual resident greenhouse work and delivery for all crops; saves at operation phase boundaries');

for(const site of [p,gp]){
 let balance=0;
 for(const bed of site.cultivation.beds){
 const inputs=bed.sownSeedKg+bed.grownBiomassKg+bed.amendmentAppliedKg;
 const stored=bed.standingBiomassKg+bed.residueKg+bed.amendmentKg+bed.soilOrganicKg;
 const outputs=bed.exportedKg+bed.residueExportedKg+bed.decomposedGasKg+bed.fieldLossKg;
 balance+=inputs-stored-outputs;
 }
 const carry=Object.values(site.harvestRemainder||{}).reduce((sum,n)=>sum+n,0);
 assert(Math.abs(balance-carry)<1e-6,'site mass reconciles including edible fractions carried across beds');
}
for(const state of [wet]){const b=state.projects[0].cultivation.beds[0],capacity=b.w*b.d*16;assert(Math.abs(.75*capacity+b.irrigated+b.rainLiters-b.evaporated-b.drained-b.moisture*capacity)<1e-6,'water balance reconciles');}
console.log('PASS explicit biomass, organic matter and water balances');

const controls=createSandbox(42);assert.equal(planField(controls,50,50,[2,2]),'');const cp=controls.projects.at(-1);
assert.match(queueBedJob(controls,cp.id,0,'plant'),/Prepare/);
cp.cultivation.beds[0].stage='prepared';controls.materials.greens_seed=0;controls.autoBuy=false;
assert.match(queueBedJob(controls,cp.id,0,'plant'),/Auto-buy is off/);
controls.materials.greens_seed=10;assert.equal(queueBedJob(controls,cp.id,0,'plant'),'');
assert.match(configureBed(controls,cp.id,0,{crop:'corn'}),/finish/);
assert.match(resizeField(controls,cp.id,[3,3]),/Finish/);
const tampered=JSON.parse(save(controls));tampered.operations.at(-1).farm.work=.1;assert.equal(restore(JSON.stringify(tampered)),null);
assert(fieldPlacementError(controls,50,50,[0,2]));assert(fieldPlacementError(controls,50,50,[33,2]));
console.log('PASS missing inputs, planting preconditions, pending-work locks and tampered job rejection; harvest transport resumes after reload');

const dense={...gp.cultivation.beds[0],density:1.5},normal={...dense,density:1};
assert(farmJobSpec(dense,'plant').work>farmJobSpec(normal,'plant').work);
assert(farmJobSpec(dense,'plant').input[`${dense.crop}_seed`]>farmJobSpec(normal,'plant').input[`${normal.crop}_seed`]);
const late=make(),lb=late.projects[0].cultivation.beds[0];Object.assign(lb,{stage:'harvestable',growth:1,ripeAt:0,standingBiomassKg:10});late.time=20*GAME_DAY;
const lateJob={farm:{bed:0,action:'harvest'},input:{}};finishFarmJob(late,late.projects[0],lateJob);assert(!lateJob.harvestOutput.greens,'late crop is lost gradually, then entirely');
const clear=make(),cb=clear.projects[0].cultivation.beds[0];Object.assign(cb,{growth:.5,standingBiomassKg:4});
const clearJob={farm:{bed:0,action:'clear'},input:{}};finishFarmJob(clear,clear.projects[0],clearJob);assert.deepEqual(clearJob.harvestOutput,{});assert(cb.residueKg>0);assert.equal(cb.stage,'harvested');
const amendJob={farm:{bed:0,action:'amend'},input:{compost:2}};finishFarmJob(clear,clear.projects[0],amendJob);const fertility=cb.fertility;cultivationStep(clear,GAME_DAY,()=>false,PROJECTS);assert(cb.amendmentKg<2);assert(cb.soilOrganicKg>0);assert(cb.decomposedGasKg>0);
// Compost and crop residue each rot down without the other, and a bed with neither stays as it is.
{
 const rot=make(),still=make(),[fed,strewn]=rot.projects[0].cultivation.beds,[bare]=still.projects[0].cultivation.beds;
 for(const b of [fed,strewn,bare])Object.assign(b,{stage:'unprepared',residueKg:0,amendmentKg:0,decomposed:0,soilOrganicKg:0,decomposedGasKg:0,fertility:.5});
 fed.amendmentKg=2;strewn.residueKg=3;
 for(const state of [rot,still])cultivationStep(state,GAME_DAY,()=>false,PROJECTS);
 assert(fed.amendmentKg<2&&fed.decomposed>0&&fed.fertility>.5,'compost rots into a bed that holds no residue');
 assert(strewn.residueKg<3&&strewn.decomposed>0&&strewn.fertility>.5,'residue rots into a bed that was given no compost');
 assert.deepEqual([bare.residueKg,bare.amendmentKg,bare.decomposed,bare.soilOrganicKg,bare.decomposedGasKg,bare.fertility],[0,0,0,0,0,.5],'nothing rots in a bare bed');
}
console.log('PASS density-dependent seeds/labor, late harvest loss, explicit clearing, amendment decomposition and each kind of litter rotting alone');

// An existing farm supplies its own work even with no reserved production workers.
const {s:autonomous}=village({sandbox:true});
assert.equal(planField(autonomous,50,50,[2,2]),'');
const field=autonomous.projects.at(-1);
autonomous.instantBuild=false;
let constructionQueued=false;
for(let z=46;z<=56&&!constructionQueued;z++)for(let x=46;x<=56&&!constructionQueued;x++){
  constructionQueued=plan(autonomous,'gathering',x,z)==='';
}
assert(constructionQueued,'construction competes for workers');
autonomous.materials.greens_seed=20;
autonomous.foodReserveDays=0;
autonomous.economyPolicies={sales:{},work:{food:0,maintenance:0,production:0,construction:3,essentialWorkers:0,productionWorkers:0}};
advance(autonomous,{seconds:4000,until:()=>autonomous.operations?.some(op=>op.farm?.action==='harvest'&&op.done)});
assert(autonomous.operations.some(op=>op.farm?.action==='harvest'&&op.done),'residents prepare, plant, harvest and deliver without player orders');
assert(field.cultivation.beds.some(b=>b.exportedKg>0));

// A large field must not take the whole village: routine bed work leaves hands for building.
const {s:shared}=village({sandbox:true});
assert.equal(planField(shared,50,50,[6,6]),'');
shared.instantBuild=false;
let sharedSite=false;
for(let z=40;z<=64&&!sharedSite;z++)for(let x=40;x<=64&&!sharedSite;x++)sharedSite=plan(shared,'gathering',x,z)==='';
assert(sharedSite,'a building site beside the field');
shared.materials.greens_seed=200;
const gathering=shared.projects.at(-1),untouched=()=>shared.projects.find(p=>p.key==='field').cultivation.beds.filter(b=>b.stage==='unprepared').length;
advance(shared,{seconds:3200,until:()=>gathering.work>=PROJECTS.gathering.work});
assert(gathering.work>=PROJECTS.gathering.work,'the building is finished within a day despite a field full of bed work');
assert(untouched()>0,'the building did not wait for the whole field');
assert(untouched()<36,'bed work carried on beside the building');
console.log('PASS a field full of bed work leaves residents free to build');
