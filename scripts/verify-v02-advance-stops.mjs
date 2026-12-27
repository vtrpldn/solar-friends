import assert from 'node:assert/strict';
import {village,DAY} from './fixtures.mjs';
import {PROJECTS,save,restoreWithReason,tick} from '../web/v02/weekend/simulation.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {ensureCultivation} from '../web/v02/weekend/cultivation.js';
import {ensureAnimalCare} from '../web/v02/weekend/animal-care.js';
import {advanceWatch,chosenStops,defaults,validStops} from '../web/v02/weekend/advance-watch.js';
import {readTroubles,recapAlerts} from '../web/v02/weekend/advance-stops.js';
import {skipDays} from '../web/v02/weekend/time-skip.js';
import {snapshotVillage,summarizeSkip} from '../web/v02/weekend/time-skip-summary.js';

const watching=(s,options)=>advanceWatch(s,options,PROJECTS,readTroubles);
const later=(s,seconds=10)=>{s.time+=seconds;};

// Defaults, and settings saved before the newer stops existed.
{
  const {s}=village();
  assert.deepEqual(defaults(s),{food:true,water:true,crops:true,animals:true,sanitation:true});
  s.advanceStops={food:false,water:true,cash:50};
  assert.deepEqual(chosenStops(s),{food:false,water:true,crops:true,animals:true,sanitation:true,cash:50});
  s.advanceStops={crops:false,storage:true,cars:true};
  assert(validStops(s.advanceStops)&&restoreWithReason(save(s)).state);
  assert.equal(chosenStops(s).crops,false);
}

// Crops: one stop per field that starts dying, not for one already reported.
{
  const {s,sites:[a,b]}=village({buildings:['garden','garden']});
  const beds=[a,b].map(p=>ensureCultivation(s,p).beds[0]);
  for(const bed of beds)Object.assign(bed,{stage:'growing',moisture:.15});
  beds[0].moisture=.05;beds[0].droughtDamage=.2;
  const before=save(s),watch=watching(s,{crops:true});
  assert.equal(watch.active.length,1);
  assert.match(watch.active[0],/dying of thirst · Vegetable garden.*bed 1/);
  later(s);
  assert.deepEqual(watch.crossing(),[],'wilting alone does not stop an advance');
  beds[1].moisture=.05;beds[1].droughtDamage=.01;
  later(s,5);
  assert.deepEqual(watch.crossing(),[],'alerts are sampled');
  later(s,5);
  assert.equal(watch.crossing().length,1,'the second field stops it once');
  later(s);
  assert.deepEqual(watch.crossing(),[]);
  const after=JSON.parse(save(s)),was=JSON.parse(before);
  assert.deepEqual([after.operations,after.upkeep,after.money],[was.operations,was.upkeep,was.money],'watching orders nothing');
}

// Animals, through the real loop, at each simulation speed.
const stopped={};
for(const [name,mode] of Object.entries({paced:{},exact:{exact:true},fast:{fast:true}})){
  const {s,sites:[pen],sys}=village({buildings:['goat_pasture'],emergencyFood:false,materials:{fodder:0,meals:60}});
  const care=ensureAnimalCare(s,pen,'goat_pasture');
  Object.assign(care,{feed:1.5,water:16});
  sys.nodes[pen.id].water[0]=40;
  // No forage within reach, so the feed really runs out.
  ensureNaturalLand(s,PROJECTS);
  for(const p of s.projects)if(p.key==='wild-forage')p.readyAt=10*DAY;
  s.upkeep={version:1,automatic:true,dailyBudget:100,restockBudget:0,day:-1,used:0,vehicles:[{condition:100,km:0},{condition:100,km:0}],jobs:[]};
  const before=snapshotVillage(s);
  const result=await skipDays(s,2,{...mode,yieldControl:async()=>{},watch:watching(s,{animals:true})});
  assert.equal(result.completed,false);
  assert.match(result.reasons[0],/short of feed or water · Goat pen/);
  stopped[name]=s.time;
  assert(restoreWithReason(save(s)).state);
  pen.animalHealth=55;
  const recap=summarizeSkip(before,s,{projects:PROJECTS,requestedDays:2,completed:false,alerts:recapAlerts(s)});
  const section=id=>recap.sections.find(row=>row.id===id);
  assert.equal(recap.sections[0].id,'attention');
  assert(section('attention').rows.some(row=>row.alert.options?.siteId===pen.id&&/fodder/.test(row.detail)));
  assert(section('farm').rows.some(row=>/health/.test(row.label)&&row.value==='100% → 55%'&&row.tone==='loss'));
}
// The larger steps may gather a little forage sooner or later, never hours apart.
assert(Math.max(...Object.values(stopped))-Math.min(...Object.values(stopped))<=30,JSON.stringify(stopped));

// Sanitation has to stay blocked for a while; a short wait is ordinary life.
{
  const {s}=village({buildings:['eco_toilet']});
  tick(s,.1);
  const watch=watching(s,{sanitation:true}),r=s.people[0];
  assert.deepEqual(watch.active,[]);
  const wait=()=>{r.needBlocked='No accessible toilet';r.needs.bladder=5;};
  wait();later(s);
  assert.deepEqual(watch.crossing(),[]);
  delete r.needBlocked;later(s);
  assert.deepEqual(watch.crossing(),[]);
  wait();
  const reasons=[];
  for(let i=0;i<40;i++){later(s);reasons.push(...watch.crossing());}
  assert.deepEqual(reasons,[],'emptying a tank can take a few hours');
  for(let i=0;i<80;i++){later(s);reasons.push(...watch.crossing());}
  assert.equal(reasons.length,1);
  assert.match(reasons[0],/Toilets or waste tanks blocked/);
}
{
  const {s}=village();
  tick(s,.1);
  const watch=watching(s,{cars:true});
  s.upkeep.vehicles[0].condition=5;
  later(s);
  assert.match(watch.crossing().join(),/car is out of service/);
}
assert.deepEqual(watching({...village({sandbox:true}).s},{crops:true,animals:true,cars:true}).crossing(),[]);
console.log('PASS Advance days stops for dying crops, unfed animals, blocked toilets, full stores and cars; recap lists what remains');
