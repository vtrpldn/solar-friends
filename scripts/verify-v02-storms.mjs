// Storms and dry spells: the same save meets the same weather, preparation pays, saves round-trip.
import assert from 'node:assert/strict';
import {village,addSite,advance,DAY,HOUR} from './fixtures.mjs';
import {PROJECTS,save,restore,restoreWithReason,chooseStorm,chooseDrySpell,tick} from '../web/v02/weekend/simulation.js';
import {stormOn,stormNow,stormOptions,exposure,FIRST_STORM_DAY,mulchNeed,decisionDue} from '../web/v02/weekend/storms.js';
import {calendar,weatherAt} from '../web/v02/weekend/weather.js';
import {ensureCultivation,cultivationStep,finishFarmJob} from '../web/v02/weekend/cultivation.js';
import {BIOMES,DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';

const gaps=[];
for(const biome in BIOMES){
  const {s}=village({seed:11});
  applySettings(s,{...DEFAULT_SETTINGS,biome});
  const days=[];
  for(let d=0;d<365;d++){
    const storm=stormOn(s,d);
    assert.deepEqual(storm,stormOn(s,d),'a storm depends on the seed and day alone');
    if(!storm)continue;
    assert(d>=FIRST_STORM_DAY,'the first days stay calm');
    assert(storm.severity>=.3&&storm.severity<=1);
    assert.equal(calendar(storm.start+1).absoluteDay,d);
    assert(weatherAt(s,storm.start+1).rainMmPerHour>.05,'a storm arrives with the rain');
    if(days.length)gaps.push(d-days.at(-1));
    days.push(d);
  }
  console.log(biome,days.length,'storms a year, first on days',days.slice(0,4).map(d=>d+1).join(', '));
  assert(days.length>0&&days.length<60);
}
assert(Math.min(...gaps)>=2);

// The village of the check, moved to the eve of a storm.
function eve(change=()=>{}){
  const {s,sites:[kitchen,garden]}=village({seed:42,buildings:['kitchen','garden'],materials:{food:200},wood:40});
  let day=FIRST_STORM_DAY,storm;
  while(!(storm=stormOn(s,day)))day++;
  tick(s,.1);
  s.time=storm.start-20*HOUR;
  for(const b of ensureCultivation(s,garden).beds)Object.assign(b,{crop:'corn',stage:'growing',growth:.5,moisture:.8});
  change(s,storm);
  advance(s,{seconds:.3});
  return {s,storm,kitchen,garden};
}
function through(choice){
  const {s,storm,kitchen,garden}=eve();
  assert.equal(decisionDue(s),'storm');
  assert.equal(s.storms.active.start,storm.start);
  const wood=s.wood,cost=stormOptions(s,PROJECTS)[choice]?.wood||0;
  if(choice){
    assert.equal(chooseStorm(s,choice),'');
    assert.equal(s.wood,wood-cost);
    if(cost)assert.notEqual(chooseStorm(s,choice),'','preparation is paid once');
  }
  assert.equal(stormNow(s),null);
  s.time=storm.start+HOUR;advance(s,{seconds:.2});
  assert.deepEqual(stormNow(s),{severity:storm.severity,secured:choice==='secure'});
  const copy=restoreWithReason(save(s));
  assert(copy.state??restore(save(s)),'a save in the middle of a storm loads');
  const worn=kitchen.condition??100;
  s.time=storm.end;advance(s,{seconds:.2});
  assert.equal(s.storms.active,null);
  assert.equal(s.storms.history[0].day,storm.day);
  assert(restore(save(s)));
  return {wear:worn-kitchen.condition,loss:garden.cultivation.beds[0].stormDamage};
}
const plain=through(null),secured=through('secure'),covered=through('crops');
assert(plain.wear>5&&secured.wear<plain.wear*.4,'tied-down buildings keep their condition');
assert(plain.loss>.05&&covered.loss<plain.loss*.3,'covered beds keep their crop');
assert.equal(secured.loss,plain.loss);assert.equal(covered.wear,plain.wear);
{ // A standing order prepares for later storms on its own.
  const {s}=eve(s=>{(s.storms??={version:1,active:null,last:-1,history:[]}).standing='secure';});
  assert.equal(s.storms.active.choice,'secure');
}
{ // Trees around a building take the edge off the wind.
  const {s}=village({seed:42}),site=addSite(s,'kitchen',{x:40,z:60});
  s.projects=s.projects.filter(p=>p.id===site.id);
  const open=exposure(s,site,PROJECTS,1),key=Object.keys(PROJECTS).find(k=>PROJECTS[k].kind==='wild-tree');
  for(let i=0;i<8;i++)addSite(s,key,{x:36+i,z:57});
  assert(Math.abs(open-exposure(s,site,PROJECTS,1)-.5)<1e-9);
}
{ // Battered beds lose the same share at harvest, once.
  const pick=damage=>{
    const {s,sites:[p]}=village({seed:91,buildings:['garden']}),b=ensureCultivation(s,p).beds[0];
    Object.assign(b,{crop:'greens',stage:'harvestable',growth:1,ripeAt:s.time,standingBiomassKg:20,stormDamage:damage});
    const op={farm:{bed:0,action:'harvest'}};finishFarmJob(s,p,op);
    return (op.harvestOutput.greens||0)+p.harvestRemainder.greens;
  };
  assert(Math.abs(pick(.3)/pick(0)-.7)<1e-9);
}
{ // A dry spell is announced once, and mulch slows the beds' drying.
  const {s,sites:[garden]}=village({seed:12,buildings:['garden'],materials:{food:200,scraps:50}});
  applySettings(s,{...DEFAULT_SETTINGS,biome:'caatinga'});
  s.materials.scraps=50;
  tick(s,.1);
  for(const b of ensureCultivation(s,garden).beds)Object.assign(b,{stage:'growing',growth:.2,irrigation:false,moisture:.8});
  for(let d=FIRST_STORM_DAY;d<200&&!s.storms.dry;d++){s.time=d*DAY;s.storms.active=null;advance(s,{seconds:.2});for(const b of garden.cultivation.beds)Object.assign(b,{stage:'growing',droughtDamage:0,drySeconds:0,moisture:.8});}
  assert.equal(decisionDue(s),'dry');
  const kg=mulchNeed(s,PROJECTS),before=s.materials.scraps,bare=structuredClone(garden.cultivation.beds[0]);
  assert(kg>0);assert.equal(chooseDrySpell(s,'mulch'),'');
  assert.equal(s.materials.scraps,before-kg);
  assert.equal(mulchNeed(s,PROJECTS),0);
  assert(restore(save(s)));
  const mulched=garden.cultivation.beds[0].evaporated;
  cultivationStep(s,DAY,()=>false,PROJECTS);
  const used=garden.cultivation.beds[0].evaporated-mulched;
  Object.assign(garden.cultivation.beds[0],bare);
  cultivationStep(s,DAY,()=>false,PROJECTS);
  assert(used<(garden.cultivation.beds[0].evaporated-bare.evaporated)*.85);
}
{ // Corrupt storm records are refused; sandbox has no storms.
  const {s}=eve();
  for(const spoil of [w=>w.active.severity=2,w=>w.active.choice='run',w=>w.standing='x',w=>w.history=[{}]]){
    const data=JSON.parse(save(s));spoil(data.storms);
    assert.equal(restore(JSON.stringify(data)),null,String(spoil));
  }
  const sand=village({seed:42,sandbox:true}).s;sand.time=20*DAY;advance(sand,{seconds:.2});
  assert.equal(sand.storms,undefined);
}
console.log('PASS storm calendar, preparation, damage, dry spells and saves');
