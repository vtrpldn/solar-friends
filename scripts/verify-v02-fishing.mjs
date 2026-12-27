import {setChosenWork} from '../web/v02/weekend/resident-control.js';
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {PROJECTS,route,plan,placementError,buildingOperatingStatus,queueProduction,
  materialCount,save,restoreWithReason,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {coastAt,TIDE_PERIOD} from '../web/v02/weekend/coast-layout.js';
import {pierRow,onPier,fishStock,netOpen,netWindow} from '../web/v02/weekend/marine.js';
import {fishRecovery} from '../web/v02/weekend/nature-benefits.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {autoConnectUtilities} from '../web/v02/weekend/auto-utilities.js';

const key='fishing-pier';
let {s}=village({seed:17,camp:'shade',emergencyFood:false,materials:{bamboo:12,hardware:8,roofing:4}});
applySettings(s,{...DEFAULT_SETTINGS,coast:'ocean',oceanReach:32});
ensureNaturalLand(s,PROJECTS);
autoConnectUtilities(s,PROJECTS);

// Build one pier from materials. Its deck only becomes a walkway when complete.
const x=30,z=pierRow(x,s.landSeed),deck={x:x+1,z:z+4};
assert(coastAt(deck.x,deck.z,0,s.landSeed));
assert.equal(route(s,s.stock,deck),null);
assert.match(placementError(s,key,x,z-1),/waterline/);
assert.match(placementError(s,key,x,z,null,1),/waterline/);
assert.equal(plan(s,key,x,z),'');
const pier=s.projects.at(-1);
assert.match(placementError(s,'hydro',x,z-6),/buoy/);
assert.equal(route(s,s.stock,deck),null);
advanceUntil(s,()=>pier.work>=PROJECTS[key].work,{seconds:12*DAY,dt:.5,message:'build fishing pier'});
assert(route(s,s.stock,deck));
assert.equal(route(s,deck,{...deck,z:deck.z+1}),null,'cannot walk off the pier into the ocean');

const next={x:42,z:pierRow(42,s.landSeed)};
assert.equal(placementError(s,key,next.x,next.z),'');
const first=pier.id,second=addSite(s,key,next).id;
autoConnectUtilities(s,PROJECTS);
const job=site=>s.operations.find(o=>o.site===site);
const worker=site=>s.people.find(r=>r.operation===job(site).id);
const reload=()=>{
  const {state,reason}=restoreWithReason(save(s));
  assert(state,reason);
  s=state;
  enableFastNavigation(s);
  hold();
};
// One trip at a time: with free hands, the net could go out during the line trip.
let lineOnly=false;
const hold=()=>{for(const r of s.people)setChosenWork(r,lineOnly?{thing:job(first)}:null);};

// Avoid extra catches from automatic food orders during this check.
s.foodReserveDays=0;
// Start both jobs at low tide. The net reserves fish even as it waits.
s.time=Math.ceil(s.time/TIDE_PERIOD)*TIDE_PERIOD;
assert(!netOpen(s.time));
assert.match(netWindow(s.time),/opens in 4h/);
assert.match(netWindow(s.time+TIDE_PERIOD/2),/closes in 2h/);
assert.equal(queueProduction(s,second,'tide_net'),'');
const {state:scarce,reason}=restoreWithReason(save(s));
assert(scarce,reason);
scarce.fishery={kg:6,at:scarce.time};
assert.equal(fishStock(scarce).available,1);
assert.match(queueProduction(scarce,first,'line_fish'),/recover/);
scarce.fishery.kg=-1;
assert.equal(restoreWithReason(save(scarce)).reason,'fishery');

assert.equal(queueProduction(s,first,'line_fish'),'');
advance(s,{seconds:2});
assert.equal(buildingOperatingStatus(s,s.projects.find(p=>p.id===second)).state,'Queued for high tide');
assert(!worker(second));
assert.equal(job(second).work,0);
const {capacity,daily,reserved}=fishStock(s);
assert.equal(capacity,35);
assert.equal(reserved,7);

for(const [site,amount] of [[first,2],[second,5]]){
  const net=site===second,p=s.projects.find(p=>p.id===site);
  // A tired crew turns back, which the retreat below covers on its own.
  for(const r of s.people)r.energy=Math.max(r.energy,70);
  lineOnly=!net;hold();
  const crew=()=>s.people.find(r=>r.canoe?.site===site),stage=()=>crew()?.canoe?.stage;
  function reach(step){
    advanceUntil(s,()=>stage()===step,{seconds:step==='board'?DAY:30,dt:.5,message:step});
    assert(!crew().cargo && !crew().walk.length,'stay aboard until tied up');
  }
  function resume(){
    const snapshot=()=>{
      const {id,x,z,canoe,operation}=crew();
      return {id,x,z,canoe,operation,work:job(site).work,fish:fishStock(s)};
    };
    const before=snapshot();
    reload();
    assert.deepEqual(snapshot(),before,'same crew, voyage, position, progress and stock after reload');
  }

  reach('board');
  assert(onPier(s,crew().x,crew().z,PROJECTS));
  reach('out');
  advance(s,{seconds:4});
  assert(crew().z>p.z+5 && !onPier(s,crew().x,crew().z,PROJECTS));
  const damaged=JSON.parse(save(s));
  damaged.people.find(r=>r.canoe?.site===site).canoe.distance+=1;
  assert.equal(restoreWithReason(JSON.stringify(damaged)).reason,'canoe voyage');
  resume();
  reach('cast');
  assert.equal(job(site).work,0);
  reach('fish');
  assert.equal(netOpen(s.time),net,'line works at low tide, net waits for high water');
  assert(coastAt(crew().x,crew().z,0,s.landSeed) && crew().z>p.z+10,'cast well offshore');
  assert.equal(route(s,s.stock,{x:Math.round(crew().x),z:Math.round(crew().z)}),null);

  advance(s,{seconds:2});
  assert(job(site).work>0);
  if(net){
    // Exercise a retreat without advancing the main trip past its window.
    const {state:falling,reason}=restoreWithReason(save(s));
    assert(falling,reason);
    enableFastNavigation(falling);
    const r=falling.people.find(r=>r.id===crew().id);
    const order=falling.operations.find(o=>o.id===r.operation);
    falling.time=Math.ceil(falling.time/TIDE_PERIOD)*TIDE_PERIOD;
    advance(falling,{seconds:1});
    assert.equal(r.canoe.stage,'haul');
    assert(!r.canoe.caught);
    advanceUntil(falling,()=>!r.canoe,{seconds:40,message:'return with an empty net'});
    assert(onPier(falling,r.x,r.z,PROJECTS) && !r.cargo);
    assert.equal(order.work,job(site).work);
    assert.equal(fishStock(falling).reserved,amount);
    assert.deepEqual(falling.fishery,s.fishery,'no catch when the tide interrupts the set');
  }

  // A resident may return empty to rest. Only work at sea advances the
  // same order, and a net can only advance during the high tide window.
  const before=fishStock(s).stock,started=s.time;
  let progress=job(site).work;
  advanceUntil(s,()=>{
    if(job(site).work>progress){
      if(net)assert(netOpen(s.time),'net work only progresses in high water');
      assert(stage()==='fish'||stage()==='haul');
      assert(crew().z>p.z+10 && !crew().cargo);
    }
    progress=job(site).work;
    return job(site).phase==='return';
  },{seconds:2*DAY,dt:.5,message:'haul catch aboard'});
  assert.equal(stage(),'haul');
  assert(crew().canoe.caught);
  const expected=Math.min(capacity,before+daily*(s.time-started)/DAY)-amount;
  assert(Math.abs(s.fishery.kg-expected)<1e-8,'subtract each catch once, allowing recovery while working');
  assert.equal(s.fishery.at,s.time);
  assert.equal(fishStock(s).reserved,net?0:5);

  // Catch belongs to the canoe until the crew steps back onto the deck.
  const atCatch={...s.fishery};
  const [{expires,n}]=job(site).foodOutput.food;
  assert.equal(n,amount);
  const stored=()=>s.foodStorage.lots.food.find(l=>l.expires===expires);
  resume();
  reach('turn');
  reach('home');
  advance(s,{seconds:4});
  resume();
  reach('align');
  reach('berth');
  reach('land');
  assert(!stored());
  const carrier=crew();
  advanceUntil(s,()=>!stage(),{seconds:5,message:'step back onto the deck'});
  assert(onPier(s,carrier.x,carrier.z,PROJECTS) && carrier.cargo);
  assert.equal(carrier.action,'carry');
  advanceUntil(s,()=>carrier.z<p.z-2,{seconds:30,dt:.5,message:'carry fish off the pier'});
  assert(carrier.cargo && !stored());
  const pending=fishStock(s);
  reload();
  const walker=s.people.find(r=>r.id===carrier.id);
  assert(walker.cargo && walker.action==='carry');
  assert.deepEqual([walker.x,walker.z,walker.operation],[carrier.x,carrier.z,job(site).id]);
  assert.deepEqual(fishStock(s),pending);
  assert(!stored(),'fish still in transit');

  // Follow this food lot through its exact delivery tick.
  // The shelf merges arrivals within one game hour, keeping the
  // earliest expiry. A shellfish delivery can land in this same bucket.
  const storedByDeadline=()=>s.foodStorage.lots.food.reduce((n,l)=>
    n+(l.expires<=expires&&expires-l.expires<HOUR?l.n:0),0);
  let stock,prior;
  advanceUntil(s,()=>{
    if(job(site).done)return true;
    assert(walker.operation===job(site).id && walker.cargo,'same fisher carries the catch to storage');
    assert(!stored());
    stock=materialCount(s,'food');prior=storedByDeadline();
  },{seconds:3*HOUR,dt:.5,message:'carry catch to storage'});
  assert(Math.hypot(walker.x-s.stock.x,walker.z-s.stock.z)<3,'delivered at the village stores');
  assert.equal(storedByDeadline()-prior,amount,'whole catch arrives without extending the shelf life');
  assert.equal(materialCount(s,'food'),stock+amount);
  assert.equal(s.projects.find(p=>p.id===site).extracted,amount);
  assert.deepEqual(s.fishery,atCatch,'no second harvest during the trip home');
}

s.time=s.fishery.at+DAY;
// How fast the stock returns follows river health and bank cover (nature-benefits.js).
assert.equal(fishStock(s).stock,Math.min(capacity,s.fishery.kg+capacity/24*fishRecovery(s)));
s.time+=60*DAY;
assert.equal(fishStock(s).available,capacity);
console.log('PASS pier construction, canoe trips, fishing reservations, tides, physical delivery, reload and recovery');
