// Refusing, approving and pacing purchases under an agreement, cutbacks without a vote, and pits off paths.
import assert from 'node:assert/strict';
import {village,addSite,advance,DAY,HOUR} from './fixtures.mjs';
import {authorize,closeProposal,defaults,found} from '../web/v02/weekend/commons.js';
import {setFoodPlan} from '../web/v02/weekend/community-actions.js';
import {save,restoreWithReason,supplyRun,queueSanitation,tick,PROJECTS} from '../web/v02/weekend/simulation.js';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';

const purchase=s=>s.commons.queue.find(p=>p.type==='purchase');
const reload=s=>{const {state,reason}=restoreWithReason(save(s));assert.ok(state,reason);return state;};
const stocked=(rules={})=>{
 const {s}=village({story:true,money:20000,buildings:['tarp-stores']});
 assert.ok(found(s,{...defaults(),...rules}));
 return s;
};
{
 let s=stocked({target:'Buy no food'});
 Object.assign(s,{emergencyFood:true,foodReserveDays:5,foodPurchaseBudget:500});
 for(let t=0;t<DAY&&!purchase(s);t++)tick(s,1);
 const first=purchase(s);
 assert.ok(first,'the planner asks to stock up');
 assert.equal(first.proposer,'Automatic','not attributed to the player');
 closeProposal(s,first,'Withdrawn');
 s=reload(s);
 for(let t=0;t<2*DAY;t++){tick(s,1);assert.ok(!purchase(s),'a refusal holds');}
 assert.equal(supplyRun(s,'food',null,false,true),false);
 assert.equal(purchase(s)?.proposer,'Player','the player can still ask');
}
{
 let s=stocked({limit:100});
 s.emergencyFood=false;
 advance(s,{seconds:12*HOUR,dt:1});
 assert.equal(supplyRun(s,'wood',null,false,true),false);
 const {id}=purchase(s),cash=s.money;
 authorize(s,purchase(s));
 advance(s,{seconds:60,dt:1});
 assert.match(purchase(s).status,/shops open/);
 assert.ok(purchase(s).delegate,'the approval stands overnight');
 assert.equal(s.money,cash);
 s=reload(s);
 advance(s,{seconds:14*HOUR,dt:1});
 assert.ok(!s.commons.queue.some(p=>p.id===id),'the order goes out in the morning');
 assert.equal(s.commons.decisions.find(d=>d.id===id).result.startsWith('Agreed'),true);
}
for(const period of [7,28,90]){
 const s=stocked({period});
 const c=s.commons,limit=c.rules.limit*100,refused=day=>{
  s.time=day*DAY;c.queue=[];
  supplyRun(s,'wood',null,false,true);
  return !!purchase(s);
 };
 c.supplies={period:c.since,cents:limit-1};
 assert.ok(refused(c.since+2),'the week is spent');
 assert.equal(refused(c.since+7),period===7,'a longer review renews the allowance weekly');
}
{
 const s=stocked();
 s.foodReserveDays=3;
 assert.equal(setFoodPlan(s,'foodReserveDays',1),'');
 assert.equal(s.foodReserveDays,1);
 assert.equal(setFoodPlan(s,'emergencyFood',false),'');
 assert.equal(s.emergencyFood,false);
 assert.equal(setFoodPlan(s,'foodPurchaseBudget',20,260),'');
 assert.equal(s.commons.queue.length,0);
 assert.match(setFoodPlan(s,'emergencyFood',true),/Roda/);
 assert.match(setFoodPlan(s,'foodReserveDays',4),/Roda/);
 assert.match(setFoodPlan(s,'foodPurchaseBudget',500,260),/Roda/);
 assert.deepEqual([s.emergencyFood,s.foodReserveDays,s.foodPurchaseBudget],[false,1,20]);
}
{
 const {s,sites:[toilet]}=village({story:true,buildings:['toilet']});
 for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++){
  const at={x:toilet.x+x,z:toilet.z+z};
  if(x>=0&&x<2&&z>=0&&z<2||s.projects.some(p=>p.x===at.x&&p.z===at.z))continue;
  addSite(s,'road',at);
 }
 syncInfrastructure(s,PROJECTS);
 const n=s.infrastructure.nodes[toilet.id];
 n.water[2]=n.capacity[2]*.95;n.water[3]=n.capacity[3]*.95;
 assert.equal(queueSanitation(s,toilet.id),'');
 for(let i=0;i<3*DAY&&!Object.keys(s.disposal||{}).length;i+=10)advance(s,{seconds:10,dt:1});
 const [pit]=Object.values(s.disposal||{});
 assert.ok(pit,'the tank is still emptied');
 assert.ok(!s.projects.some(p=>p.key==='road'&&p.x===pit.x&&p.z===pit.z),'the pit is off the path');
}
console.log('PASS refusals, after-hours approvals, weekly allowance, cutbacks and pit siting');
