import assert from 'node:assert/strict';
import {village,advance,DAY} from './fixtures.mjs';
import {PROJECTS,PROCESSES,buyLocalRemainder,enableFastNavigation,localRemainderQuote,materialCount,placementError,plan,queueProduction,restoreWithReason,save,storageCapacity,storedMaterials} from '../web/v02/weekend/simulation.js';
import {LOADS,loadSize,loadedRecipe} from '../web/v02/weekend/batch-loads.js';
import {awaitingParts,runWorkshops,splitSupply,waitingDays} from '../web/v02/weekend/workshop-planner.js';
import {BIOLOGY,growthRate} from '../web/v02/weekend/biological-production.js';

const reload=s=>{
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  enableFastNavigation(state);
  return state;
};
const run=(s,seen)=>runWorkshops(s,PROJECTS,PROCESSES,{count:materialCount,room:storageCapacity(s)-storedMaterials(s),
  queue:(state,site,recipe,load)=>{const error=queueProduction(state,site,recipe,undefined,load);if(!error)seen.push([recipe,load]);return error;}});

// Loads scale quantities and labour, never the wait.
for(const id of Object.keys(LOADS))assert(PROCESSES[id],id);
const six=loadedRecipe('sun_adobe',PROCESSES.sun_adobe,20);
assert.deepEqual(six.input,{wet_adobe:120});
assert.equal(six.work,PROCESSES.sun_adobe.work*20);
assert.equal(loadedRecipe('ram',PROCESSES.ram,5).input.formwork,1);

// A family house in adobe, 281 batches: a dry season on one yard. Each load
// has the floor for four days and finishes in the stack while the next dries.
{
  const {s}=village({buildings:['adobe-yard','earthworks']});
  assert.equal(waitingDays({sun_adobe:281},s,PROJECTS,PROCESSES,BIOLOGY).longest,15*4+17);
  assert.equal(waitingDays({sun_adobe:20},s,PROJECTS,PROCESSES,BIOLOGY).longest,21,'one load still needs its three weeks');
  for(const key of Object.keys(BIOLOGY).filter(key=>PROCESSES[key]))
    assert(waitingDays({[key]:1},s,PROJECTS,PROCESSES,BIOLOGY).longest>=BIOLOGY[key].days,key+' has a waiting time');
}

// One order makes the parts it needs, in turn, and saves reload mid-load.
{
  let {s}=village({buildings:['adobe-yard','earthworks','warehouse'],materials:{earth:64,fibre:20,sifted:0,wet_adobe:0}});
  s.industry={key:null,design:{},route:'hybrid',active:false,orders:{sun_adobe:{mode:'stock',target:36,season:'Summer'}}};
  const seen=new Set();
  let loaded=false;
  for(let d=0;d<8;d++){
    advance(s,{seconds:DAY,dt:1});
    for(const o of s.operations){if(o.recipe)seen.add(o.recipe);loaded||=o.load>1;}
    s=reload(s);
  }
  assert(['sift','mould','sun_adobe'].every(id=>seen.has(id)),[...seen].join());
  assert(loaded,'the yard takes several batches together');
}
// The same order can be kept to its own step.
{
  const {s}=village({buildings:['adobe-yard','earthworks'],materials:{earth:64,fibre:20,sifted:0,wet_adobe:0}});
  const seen=[];
  s.industry={key:null,design:{},route:'hybrid',active:false,orders:{sun_adobe:{mode:'stock',target:36,season:'Summer',parts:false}}};
  run(s,seen);
  assert.deepEqual(seen,[]);
}

// Several homes can wait for parts together, and money finishes any of them.
{
  let {s}=village({money:80000,buildings:['earthworks','carpentry'],materials:{planks:60,hardware:60,earth:0}});
  const industry=()=>({key:'home-studio',route:'local',active:true,orders:{},design:{wall:'adobe_bricks',fittings:'joinery'}});
  const place=()=>{
    s.industry=industry();
    for(let x=8;x<56;x++)for(let z=-20;z<56;z++)if(!placementError(s,'home-studio',x,z))return plan(s,'home-studio',x,z);
    assert.fail('no room');
  };
  place();place();
  assert.equal(awaitingParts(s,PROJECTS).length,2);
  const seen=[];
  run(s,seen);
  assert(seen.some(([id])=>id==='openings'),'doors for the homes start without an order');
  s=reload(s);
  const [first,second]=awaitingParts(s,PROJECTS),quote=localRemainderQuote(s,first),money=s.money;
  assert.equal(quote.error,'');
  assert.equal(buyLocalRemainder(s,first.id),'');
  // The town runs out of bricks for the day, so residents go on making the rest.
  assert.equal(quote.complete,false);
  assert(first.localSupply.adobe_bricks>0&&first.pendingMaterials.adobe_bricks>0);
  assert(second.localSupply&&!second.pendingMaterials);
  assert.match(buyLocalRemainder(s,first.id),/sold out|does not sell/);
  assert(s.money<=money-quote.cost+.01);
  s=reload(s);
}
// "Make what we can" buys only what the finished workshops cannot make.
{
  const {s}=village({buildings:['carpentry'],materials:{planks:10,hardware:2}});
  const {make,buy}=splitSupply(s,{route:'hybrid'},{joinery:1,adobe_bricks:12},PROJECTS,PROCESSES,materialCount,BIOLOGY);
  assert.deepEqual(make,{joinery:1});
  assert.deepEqual(buy,{adobe_bricks:12});
}
// A second load takes the floor while the first finishes on edge, and a
// covered stack keeps drying in the rain.
{
  let {s}=village({buildings:['adobe-yard','warehouse','warehouse'],materials:{wet_adobe:240}});
  const yard=s.projects[0];
  assert.equal(queueProduction(s,yard.id,'sun_adobe'),'');
  assert.match(queueProduction(s,yard.id,'sun_adobe'),/already has a job/);
  advance(s,{seconds:DAY*14,dt:.25,until:()=>s.operations[0].stacked});
  assert.equal(s.operations[0].stacked,true);
  s=reload(s);
  assert.equal(queueProduction(s,yard.id,'sun_adobe'),'','the floor is free again');
  const rainy={...s,rain:true,worldSettings:{...s.worldSettings},weather:{temperatureC:25,cloudCover:1}};
  assert(growthRate(rainy,'sun_adobe',true)>0);
  const forged=JSON.parse(save(s)),state=forged.state||forged;
  state.operations.at(-1).stacked=true;
  assert(!restoreWithReason(JSON.stringify(forged)).state,'an unplaced batch cannot be in the stack');
}
console.log('PASS bigger loads, chained orders, several homes at once and mixed supply');
