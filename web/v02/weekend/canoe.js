// Simulation and renderer sample the same crossing, in metres from the
// pier centre. The only clock is village time, including pause and reload.
import {MOORING,fishingLane} from './sea-lane.js';
import {isFishing,netOpen} from './marine.js';

const clamp=x=>Math.max(0,Math.min(1,x));
function ease(x){const u=clamp(x);return u*u*(3-2*u);}
const mix=(a,b,t)=>a+(b-a)*t;
const pi=Math.PI;
const names={
  board:'Boarding canoe', out:'Rowing out to sea', cast:'Casting',
  fish:'Fishing offshore', haul:'Hauling in the catch', turn:'Turning for home',
  home:'Rowing home', align:'Turning alongside', berth:'Mooring canoe', land:'Stepping onto the pier',
};
const stages=Object.keys(names);
export function voyageLabel(c){
  if(c.leisure)return 'Pleasure paddle · '+names[c.stage];
  if(c.stage==='cast')return c.net?'Setting the net':'Casting a line';
  if(c.stage==='haul' && !c.caught)return c.net?'Retrieving the net':'Reeling in';
  return names[c.stage];
}
const turnPoint=c=>Math.min(3.8,c.distance*.68);
function duration(c){
  switch(c.stage){
    case 'board':case 'land':return 3.8;
    case 'out':return 2.2+c.distance/1.68;
    case 'cast':return 2.45;
    case 'fish':return Infinity;
    case 'haul':return 2.55;
    case 'turn':case 'align':return 3.6;
    case 'home':return 2.2+(c.distance-turnPoint(c))/1.68;
    case 'berth':return 4.8;
  }
}

// A short acceleration, steady pull, then a glide. The stroke contributes
// a small surge to the hull with no drift in the total distance.
function leg(t,length,seconds,stroke){
  const ramp=Math.min(2,seconds*.42);
  const coast=seconds-t;
  const speed=length/(seconds-ramp);
  const fraction=clamp(Math.min(t,coast)/ramp);
  const d=t<ramp ? .5*t*t/ramp : coast<ramp ? seconds-ramp-.5*coast*coast/ramp : t-ramp/2;
  return {along:speed*d-.037*Math.sin(stroke)*fraction*fraction,speed:speed*fraction};
}

export function canoePose(c,time) {
  const t=Math.max(0,time-c.at), seconds=duration(c);
  const u=clamp(t/seconds),w=ease(u),stage=c.stage;
  const stroke=(time-c.start)*2*pi/1.65;
  const far=c.distance,near=turnPoint(c);
  let along=0,speed=0,heading=0,rowing=0,cast=0,fishing=0,step=1;
  switch(stage){
    case 'board':step=u;break;
    case 'out':{
      const path=leg(Math.min(t,seconds),far,seconds,stroke);
      along=path.along;speed=path.speed;
      rowing=ease((along-.95)/2.6)*ease((seconds-t)/1.95);
      break;
    }
    case 'cast':along=far;fishing=ease(u/.38);cast=ease((u-.22)/.78);break;
    case 'fish':along=far;fishing=cast=1;break;
    case 'haul':along=far;fishing=ease((1-u)/.36);cast=ease(1-u/.83);break;
    case 'turn':along=far;heading=pi*w;rowing=.95*Math.sin(pi*w);break;
    case 'home':{
      const path=leg(Math.min(t,seconds),far-near,seconds,stroke);
      along=far-path.along;speed=path.speed;
      heading=pi;rowing=ease(t/1.35)*ease((seconds-t)/1.95);
      break;
    }
    case 'align':along=near;heading=pi*(1+w);rowing=.44*Math.sin(pi*w);break;
    case 'berth':along=near*(1-w);speed=-6*u*(1-u)*near/seconds;heading=2*pi;break;
    case 'land':step=1-u;break;
  }
  const q=clamp(along/far);
  const yaw=heading+Math.atan(c.drift*6*q*(1-q)/far);
  const x=MOORING.x+c.drift*ease(q),z=MOORING.z+along;
  // Two distinct steps along the deck and across the gunwale. Reverse
  // the same contacts at landing, with hips rising before the first step.
  const across=ease((step-.24)/.44),seat=ease((step-.63)/.37);
  const boarding=ease(step/.28);
  const personX=mix(.62*ease(step/.31),x-.04*Math.sin(yaw),across);
  const personZ=mix(3+.86*ease(step/.33),z-.04*Math.cos(yaw),across);
  const tug=Math.max(0,Math.sin((time-c.start)*1.17))**10;
  return {x,z,yaw,speed,time,stroke,rowing,seat,boarding,across,step,personX,personZ,
    fishing,cast,net:c.net,bite:tug*cast,range:c.castRange,caught:!!c.caught,stage,u};
}

// `work` is what is left of the set, so a crew never rows out for a tide that
// closes before the net is full.
export function netTripPossible(s,p,work=1){
  const lane=fishingLane(s,p);
  if(!lane)return false;
  const travel=['board','out','cast'].reduce((t,stage)=>t+duration({...lane,stage}),0);
  return netOpen(s.time)&&netOpen(s.time+travel+Math.max(1,work));
}
export function canPaddle(s,r,p){
  return !s.rain && r.energy>=65 && Math.min(r.needs.hunger,r.needs.hydration,r.needs.bladder,r.needs.bowels)>55 &&
    !s.people.some(a=>a.canoe?.site===p.id) && !s.operations?.some(o=>!o.done&&o.site===p.id) && fishingLane(s,p);
}
export function paddle(s,r,p){
  const lane=canPaddle(s,r,p);
  if(!lane)return;
  r.canoe={site:p.id,stage:'board',at:s.time,start:s.time,leisure:true,...lane};
  r.x=p.x+1;r.z=p.z+4;r.walk=[];r.target=null;r.moveSpeed=0;r.action='produce';
  r.downtime=null;r.lastPaddle=s.time;
}
export function launchCanoe(s,r,p,op){
  const lane=fishingLane(s,p);
  if(!lane)return false;
  // A resting worker may still hold a reference to an unfinished net.
  // Once a replacement boards, only the new crew may resume that order.
  for(const other of s.people)if(other!==r && other.operation===op.id)other.operation=null;
  r.canoe={site:p.id,stage:'board',at:s.time,start:s.time,net:op.recipe==='tide_net',...lane};
  r.x=p.x+1;r.z=p.z+4;r.target=null;r.walk=[];r.moveSpeed=0;
  r.action='produce';op.status=voyageLabel(r.canoe);
  return true;
}

export function canoeTurn(s,r,dt,work) {
  const c=r.canoe, op=s.operations?.find(o=>o.id===r.operation);
  const p=s.projects.find(p=>p.id===c.site);
  const seconds=duration(c);
  if(c.stage==='fish'){
    // An unfinished set keeps its progress and reservation until the next
    // tide. Even an empty boat has to get back before its crew can leave.
    const needs=r.needs;
    const recall=(c.net&&!netOpen(s.time))||r.energy<25||needs.bladder<8||needs.bowels<8||
      !s.infrastructure.nodes[p.id].enabled;
    if(!recall)work(s,r,dt,op,p);
    if(recall||op.phase==='return'){
      c.caught=op.phase==='return';
      c.stage='haul';c.at=s.time;
    }
  }else{
    if(!c.leisure)r.work+=dt;
    r.energy=Math.max(0,r.energy-dt*((c.stage==='out'||c.stage==='home') ? .085 : .032));
    if(s.time-c.at>=seconds){
      if(c.stage==='land'){
        r.x=p.x+1;r.z=p.z+4;
        delete r.canoe;
        r.cargo=!!c.caught;
        r.action=c.caught?'carry':'idle';
        if(!c.caught)r.operation=null;
        if(c.leisure){r.needs.fun=Math.min(100,r.needs.fun+18);return;}
        op.status=c.caught?'Carrying catch home':'Waiting to resume fishing';
        return;
      }
      c.at+=seconds;
      c.stage=c.leisure&&c.stage==='out'?'turn':stages[stages.indexOf(c.stage)+1];
    }
  }
  const pose=canoePose(c,s.time);
  r.x=p.x+1+pose.personX/2;
  r.z=p.z+2.5+pose.personZ/2;
  if(!c.leisure)op.status=voyageLabel(c);
}

// Aboard assignments, unlike ordinary walking routes, must survive a save.
// Reject unpaired crew, duplicate boats and invalid or out-of-bounds routes.
export function validCanoes(s){
  const occupied=new Set();
  for(const r of s.people){
    const c=r.canoe;
    if(c===undefined)continue;
    if(!c||!stages.includes(c.stage)||occupied.has(c.site)||r.tentPhase||r.sleepUntil||r.outsideWork||
      r.action!=='produce'||r.cargo||![c.start,c.at].every(Number.isFinite)||
      c.start<0||c.start>c.at||c.at>s.time||s.time-c.at>=duration(c)+1)return false;
    const p=s.projects.find(p=>p.id===c.site);
    const op=s.operations?.find(o=>o.id===r.operation);
    if(!p||p.key!=='fishing-pier'||p.removal)return false;
    if(c.leisure){if(op||c.caught||c.net||['cast','fish','haul'].includes(c.stage))return false;}
    else if(!op||op.site!==c.site||op.done||
      !isFishing(op.recipe)||c.net!==(op.recipe==='tide_net')||
      op.phase!==(c.caught?'return':'process')||(c.caught&&stages.indexOf(c.stage)<stages.indexOf('haul')))return false;
    const lane=fishingLane(s,p);
    if(!lane||lane.distance!==c.distance||lane.drift!==c.drift||lane.castRange!==c.castRange)return false;
    const pos=canoePose(c,s.time);
    if(Math.abs(r.x-p.x-1-pos.personX/2)>.01||Math.abs(r.z-p.z-2.5-pos.personZ/2)>.01)return false;
    occupied.add(c.site);
  }
  return true;
}
