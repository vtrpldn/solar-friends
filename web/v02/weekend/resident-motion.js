import {siteMotion} from './site-actions.js';
// Conversation participants alternate speaking and listening as their visit progresses.
// Supportive conversations do not use the lighthearted laughter variation.
export function dialogueBeat(elapsed){
 return Math.floor((elapsed-1.6)/3.5);
}
export function conversationMotion(r) {
 const task=r.needTask;
 if(task?.kind!=='social')return null;
 if(!task.elapsed)return 'look';
 if(task.elapsed<1.6)return 'wave';
 if(task.conversation?.album && task.elapsed<11)
   return task.conversation.lead===r.id?'showPage':'listen';
 const turn=dialogueBeat(task.elapsed)%2;
 const first=task.conversation?.lead ?? (r.id<task.partner?r.id:task.partner);
 const speaking=(r.id===first?0:1)===turn;
 if(!speaking)return 'listen';
 return task.conversation?.kind==='interest' && task.elapsed>=12 && task.elapsed<14 ? 'laugh' : 'chat';
}

// A damped turn follows the short arc through ±π. The eyes follow the new
// heading first, then settle back as the shoulders catch up. Integrating the
// spring analytically keeps the same response at different frame rates.
export function turnResident(actor,target,seconds,immediate=false) {
  const body=actor.rotation, state=actor.userData;
  if(immediate) {
    body.y=target;
    state.yawRate=state.glance=0;
    return 0;
  }
  const diff=target-body.y;
  const error=Math.atan2(Math.sin(diff),Math.cos(diff));
  const rate=15, decay=Math.exp(-rate*seconds);
  const slope=(state.yawRate||0)-rate*error;
  const step=error+(slope*seconds-error)*decay;
  state.yawRate=((state.yawRate||0)-rate*slope*seconds)*decay;
  body.y+=step;
  const lead=Math.max(-.52,Math.min(.52,(error-step)*.7));
  const glance=state.glance||0;
  return state.glance=glance+(lead-glance)*(1-Math.exp(-22*seconds));
}

// A visit's elapsed time is updated on simulation ticks. Subtract the
// unrendered fraction for smooth, locally timed gestures between ticks.
export function gestureTime(r,motion,clock,lag,index) {
  const task=r.needTask, rest=r.downtime;
  const elapsed=Math.max(0,(task?.elapsed ?? rest?.elapsed ?? 0)-lag);
  const slot=task?.slot ?? rest?.slot ?? 0;
  if(motion==='kick' && (task||rest)?.slot!=null)return clock+slot*2;
  if(motion==='highFive')return Math.max(0,rest.sharedTime-lag-12);
  if(motion==='pat')return Math.max(0,rest.sharedTime-lag-11);
  if(rest?.local && rest.arrived && !r.walk.length)return rest.sharedTime?Math.max(0,rest.sharedTime-lag):elapsed;
  switch(motion) {
    // The partners' steps, drum responses and tabletop turns share a clock.
    case 'showPage': case 'write': case 'photo': case 'sketch': return elapsed;
    case 'rede': case 'ginga': case 'embaixadinhas': case 'cafe': case 'terere': case 'chimarrao': return elapsed;
    case 'violao': case 'dance': return clock;
    case 'dominoes': return clock+slot*3;
    case 'drum': return clock+slot*.15;
    case 'pickup': case 'put-down': {
      const progress=r.handling ? (clock-r.handling.start)/1.15
        : (r.unpack.wait-lag)/(motion==='pickup'?1.2:.8);
      return Math.max(0,Math.min(1,progress));
    }
    case 'drink': return 4.74*Math.min(1,elapsed/task.duration);
    case 'wave': return elapsed;
    case 'laugh': return Math.max(0,elapsed-12);
    case 'listen': case 'chat':
      if(task?.kind==='social')return Math.max(0,elapsed-1.6)%3.5;
      break;
    case 'yawn': case 'neck-stretch': return elapsed;
    case 'shoulder-roll': return Math.max(0,elapsed-7);
    case 'stretch': if(rest)return Math.max(0,elapsed-14); break;
    case 'eat': if(task)return elapsed; break;
  }
  return clock+index*.7;
}

// Pick one visible activity. Travel takes priority over a job that has
// already been assigned, but a handoff finishes before the next step.
const crops=new Set(['garden','greenhouse','orchard','quintal','grove','coffee']);
const fieldwork=new Set(['coop','goat_pasture','compost','apiary']);
export function residentAction(r,upkeep,batch,recipe,downtime,seated) {
  if(r.handling)return r.handling.lifting?'pickup':'put-down';
  const hauling=r.cargo || (r.action==='roadwork' && r.trackEnd) || r.unpack?.phase==='carry' || (upkeep?.partsPaid && !upkeep.work && !upkeep.waterPaid);
  if(r.walk.length && !hauling && r.downtime?.kind==='bringCoffee')return 'trayWalk';
  if(r.walk.length && !hauling && r.downtime?.kind==='hang')return 'washWalk';
  if(r.walk.length)return hauling?'carry-walk':'walk';
  if(r.unpack?.wait>0)return r.unpack.phase==='carry'?'put-down':'pickup';
  if(r.cargo)return 'carry';
  const task=r.needTask;
  if(task?.animation) {
    if(task.private)return 'duck-walk';
    if(task.kind==='hydration')return 'drink';
    return conversationMotion(r) || task.animation;
  }
  if(downtime)return downtime;
  if(seated)return 'sit';
  if(r.action==='wash')return 'wash';
  if(upkeep?.care || upkeep?.soil || batch?.farm)return 'tend';
  if(upkeep?.target && upkeep.work>0)return 'tighten';
  if(r.action==='produce' && batch){
    const motion=siteMotion(recipe,batch.recipe,batch.work);
    if(motion)return motion;
  }
  if(recipe?.kind==='wild-tree')return 'chop';
  if(crops.has(recipe?.kind))return batch.waterPaid && batch.work<5.9 ? 'water' : 'tend';
  if(recipe?.gathering || fieldwork.has(recipe?.kind))return 'tend';
  if(['build','produce','install','service'].includes(r.action))return 'work';
  if(r.action==='roadwork')return 'tend';
  if(['look','stretch','chat','breathe'].includes(r.action))return r.action;
  return 'idle';
}
