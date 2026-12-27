import assert from 'node:assert/strict';
import {village,advanceUntil} from './fixtures.mjs';
import {save,restore,restoreWithReason,PROJECTS,orderCraft,tick} from '../web/v02/weekend/simulation.js';
import {defaults,advanceWatch,validStops} from '../web/v02/weekend/advance-watch.js';
import {skipDays} from '../web/v02/weekend/time-skip.js';
import {provisions,weekSummary} from '../web/v02/weekend/recovery-options.js';
import {followFood,note,observeDay} from '../web/v02/weekend/village-progress.js';
import {register} from '../web/v02/weekend/village-notebook.js';
import {soundLevels} from '../web/v02/weekend/soundscape.js';

const {s,sys}=village({zero:true,money:0,buildings:['kitchen']});
const before=save(s), pantry=provisions(s);
assert.equal(pantry.ready,0);
assert(pantry.q.split&&pantry.q.cost>pantry.q.cash);
assert.match(pantry.lines.join(' '),/Short R/);
assert.match(weekSummary(s).food.value,/^\d+ of \d+ portions covered$/);
assert.equal(save(s),before);
assert.deepEqual(defaults({mode:'sandbox'}),{});
assert(!validStops({food:true,cash:-1}));
for(const n of Object.values(sys.nodes))n.water[0]=0;
const watch=advanceWatch(s,defaults(s),PROJECTS);
assert.deepEqual(watch.active,['No food reserves','No drinking water']);
assert.deepEqual(watch.crossing(),[]);
s.materials.food=1;
sys.nodes[0].water[0]=.5;
assert.deepEqual(watch.crossing(),[]);
s.materials.food=0;
sys.nodes[0].water[0]=.499;
assert.deepEqual(watch.crossing(),watch.active);
assert.deepEqual(watch.crossing(),[]);
for(const [mode,steps] of [[{},10],[{exact:true},1],[{fast:true},1]]){
  const game=village().s;
  const stop=await skipDays(game,1,{...mode,yieldControl:async()=>{},watch:{crossing:()=>['both']}});
  assert.equal(stop.steps,steps);
  assert(!stop.completed);
  assert.deepEqual(stop.reasons,['both']);
  assert(restore(save(game)));
}
const game=village({time:1999}).s;
followFood(game,game.people[0].id);
const copy=restore(save(game));
for(const test of [game,copy]){
  tick(test,1);
  observeDay(test);
  assert.equal(test.fieldNotes.days.length,1);
  assert.equal(test.fieldNotes.concern.met,1);
  assert.match(register(test).join(' '),/midnight/);
}
assert.deepEqual(game.fieldNotes,copy.fieldNotes);
for(let i=0;i<130;i++)note(game,'order','Job '+i);
assert.equal(game.fieldNotes.entries.length,120);
assert(restore(save(game)));
game.fieldNotes.entries[0].people=['not-a-resident'];
assert.equal(restoreWithReason(save(game)).state,null);

const {s:shop,sites:[bench]}=village({sandbox:true,story:true,zero:true,wood:0,materials:{bamboo:2,fibre:3,meals:90},buildings:[{key:'supply-5',x:40,z:39}]});
for(let i=0;i<2;i++)assert.equal(orderCraft(shop,bench.id,'craft_trellis',1,true),'');
assert.equal(shop.operations[0].orderRef,1);
assert.equal(shop.operations[0].part,true);
shop.craftOrders.reverse();
assert.deepEqual(restore(save(shop)).craftOrders.map(o=>o.ref),[2,1]);
const invalid=restore(save(shop));
invalid.craftOrders[0].ref=1;
assert.equal(restore(save(invalid)),null);
advanceUntil(shop,()=>shop.materials.trellis===2,{seconds:7000,dt:.5});
for(const ref of [1,2])assert(shop.fieldNotes.entries.some(e=>e.text.startsWith('Order '+ref+' · batch 1 ·')&&!e.text.includes('component')));
assert(restore(save(shop)));
const actor=game.people[0], point={x:actor.x-32,z:actor.z-32};
game.operations=[{id:741,recipe:'cook',phase:'process',status:'Working'}];
Object.assign(actor,{operation:741,walk:[],needTask:null});
const levels=paused=>soundLevels(game,point,1,paused,{cook:{kind:'kitchen'}},1);
assert.equal(levels(true)[3],0);
assert(levels(false)[3]>0);
game.operations[0].status='Waiting for power';
assert.equal(levels(false)[3],0);
{
  const {DEFAULT_SETTINGS,registerWorld}=await import('../web/v02/weekend/world-settings.js');
  const {shoreZ}=await import('../web/v02/weekend/coast-layout.js');
  const place={...game,landSeed:678};
  const shore=()=>soundLevels(place,{x:0,z:shoreZ(0,678)},1,true,{},1)[2];
  registerWorld(678,{...DEFAULT_SETTINGS,coast:'inland'});
  assert.equal(shore(),0);
  registerWorld(678,{...DEFAULT_SETTINGS,coast:'ocean'});
  assert(shore()>0);
}
{
  const {supplyTrail,toolTrail}=await import('../web/v02/weekend/craft-trace.js');
  const {MATERIALS}=await import('../web/v02/weekend/simulation.js');
  const {s}=village({materials:{tool_heads:0,'carpentry-tools':1}});
  const before=save(s);
  assert.match(toolTrail(s,'carpentry-tools'),/1 available/);
  assert.deepEqual(supplyTrail(s,'tool_heads',MATERIALS),[]);
  assert.equal(save(s),before);
  s.trip={person:'iara',material:'tool_heads',phase:'inbound'};
  assert.match(supplyTrail(s,'tool_heads',MATERIALS)[0],/Paid.*Iara.*inbound/);
  s.trip.saleOnly=true;
  assert.deepEqual(supplyTrail(s,'tool_heads',MATERIALS),[]);
}
console.log('PASS recovery, forecast purity, survival transitions, rearming, clock boundaries, observations, order identity and sound sources');

// Aged fixtures check recording and retention, not years of healthy play.
{
  const {suggestion,acknowledge,validJournal}=await import('../web/v02/weekend/village-progress.js');
  const {DAY}=await import('../web/v02/weekend/weather.js');
  const {s}=village({zero:true});
  followFood(s,'iara');
  const initialMoney=s.money;
  s.time=2000;
  observeDay(s);
  assert.equal(s.fieldNotes.concern.review,1);
  assert.equal(suggestion(s),undefined);
  s.materials.food=15;
  s.time+=DAY;
  observeDay(s);
  const offer=suggestion(s);
  assert.equal(offer.id,'pantry');
  acknowledge(s,offer);
  assert.equal(suggestion(s),undefined);
  assert.equal(s.money,initialMoney);
  assert.equal(s.materials.food,15);
  for(let d=3;d<=21*365;d++){
    s.time=d*DAY-1200;
    observeDay(s);
  }
  assert.equal(s.fieldNotes.years.length,20);
  assert.equal(s.fieldNotes.days.length,365);
  assert(validJournal(s));
  const raw=save(s), loaded=restoreWithReason(raw);
  assert(loaded.state,loaded.reason);
  assert.equal(suggestion(loaded.state),undefined);
  s.fieldNotes.considered.pantry=s.time+1;
  assert(!validJournal(s));
}
{
  const {s}=village({seed:0,sandbox:true,buildings:[{key:'orchard',x:50,z:50}]});
  const {suggestion}=await import('../web/v02/weekend/village-progress.js');
  assert(!suggestion(s));
  advanceUntil(s,()=>s.operations?.some(o=>!o.done&&o.recipe==='fruit'&&o.phase==='return'),{seconds:12800,dt:1});
  assert(!suggestion(s),'fruit at the orchard has not yet reached stores');
  const picked=restore(save(s));
  assert(picked);
  advanceUntil(picked,()=>picked.fieldNotes.orchard!==undefined,{seconds:3200,dt:1});
  assert.equal(suggestion(restore(save(picked))).id,'orchard');
}
{
  const {s}=village({buildings:['supply-5']});
  s.craftOrders=[1,2].map(()=>({recipe:'craft_trellis',site:s.projects.find(p=>p.key==='supply-5').id,total:2,left:2,parts:false}));
  const migrated=restore(save(s));
  assert.deepEqual(migrated.craftOrders.map(o=>o.ref),[1,2]);
  assert.deepEqual(restore(save(migrated)).craftOrders,migrated.craftOrders);
  delete migrated.craftOrders[1].ref;
  assert.equal(restore(save(migrated)),null);
}
{
  const {s}=village({story:true,zero:true,materials:{food:1},emergencyFood:false});
  s.people[0].needs.hunger=1;
  const result=await skipDays(s,1,{fast:true,watch:advanceWatch(s,{food:true},PROJECTS),yieldControl:async()=>{}});
  assert.deepEqual(result.reasons,['No food reserves']);
  assert(!result.completed);
  assert.equal(result.elapsed,result.steps);
  assert.equal(result.target,3200);
  assert(restore(save(s)));
}
{
  const {s}=village();
  let steps=0;
  const result=await skipDays(s,1,{fast:true,yieldControl:async()=>{},watch:{crossing:()=>++steps===3200?['Final crossing']:[]}});
  assert(result.completed);
  assert.equal(result.elapsed,result.target);
  assert.deepEqual(result.reasons,['Final crossing']);
}
{
  const {s}=village({zero:true,food:{food:45},money:1000});
  s.foodReserveDays=7;
  s.foodPolicy={automatic:false};
  const lines=provisions(s).lines.join(' ');
  assert.match(lines,/waits until enough/);
  assert.doesNotMatch(lines,/buying is off/);
}
{
  for(const delta of [0,.01]){
    const {s}=village({time:1999,zero:true,food:{food:15},emergencyFood:false});
    s.foodStorage.lots.food[0].expires=2000+delta;
    followFood(s,'iara');
    const copy=restore(save(s));
    assert(copy);
    for(const state of [s,copy]){
      tick(state,1);
      assert.equal(state.fieldNotes.concern.met,delta?1:undefined);
      assert.equal(state.fieldNotes.days[0].food,delta?15:0);
    }
  }
}
console.log('PASS bounded annual history, voluntary follow-up, orchard delivery, legacy references and final-step stops');
{
  // The first meal is news once, although the daily meal count starts again every midnight.
  const {s}=village({materials:{meals:90}});
  await skipDays(s,3,{fast:true,yieldControl:async()=>{}});
  assert(s.fieldNotes.days.every(d=>d.meals>0));
  assert.equal(s.fieldNotes.entries.filter(e=>/first to eat/.test(e.text)).length,1);
}
{
  // A field of one crop is one line of the week, however many beds it has.
  const {s,sites:[field]}=village({buildings:['field']});
  field.cultivation={beds:[0,1,2].map(id=>({id,crop:'greens',stage:'harvestable',harvestedAt:s.time}))};
  const {coming}=weekSummary(s);
  assert.equal(coming.length,1);
  assert.equal(coming[0].detail,'3 beds ready now');
}
console.log('PASS one first meal and a week told in a few lines');
