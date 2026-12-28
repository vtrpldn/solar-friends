import assert from 'node:assert/strict';
import {village,advance} from './fixtures.mjs';
import {choose} from '../web/v02/weekend/roda-choices.js';
import {ensureCommunity} from '../web/v02/weekend/village-life.js';
import {save,restoreWithReason,fieldPlacementError,planField,PROJECTS} from '../web/v02/weekend/simulation.js';
import {adoptRules,authorize,canHaul,councilStep,defaults,evaluate,found,gate,implement,review,revise,standingTrial} from '../web/v02/weekend/commons.js';
import {DAY,HOUR} from '../web/v02/weekend/weather.js';

function charter(rules={}){
 const {s}=village({story:true,camp:'clearing',seed:0});
 assert.ok(found(s,{...defaults(),...rules}));
 return s;
}
function roundTrip(s){
 const result=restoreWithReason(save(s));
 assert.ok(result.state,result.reason);
 return result.state;
}
function propose(s,...args){
 assert.match(gate(s,...args),/^For the village to decide/);
 return s.commons.queue.at(-1);
}
// Everyone sits down over one plan, or the whole agenda is heard on the next tick.
const everyone=s=>s.people.map(r=>r.id);
const sit=(s,p,ids=everyone(s))=>evaluate(s,p,ids);
const hear=(s,ids=everyone(s))=>{s.commons.session={present:ids};advance(s,{seconds:1});};
{
 const s=charter({reserve:500});
 councilStep(s,assert.fail,()=>{});
 const p=s.commons.queue.find(v=>v.type==='rota');
 assert.ok(p&&s.commons.roster.includes(p.proposer),'a resident initiates relief during shortage');
 assert.equal(evaluate(s,p),false,'nothing is said before a meeting');
 assert.deepEqual(p.replies,{});
 const back=roundTrip(s);
 advance(back,{seconds:24,dt:1});
 assert.deepEqual(back.commons.assigned,[],'no rota without a meeting');
 hear(back);
 const c=roundTrip(back).commons;
 assert.deepEqual(c.assigned,p.args[0]);
 assert.equal(c.decisions[0].proposer,p.proposer);
 assert.ok(c.decisions[0].reasons.length);
}
{
 // One objection holds a plan. A change to the agreement is decided the same way
 // and does not rewrite what an earlier plan was asked under.
 const s=charter();
 const p=propose(s,'rota',[[]],['spending','water'],'Irrigation rota');
 sit(s,p);
 p.replies.iara='Keep a full day of water.';
 assert.equal(evaluate(s,p),false);
 assert.deepEqual(p.results,{spending:'Held',water:'Held'});
 const r=propose(s,'rules',[{...defaults(),reserve:30}],['rules'],'Keep 30 L');
 assert.ok(sit(s,r));
 implement(s,r,proposal=>adoptRules(s,proposal));
 assert.equal(s.commons.rules.reserve,30);
 assert.equal(p.rules.reserve,15,'old agreement binds old business');
 const member=s.people[0];
 revise(s,p,[[member.id]]);
 member.farewell={};
 assert.equal(sit(s,p),false);
 assert.ok(!p.eligible.includes(member.id));
 delete member.farewell;
 assert.equal(sit(s,p,everyone(s).filter(id=>id!==member.id)),false,'a duty needs its own person at the meeting');
 assert.equal(p.replies[member.id],undefined);
 assert.match(p.status,/Needs a yes from/);
}
{
 const s=charter();
 const r=s.people[0];
 const p=propose(s,'rota',[[r.id]],['work'],'Name a carrier');
 r.outsideJobEnabled=true;
 s.commons.work[r.id]={missed:1};
 assert.equal(sit(s,p),false,'the others cannot force a named worker');
 assert.match(p.replies[r.id],/missed a shift/);
 s.commons.assigned=[r.id];
 r.outsideJobEnabled=false;
 assert.ok(canHaul(s,r));
 assert.ok(!canHaul(s,s.people[1]));
 r.outsideWork={phase:'away'};
 assert.ok(!canHaul(s,r));
}
{
 const s=charter({limit:100});
 const args=['wood'];
 assert.equal(gate(s,'purchase',args,['spending'],'Materials',99),'','below the limit nobody is asked');
 const p=propose(s,'purchase',args,['spending'],'Materials',150);
 assert.ok(sit(s,p));
 let within;
 implement(s,p,()=>{within=gate(s,'purchase',args,['spending'],'Materials',160);return gate(s,'purchase',args,['spending'],'Materials',200);});
 assert.equal(within,'','a small rise keeps the agreement');
 assert.match(p.failure,/price rose/);
 assert.equal(s.commons.history.length,0);
 assert.equal(p.delegate,false);
 authorize(s,p);
 p.args[0]='stone';
 assert.equal(restoreWithReason(save(s)).state,null,'mismatched mandate is invalid');
 implement(s,p,assert.fail);
 assert.equal(p.delegate,false);
}
{
 let s=charter({trialCells:18,reserve:0,limit:250});
 const size=[3,6],plan={crops:['greens'],rotation:'rest',irrigation:false};
 let spot;
 for(let z=44;!spot&&z<54;z++)for(let x=42;!spot&&x<54;x++)if(!fieldPlacementError(s,x,z,size))spot=[x,z,size,0,plan];
 assert.ok(spot);
 assert.ok(standingTrial(s,...spot,100));
 assert.equal(planField(s,...spot),'');
 s=roundTrip(s);
 assert.equal(s.commons.trials.length,1);
 assert.equal(s.commons.trials[0].once,true);
 assert.equal(standingTrial(s,...spot,100),false);
 const id=s.commons.trials[0].site;
 assert.equal(gate(s,'resize',[id,[3,7]],['land'],'Resize'),'','resizing is everyday work');
 const p=propose(s,'resize',[id,[3,7]],['land','spending'],'Resize',300);
 assert.ok(sit(s,p));
 s.projects.find(site=>site.id===id).x++;
 implement(s,p,assert.fail);
 assert.match(p.failure,/site changed/);
}
for(const zero of [true,false]){
 const {s}=village({story:true,zero,emergencyFood:false});
 const item={topic:'food',speaker:'iara',backers:[]};
 ensureCommunity(s).agenda=[item];
 found(s,{...defaults(),target:'Buy no food'});
 const outcome=choose(s,item,'stock',PROJECTS);
 if(zero){
  assert.equal(outcome,'');
  assert.equal(s.emergencyFood,true,'emergency groceries bypass deliberation');
 }else{
  assert.match(outcome,/^For the village to decide/);
  assert.equal(s.emergencyFood,false);
  const p=s.commons.queue[0];
  assert.equal(sit(s,p),false);
  assert.match(p.replies.iara,/no-buying/);
 }
}
for(const period of [7,28,90]){
 const s=charter({target:'Village crops eaten',share:60,period});
 const c=s.commons;
 s.time=(period+1)*DAY;
 s.fieldNotes={days:Array.from({length:period+1},(_,day)=>({day,complete:day>0,diet:{grown:3,bought:2},
  dining:{missed:0},foodBought:0,river:.95,grid:day,used:2*day}))};
 c.work.iara={missed:1,water:2*HOUR};
 c.work.bento={water:2*HOUR};
 review(s);
 const row=c.reviews[0];
 assert.equal(row.achieved,true);
 assert.equal(row.completeDays,period);
 assert.equal(row.actual,60);
 assert.ok(row.dissent.some(v=>v.startsWith('Iara ')));
 assert.ok(!row.dissent.some(v=>v.startsWith('Bento ')));
 assert.equal(c.next,period*2+1);
 const p=propose(s,'judgment',[row.day,'Kept'],['work'],'Review');
 assert.equal(sit(s,p),false);
 assert.match(p.replies.iara,/missed paid work/);
}
console.log('PASS initiatives, charter changes, personal consent, signed scope, one harvest, evidence and dissent');
