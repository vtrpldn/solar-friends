import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {DEFAULT_SETTINGS,applySettings} from '../web/v02/weekend/world-settings.js';
import {PROJECTS,route,plan,placementError,buildingOperatingStatus,queueProduction,
  materialCount,save,restoreWithReason,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {coastAt} from '../web/v02/weekend/coast-layout.js';
import {pierRow,onPier,fishStock,netOpen,netWindow} from '../web/v02/weekend/marine.js';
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
advanceUntil(s,()=>pier.work>=PROJECTS[key].work,{seconds:3*DAY,dt:.5,message:'build fishing pier'});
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
};

// Avoid extra catches from automatic food orders during this check.
s.foodReserveDays=0;
// Start both jobs at low tide. The net reserves fish even as it waits.
s.time=Math.ceil(s.time/(12.4*HOUR))*12.4*HOUR;
assert(!netOpen(s.time));
assert.match(netWindow(s.time),/opens in 4h/);
assert.match(netWindow(s.time+6.2*HOUR),/closes in 2h/);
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
  const net=site===second;
  advanceUntil(s,()=>job(site).work>0,{seconds:DAY,dt:.5,message:'start fishing'});
  assert.equal(netOpen(s.time),net,'line works at low tide, net waits for high water');
  const r=worker(site);
  assert(onPier(s,r.x,r.z,PROJECTS));
  const before=fishStock(s).stock,started=s.time;
  let progress=job(site).work;
  advanceUntil(s,()=>{
    if(net && job(site).work>progress)assert(netOpen(s.time),'net work only progresses in high water');
    progress=job(site).work;
    return job(site).phase==='return';
  },{seconds:2*DAY,dt:.5,message:'land catch'});
  const expected=Math.min(capacity,before+daily*(s.time-started)/DAY)-amount;
  assert(Math.abs(s.fishery.kg-expected)<1e-8,'subtract each catch once, allowing recovery while working');
  assert.equal(s.fishery.at,s.time);
  assert.equal(fishStock(s).reserved,net?0:5);

  // Follow this food lot through a reload and its exact delivery tick.
  const [{expires,n}]=job(site).foodOutput.food;
  assert.equal(n,amount);
  const stored=()=>s.foodStorage.lots.food.find(l=>l.expires===expires);
  advance(s,{seconds:1});
  assert(worker(site)?.cargo);
  const pending=fishStock(s);
  reload();
  assert.deepEqual(fishStock(s),pending);
  assert(!stored(),'fish still in transit');
  let stock;
  advanceUntil(s,()=>{
    if(job(site).done)return true;
    stock=materialCount(s,'food');
  },{seconds:3*HOUR,dt:.5,message:'carry catch to storage'});
  assert.equal(stored()?.n,amount);
  assert.equal(materialCount(s,'food'),stock+amount);
}

s.time=s.fishery.at+DAY;
assert.equal(fishStock(s).stock,s.fishery.kg+capacity/8);
s.time+=8*DAY;
assert.equal(fishStock(s).available,capacity);
console.log('PASS pier construction and access, shared fishing reservations, tides, catch delivery, reload and recovery');
