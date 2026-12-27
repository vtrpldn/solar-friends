import assert from 'node:assert/strict';
import {DAY,HOUR,village} from './fixtures.mjs';
import {PROJECTS,save,restoreWithReason,tick,nearestRiverAccess,createWeekend,chooseCamp,enableFastNavigation} from '../web/v02/weekend/simulation.js';
import {ensureFoodStorage} from '../web/v02/weekend/food-storage.js';
import {CAST} from '../web/v02/residents/roster.js';
import {neighbourhoodSpeech,neighbourhoodStep,socialChoices,circleEnded,footballBeat} from '../web/v02/weekend/neighbourhood.js';
import {neighbourhoodProps} from '../web/v02/residents/neighbourhood-motion.js';
import {createResident,animateResident} from '../web/v02/residents/rig.js';

const observed=new Set();
function stock(s){
  for(const [i,r] of s.people.entries()){
    r.x=30+i%5;r.z=25+Math.floor(i/5);r.energy=95;
    for(const key of Object.keys(r.needs))r.needs[key]=95;
  }
  // Food that keeps, so nobody leaves to sell cooked meals before they spoil.
  for(const lot of ensureFoodStorage(s).lots.meals)lot.expires=s.time+3*3200;
  for(const id of ['earth','stone','logs','bamboo'])s.materials[id]=99;
}
function watch(s,seconds){
  for(let i=0;i<seconds*10;i++){
    tick(s,.1);
    for(const r of s.people){
      const a=r.downtime;
      if(!a?.arrived || !a.local)continue;
      if(a.kind==='laundry' && a.washed && a.elapsed<.15){
        const tank=s.infrastructure.nodes[a.site];
        assert(tank.water[0]<=4 && tank.water[2]>=3.2);
        observed.add('washWater');
      }
      if(!a.circle || a.sharedTime>1)observed.add(a.kind);
      if(a.circle && a.sharedTime>1 && !circleEnded(s,a)){
        assert(a.count>=2);
        assert(Number.isFinite(a.facing.x+a.facing.z));
      }
      const text=neighbourhoodSpeech(r);
      if(text)assert(!text.includes('undefined'));
    }
  }
  const restored=restoreWithReason(save(s));
  assert(restored.state,restored.reason);
}
for(const [time,keys,duration] of [[400,[],180],[740,[],400],[740,['hammock','wash-station','clothesline'],320],[1280,['fire-circle'],60],[16400,['fire-circle'],400]]){
  const {s,sites,sys}=village({time,buildings:keys.map((key,i)=>({key,x:34+i*4,z:25}))});
  stock(s);
  // Keep the last founder off the fire itself.
  if(keys.includes('fire-circle'))for(const r of s.people)r.z=27;
  if(keys.includes('wash-station'))sys.nodes[sites[1].id].water[0]=8;
  watch(s,duration);
  if(keys.includes('clothesline')){
    assert.equal(sites[2].hungAt,undefined);
    assert.equal(sites[2].washDay,0);
    assert(observed.has('washWater'));
  }
}
for(const key of ['truco','rede','laundry','hang','collectWash','grill','fireSong'])
  assert(observed.has(key),'missing activity '+key);
{
  const {s}=village({time:420});
  stock(s);
  const [r,peer]=s.people;
  const bank=nearestRiverAccess(s,r);
  Object.assign(r,bank);
  const api={sites:[],catalog:PROJECTS,river:a=>nearestRiverAccess(s,a)};
  s.weather={temperatureC:31};s.rain=false;
  const select=()=>socialChoices(s,r,0,api,0,()=>0);
  for(const p of s.people.slice(1))p.sleepUntil=s.time+100;
  assert(!select().some(c=>c.circle));
  delete peer.sleepUntil;
  Object.assign(peer,{x:r.x+1,z:r.z});
  const host=select().find(a=>a.kind==='banho');
  assert(host);
  r.downtime={...host,target:bank,anchor:bank,arrived:true,elapsed:11};
  peer.downtime={...r.downtime,target:{...bank,z:bank.z+1},place:1};
  for(let i=0;i<100;i++)neighbourhoodStep(s,r,r.downtime,.1,api);
  assert.equal(r.downtime.animation,'swim');
  assert(Number.isFinite(r.downtime.waterX));
  assert.deepEqual({x:r.x,z:r.z},bank);
  r.downtime=null;
  assert(circleEnded(s,peer.downtime));
  s.rain=true;
  assert(!select().some(c=>c.circle));
  assert(footballBeat(8.1).goal && !footballBeat(12.1).goal);
}
{
  const s=createWeekend(42,CAST);
  chooseCamp(s,'entrance');enableFastNavigation(s);s.time=740;stock(s);
  watch(s,55);
}
// Stock the same group for different free periods. Nobody is assigned a pastime.
for(const [day,hour,kind,z=25] of [
  [0,16,'chairs'],[13,10,'football',30],[12,9,'peteca',31],[12,10,'capoeira',31],[68,9,'frevo'],
  [12,14,'repente'],[5,14,'samba'],[5,18,'peDeSerra']
]){
  const {s}=village({time:day*DAY+(hour-9)*HOUR+5});
  stock(s);
  for(const r of s.people){
    r.z=z;
    r.idleCycle=r.id==='caua'?2:0;
    r.thermosRound=2*day+Number(hour>=10);
  }
  const singers=new Set(),lines=new Set();
  let attended=false;
  for(let frame=0;frame<480;frame++){
    tick(s,.1);
    for(const r of s.people){
      const a=r.downtime;
      if(a?.kind!==kind || !(a.sharedTime>3))continue;
      attended=true;
      if(kind==='repente' && a.sharedTime>=6 && neighbourhoodSpeech(r))singers.add(r.id);
      if(kind==='chairs' && neighbourhoodSpeech(r))lines.add(neighbourhoodSpeech(r));
      assert(r.inviteAfter>s.time);
    }
  }
  assert(attended,kind);
  if(kind==='repente')assert.equal(singers.size,2);
  if(kind==='chairs')assert(lines.size<=3);
}
{
  const {s}=village({time:740});
  stock(s);
  s.rain=false;s.weather={temperatureC:24};
  const choices=(i,cycle)=>socialChoices(s,s.people[i],i,{sites:[],catalog:PROJECTS},cycle,()=>0);
  const stage=new Set(['frevo','peDeSerra','repente','samba','capoeira']);
  for(let i=0;i<s.people.length;i++)for(let cycle=0;cycle<30;cycle++)
    assert(!choices(i,cycle).some(c=>stage.has(c.kind)));
  s.time=68*DAY+5;
  assert(choices(2,0).some(c=>c.kind==='frevo'));
  s.weather.temperatureC=35;
  assert(!choices(2,0).some(c=>c.kind==='frevo'));
  s.weather.temperatureC=24;
  s.people[0].musicBreakUntil=s.time+100;
  assert(!choices(2,0).some(c=>stage.has(c.kind)));
  delete s.people[0].musicBreakUntil;
  s.community={events:[{phase:'running',kind:'course'}]};
  assert(!choices(2,0).some(c=>c.circle));
}
for(const id of CAST){
  const {rig}=createResident(id);
  for(const action of ['frevo','frevoLeft','sanfona','triangle','zabumba','volley','volleyBack','meiaLua','esquiva','berimbau','pandeiro','cards','slam','chairTalk','chairListen','wade','swim','clap','sing','rede','redeNap','kick','guard','goal','protest','grill','trayWalk','washWalk','scrub','peg','unpeg','fold','sweep','offer','pluck','walk']){
    for(const time of [.08,.55,1.1,4.3])animateResident(rig,action,time,.25);
    rig.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),id+' '+action));
  }
  for(const key of neighbourhoodProps)assert(!rig[key]?.visible,key);
}
console.log('PASS autonomous gatherings, rain, laundry, river, interruptions, 20 residents and prop transitions');
