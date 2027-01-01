// Toilets hold and receive realistic amounts, and a better toilet means fewer trips to empty one.
import assert from 'node:assert/strict';
import {village,DAY,advance} from './fixtures.mjs';
import {PROJECTS,save,restoreWithReason,queueSanitation} from '../web/v02/weekend/simulation.js';
import {ensureInfrastructure,syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {CAMP_TANK_L,emptyTanks,emptyingWork,needsEmptying,toiletWaste} from '../web/v02/weekend/sanitation.js';

function week(buildings){
  const {s}=village({firstAid:0,buildings});let trips=0,removed=0;
  for(let i=0;i<7*24;i++){
    advance(s,{seconds:DAY/24});
    const now=s.infrastructure.account.wasteRemoved||0;
    if(now>removed+.01)trips++;
    removed=now;
  }
  return {s,trips};
}
{
  const camp=week([]),better=week(['toilet']);
  assert(camp.trips>=2&&camp.trips<=5,'five people empty a camp latrine every two days or so, got '+camp.trips);
  assert(better.trips<camp.trips,`a private toilet saves trips: ${better.trips} against ${camp.trips}`);
  const toilet=better.s.projects.find(p=>p.key==='toilet'),node=better.s.infrastructure.nodes[toilet.id];
  assert.equal(node.capacity[3],50);
  assert(node.water[3]>5&&node.water[3]<20,'a week of five people leaves its container under half full: '+node.water[3]);
  assert.equal(restoreWithReason(save(better.s)).error??null,null);
}
{
  const {s,sites:[toilet,bed]}=village({buildings:['eco_toilet','banana_treatment']});
  const sys=syncInfrastructure(s,PROJECTS),node=sys.nodes[toilet.id];
  assert.equal(node.capacity[3],400);
  for(const l of sys.links)if(l.kind==='sewage')l.enabled=false;
  assert.equal(toiletWaste(sys,node,'bladder'),0,'urine soaks away');
  sys.links=[{id:sys.nextLink++,kind:'sewage',from:node.id,to:bed.id,work:1,required:1,enabled:true}];
  assert(toiletWaste(sys,node,'bladder')>0,'a sewage pipe takes urine to treatment');
  node.water[2]=13;node.water[3]=20;
  assert(needsEmptying(node));
  assert.equal(emptyTanks(node),13);
  assert.equal(node.water[3],20,'a full handbasin leaves the vault alone');
  assert(!needsEmptying(node));
  assert.equal(queueSanitation(s,node.id),'','an early request still works');
  assert.equal(emptyTanks(node),20);
  node.water[3]=17;const small=emptyingWork(node);node.water[3]=300;
  assert(emptyingWork(node)>small*3,'more waste takes longer');
}
{
  const {s}=village();
  ensureInfrastructure(s).nodes[0].capacity[3]=8;
  assert.equal(ensureInfrastructure(s).nodes[0].capacity[3],CAMP_TANK_L,'older saves get the larger tank');
}
console.log('PASS toilet capacities, urine diversion, fewer emptying trips with a better toilet, and older saves');
