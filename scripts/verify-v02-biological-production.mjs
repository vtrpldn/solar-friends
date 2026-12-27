import assert from 'node:assert/strict';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {validBiology,BIOLOGY,GAME_DAY,biologicalStep,growthRate,harvestOutput,beginBiology} from '../web/v02/weekend/biological-production.js';
import {PROJECTS,PROCESSES,queueProduction,save,restore,maintainWater} from '../web/v02/weekend/simulation.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {village,advance} from './fixtures.mjs';
const {s}=village();
const p={id:s.nextId++,key:'garden',x:s.stock.x+3,z:s.stock.z+3,work:PROJECTS.garden.work,delivered:0};s.projects.push(p);s.materials.seedlings=2;
const sys=syncInfrastructure(s,PROJECTS);sys.nodes[p.id].water[0]=12;
assert.equal(queueProduction(s,p.id,'vegetables'),'');
advance(s,{seconds:800,until:()=>s.operations[0].planted});
const op=s.operations[0];assert(op.planted,'residents actually plant before growth starts');assert.equal(op.phase,'growing');
assert(!s.people.some(r=>r.operation===op.id),'growth does not occupy a resident');
assert(restore(save(s)),'growing save restores');
const a={time:0,operations:[{recipe:'greenhouse',phase:'growing',growthRemaining:40*GAME_DAY,planted:true}]};
for(let day=0;day<40;day++){a.time+=GAME_DAY;biologicalStep(a,GAME_DAY);}
assert.equal(a.operations[0].phase,'process');assert.equal(a.operations[0].ripeAt,40*GAME_DAY);
assert.equal(harvestOutput({time:45*GAME_DAY},a.operations[0],PROCESSES.greenhouse).food,48);
assert.equal(harvestOutput({time:50.5*GAME_DAY},a.operations[0],PROCESSES.greenhouse).food,24);
assert.equal(harvestOutput({time:54*GAME_DAY},a.operations[0],PROCESSES.greenhouse).food,0);
assert(BIOLOGY.wood.days>BIOLOGY.bamboo.days&&BIOLOGY.bamboo.days>BIOLOGY.vegetables.days);
assert(growthRate({time:200*GAME_DAY,worldSettings:{biome:'caatinga'}},'vegetables')<1);
const bad=JSON.parse(save(s));bad.operations[0].growthRemaining=-1;assert.equal(restore(JSON.stringify(bad)),null);
const worker={operation:1};assert.equal(beginBiology({mode:'sandbox'}, {recipe:'vegetables'},worker),false);
console.log('PASS resident planting, autonomous calendar growth, seasonal slowdown, gradual field loss, save validation and sandbox');
const drought={time:0,rain:false,projects:[{id:1,soilMoisture:0,soilFertility:1}],operations:[{site:1,recipe:'vegetables',phase:'growing',growthRemaining:45*GAME_DAY,planted:true}]};
biologicalStep(drought,100,()=>false);assert.equal(drought.operations[0].growthRemaining,45*GAME_DAY,'dry soil stops growth');
let liters=0;for(let i=0;i<3200;i++)biologicalStep(drought,1,(_s,_id,n)=>{liters+=n;return true;});
assert(liters>0&&liters<=80.00001,'irrigation includes 2 mm/day refill and stops above the soil moisture target');assert(drought.operations[0].growthRemaining<45*GAME_DAY,'water resumes growth');
drought.rain=true;liters=0;biologicalStep(drought,100,()=>{liters++;return true;});assert.equal(liters,0,'rain replaces irrigation outdoors');
console.log('PASS dry-soil stall, continuing irrigation demand, recovery and rain substitution');
const orchard={id:1};const planting={time:0,projects:[orchard]},fruit={site:1,recipe:'fruit'};
assert(beginBiology(planting,fruit,{}));assert.equal(fruit.growthRemaining,3*365*GAME_DAY,'new orchard has a juvenile establishment period');
planting.operations=[fruit];planting.time=3*365*GAME_DAY;
biologicalStep(planting,planting.time,()=>true);
assert(orchard.orchardEstablished);
const repeat={site:1,recipe:'fruit'};assert(beginBiology(planting,repeat,{}));assert.equal(repeat.growthRemaining,120*GAME_DAY,'establishment does not recur for mature trees');
const {s:timber}=village({seed:44,fast:false});const stand={id:timber.nextId++,key:'supply-0',x:timber.stock.x+4,z:timber.stock.z+4,work:PROJECTS['supply-0'].work,delivered:0,harvestCount:1};timber.projects.push(stand);syncInfrastructure(timber,PROJECTS);
assert.match(queueProduction(timber,stand.id,'wood'),/tree_starts/);timber.materials.tree_starts=4;assert.equal(queueProduction(timber,stand.id,'wood'),'');assert.equal(timber.materials.tree_starts,0);assert(restore(save(timber)));
console.log('PASS juvenile orchard, mature repeat cycle and paid timber replanting inputs');

// Trees tolerate a short dry spell; prolonged drought still reduces the harvest.
const dryStand={time:0,rain:false,projects:[{id:1,soilMoisture:0,soilFertility:1,irrigationPolicy:'rainfed'}],operations:[{site:1,recipe:'wood',phase:'growing',growthRemaining:BIOLOGY.wood.days*GAME_DAY,planted:true}]};
for(let day=0;day<7;day++)biologicalStep(dryStand,GAME_DAY,()=>false);
assert.equal(dryStand.operations[0].phase,'growing');
assert.equal(dryStand.operations[0].droughtDamage,0,'a one-week dry spell does not kill timber');
for(let day=7;day<44;day++)biologicalStep(dryStand,GAME_DAY,()=>false);
assert.equal(dryStand.operations[0].droughtDamage,.5);
assert.equal(harvestOutput({time:0},{...dryStand.operations[0],ripeAt:0},PROCESSES.wood).logs,24);
for(let day=44;day<74;day++)biologicalStep(dryStand,GAME_DAY,()=>false);
assert.equal(dryStand.operations[0].phase,'process');
assert.equal(harvestOutput(dryStand,dryStand.operations[0],PROCESSES.wood).logs,0);
const legacy=JSON.parse(save(timber));legacy.operations[0].input.tree_starts=2;
assert(restore(JSON.stringify(legacy)),'already-paid two-seedling jobs from older saves remain valid');
console.log('PASS timber drought tolerance, prolonged loss, failed harvest and legacy replant saves');

for(const [key,recipe] of [['orchard','fruit'],['coffee','coffee']]){
 const {s,sites:[site]}=village({buildings:[key]});
 const start=()=>{const op={site:site.id,recipe};s.operations=[op];assert(beginBiology(s,op,{}));return op;};
 const cycle=start(),days=cycle.growthRemaining/GAME_DAY;
 s.rain=false;site.soilMoisture=.75;
 biologicalStep(s,GAME_DAY,()=>true);
 assert.equal(site.establishmentGrowth,GAME_DAY);
 site.irrigationPolicy='rainfed';site.soilMoisture=0;
 biologicalStep(s,7*GAME_DAY,()=>false);
 assert.equal(cycle.droughtDamage,1);
 site.irrigationPolicy='balanced';
 biologicalStep(s,GAME_DAY,()=>assert.fail('failed planting is terminal'));
 maintainWater(s);
 assert(!s.operations.some(o=>o.water&&o.site===site.id),'no more water hauls to failed crops');
 const retry=start();
 assert.equal(retry.growthRemaining,(days-1)*GAME_DAY,'only the healthy day counts');
 site.soilMoisture=.75;
 biologicalStep(s,BIOLOGY[recipe].establish*GAME_DAY,()=>true);
 assert(site.orchardEstablished);
 site.soilMoisture=0;site.irrigationPolicy='rainfed';
 biologicalStep(s,7*GAME_DAY,()=>false);
 assert.equal(retry.droughtDamage,1);
 assert.equal(start().growthRemaining,BIOLOGY[recipe].days*GAME_DAY,'a crop loss keeps a mature tree');
}
// New clumps wait for their first bunch or culms; stands from older villages are already mature.
for(const [key,recipe,first] of [['grove','bananas',365],['supply-1','bamboo',5*365]]){
 const {s,sites:[site]}=village({buildings:[key]});
 const start=()=>{const op={site:site.id,recipe};assert(beginBiology(s,op,{}));return op.growthRemaining/GAME_DAY;};
 assert.equal(start(),first);site.harvestCount=1;assert.equal(start(),BIOLOGY[recipe].days);
}
{ // Dry-land orchards bear three pickings' worth once a year. Jobs from older saves still load.
 const {s,sites:[site]}=village({seed:93,buildings:['orchard']});
 applySettings(s,{...DEFAULT_SETTINGS,biome:'caatinga'});
 const op={id:s.nextId++,site:site.id,recipe:'fruit',input:{},work:0,done:false,phase:'process'};
 assert(beginBiology(s,op,{}));assert.equal(op.growthRemaining,(1095+330)*GAME_DAY);
 assert.equal(harvestOutput({time:0},{...op,ripeAt:0},PROCESSES.fruit).food,3*PROCESSES.fruit.output.food);
 const old={fruit:[120+610,610],bananas:[270,undefined]};
 for(const [recipe,[days,establishmentDays]] of Object.entries(old))
  assert(validBiology({time:0,projects:[{id:1,key:recipe==='fruit'?'orchard':'grove'}],operations:[{site:1,recipe,phase:'growing',planted:true,growthRemaining:days*GAME_DAY,...(establishmentDays&&{establishmentDays})}]},PROCESSES),recipe);
}
{ // Resting soil takes years to recover on its own.
 const s={time:0,rain:false,projects:[{id:1,key:'orchard',soilFertility:.5}],operations:[]};
 biologicalStep(s,365*GAME_DAY,()=>false);
 assert(Math.abs(s.projects[0].soilFertility-.5-1/7)<1e-9);
}
console.log('PASS establishment credits earned growth and failed plantings need no irrigation');
