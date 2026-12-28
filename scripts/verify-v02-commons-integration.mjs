import assert from 'node:assert/strict';
import {ensureCommunity,bookFavour} from '../web/v02/weekend/village-life.js';
import {village,HOUR,DAY,advance} from './fixtures.mjs';
import {supplyRun,save,restoreWithReason,PROJECTS,placementError} from '../web/v02/weekend/simulation.js';
import {found,authorize} from '../web/v02/weekend/commons.js';
import {setShift} from '../web/v02/weekend/shift-roster.js';
import {depositWaste,settlePits} from '../web/v02/weekend/sanitation.js';
import {groundRect,inheritSoil} from '../web/v02/weekend/soil-memory.js';
import {surveyReaches,treatmentFactor} from '../web/v02/weekend/river-reaches.js';
import {createEcovillage,ECOVILLAGES} from '../web/v02/weekend/ecovillages.js';
import {infrastructureStep} from '../web/v02/weekend/infrastructure.js';

function load(s){
 const {state,reason}=restoreWithReason(save(s));
 assert.ok(state,reason);
 return state;
}
{
 const {s}=village({story:true,grid:false});
 found(s);
 assert(supplyRun(s,'wood'));
 const after=load(s),cash=after.money;
 assert.equal(supplyRun(after,'wood'),false);
 assert.equal(after.money,cash);
 const p=after.commons.queue.find(p=>p.type==='purchase');
 assert(p&&p.cap<50000&&p.cap+after.commons.supplies.cents>=50000);
 assert.equal(authorize(after,p),'');
 const r=after.people.find(r=>r.id==='bento');
 after.commons.assigned=[r.id];
 assert.equal(setShift(after,r,8),false);
 assert(!r.outsideJobEnabled);
 assert(load(after).commons.queue.some(p=>p.type==='shift'));
}
{
 // A rotated 1.2 x 2 m bed overlaps 60% of its former footprint.
 const center={x:7,z:8},bed={w:1.2,d:2,moisture:1,fertility:1};
 const ground={[groundRect({},bed,center)]:{moisture:0,fertility:0}};
 inheritSoil(ground,groundRect({rotation:1},bed,center),bed);
 assert.equal(bed.moisture,.4);
 assert.equal(bed.fertility,.4);
 const second={moisture:1,fertility:1};
 inheritSoil(ground,groundRect({},bed,center),second);
 assert(Math.abs(second.moisture-.6)<1e-9);
 assert.deepEqual(ground,{});
}
{
 const {s}=village({story:true,grid:false});
 const n={id:0,capacity:[0,0,0,1500],water:[0,0,0,1500]};
 const location={x:47,z:44};
 for(let i=0;i<4;i++){
  s.time=i*DAY;n.water[3]=1500;
  assert.equal(depositWaste(s,n,location),1500);
 }
 n.water[3]=1500;
 assert.equal(depositWaste(s,n,location),0);
 assert.equal(n.water[3],1500);
 assert.match(placementError(s,'well',48,44),/pit/);
 s.time=90*DAY;settlePits(s,s.time);
 assert.equal(s.disposal[0].settled,1500);
 assert.equal(s.disposal[0].litres,4500);
 assert.equal(depositWaste(s,n,location),1500);
 assert.equal(s.disposal[0].litres,6000);
}
{
 const s={rain:true,nature:{clean:1,quality:1}};
 const far=Array(36).fill({z:40}),near=Array(8).fill({z:3});
 for(let i=0;i<48;i++)surveyReaches(s,far,[{z:3,kg:200}]);
 assert(treatmentFactor(s,3)<1&&treatmentFactor(s,11)<1&&treatmentFactor(s,40)===1);
 const before=s.nature.reaches[0].quality;
 surveyReaches(s,near,[{z:3,kg:20}]);
 const protectedValue=s.nature.reaches[0].clean;
 surveyReaches(s,far,[{z:3,kg:20}]);
 assert(s.nature.reaches[0].clean<protectedValue);
 for(let i=0;i<48;i++)surveyReaches(s,near,[]);
 assert.equal(treatmentFactor(s,3),1);
 assert(s.nature.reaches[0].quality<before);
 for(let i=0;i<24*120;i++)surveyReaches(s,near,[]);
 assert(s.nature.reaches[0].quality>before);
}
for(const clean of [1,0]){
 const s=createEcovillage(ECOVILLAGES[0],'story'),sys=s.infrastructure;
 s.nature={...s.nature,clean,quality:clean,reaches:{}};
 const pumps=Object.values(sys.nodes).filter(n=>n.kind==='water-pump');
 assert.equal(pumps.length,2);
 for(const n of pumps)n.water[0]=0;
 for(const l of sys.links)if(l.kind==='fresh')l.enabled=false;
 const before=s.hydrology?.account.riverExtracted||0;
 infrastructureStep(s,PROJECTS,HOUR/4);
 const delta=s.hydrology.account.riverExtracted-before;
 assert(Math.abs(delta-(clean?24:2.4))<1e-6);
 assert(Math.abs(pumps.reduce((v,n)=>v+n.water[0],0)-delta)<1e-6);
 assert.equal(sys.account.treatedRiver||0,clean?0:delta);
 if(!clean)assert(sys.account.treatmentKWh>0&&sys.account.treatmentKWh<=sys.account.consumed);
 console.log({clean,delta,treatmentKWh:sys.account.treatmentKWh||0});
}
console.log('PASS shared supply allowance, water duties, rotated beds, pit service, runoff and powered treatment');
{
 const {gate}=await import('../web/v02/weekend/commons.js');
 const {requestDayShift}=await import('../web/v02/weekend/outside-work.js');
 const {s}=village({story:true,zero:true,materials:{food:19},buildings:['home-shared']});
 found(s);
 const home=s.projects.find(p=>p.key==='home-shared');
 for(const [i,id] of ['joana','davi','marina'].entries()){
  assert.match(gate(s,'welcome',[id,home.id,0],['membership','water'],'Invite '+id),/Roda/);
  const projected=s.commons.queue.at(-1).reasons.join(' ');
  assert(projected.includes((18+i*3)+' portions'),projected);
  if(i)assert(projected.includes('Short by '+(i*3-1)+' portions'),projected);
 }
 assert.equal(s.community?.arrivals?.length||0,0);
 const r=s.people[0];s.commons.assigned=[r.id];
 assert.equal(requestDayShift(s,r),false);
 assert(!r.dayShiftBooked);
 assert.equal(load(s).commons.queue.at(-1).type,'dayShift');
 console.log('PASS invitation scenarios without double booking and one-off duty conflicts');
}
{
 const {setFoodPlan,setMaintenance}=await import('../web/v02/weekend/community-actions.js');
 const {defaults,evaluate}=await import('../web/v02/weekend/commons.js');
 const {s}=village({story:true,grid:false});
 found(s,{...defaults(),target:'Buy no food',limit:100});
 const before=s.money;
 assert.equal(supplyRun(s,'food'),false);
 assert.equal(before,s.money);
 assert.equal(evaluate(s,s.commons.queue[0]),false);
 assert.match(setFoodPlan(s,'foodReserveDays',3),/Roda/);
 assert.notEqual(s.foodReserveDays,3);
 assert.match(setMaintenance(s,0,'maintainFresh',false),/Roda/);
 assert.equal(load(s).commons.queue.length,3);
 const {s:empty}=village({story:true,zero:true});
 found(empty,{...defaults(),target:'Buy no food',limit:100});
 assert(supplyRun(empty,'food'));
 assert.equal(empty.commons.queue.length,0);
 console.log('PASS grocery promise, emergency exception, recurring commitments');
}
{
 // Both tanks count towards one household floor, including when water
 // passes through the cistern before it reaches a bed.
 const {autoConnectUtilities}=await import('../web/v02/weekend/auto-utilities.js');
 const {householdWater}=await import('../web/v02/weekend/reserve.js');
 const {s,sites:[a,b,target],sys}=village({story:true,buildings:['water','well','garden']});
 for(const n of Object.values(sys.nodes))n.water[0]=n.id===b.id?16:n.id===a.id?2:0;
 autoConnectUtilities(s,PROJECTS);
 found(s);
 assert.equal(householdWater(s),18);
 infrastructureStep(s,PROJECTS,30);
 assert.equal(sys.nodes[target.id].water[0],3);
 assert.equal(householdWater(s),15);
 infrastructureStep(s,PROJECTS,30);
 assert.equal(sys.nodes[target.id].water[0],3);
}
{
 const {advance}=await import('./fixtures.mjs');
 const {planField,fieldCost,fieldPlacementError}=await import('../web/v02/weekend/simulation.js');
 const {s}=village({story:true,seed:0,camp:'clearing'});
 s.deliveryOnly=false;
 const size=[4,3],plan={crops:['radish'],irrigation:false};
 const solo=fieldCost(s,size,plan);
 assert(supplyRun(s,'wood'));
 found(s);
 const x=Array.from({length:10},(_,i)=>42+i).find(x=>!fieldPlacementError(s,x,44,size));
 assert.match(planField(s,x,44,size,0,plan),/Roda/);
 const proposal=s.commons.queue[0],cash=s.money;
 assert(solo*100>proposal.cap);
 // Everyone already replied before the car started home.
 proposal.replies=Object.fromEntries(s.people.map(r=>[r.id,'yes']));
 assert.equal(authorize(s,proposal),'');
 s.trip.phase='inbound';
 advance(s,{seconds:4,dt:1});
 assert.match(proposal.failure,/limit|increased/);
 assert(!s.projects.some(p=>p.key==='field'));
 assert(!s.operations?.some(o=>o.farm));
 assert.equal(s.money,cash);
 console.log('PASS pipe conservation and expired free ride');
}

// Swap the same reciprocal obligation between two weekday workers.
for(const id of ['bento','nina']){
 const {s}=village({story:true});
 const workers=s.people.filter(r=>['bento','nina'].includes(r.id));
 for(const r of workers)r.outsideJobEnabled=true;
 found(s);
 ensureCommunity(s).farms.acude.owed=1;
 assert(bookFavour(s,workers.find(r=>r.id===id),'acude'));
 advance(s,{seconds:5*HOUR,dt:1});
 const resumed=load(s);
 advance(resumed,{seconds:HOUR,dt:1});
 const work=resumed.commons.work;
 assert.equal(work[id].missed,1);
 assert(work[id].foregone>0&&work[id].reciprocal>0&&!work[id].paid);
 const other=work[workers.find(r=>r.id!==id).id];
 assert(other.paid>0&&!other.missed&&!other.foregone);
 console.log('PASS reciprocal work replaces one paid shift',id,work[id].foregone);
}
