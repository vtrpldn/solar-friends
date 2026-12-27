// The task strip of the first-person HUD: what the action key does here, and the job in hand.
// The rules live in simulation.js and player-work.js; this only words them and draws them.
import {METRES_PER_CELL} from '../library/scale.js';
import {act,jobsInReach,leaveWork,takeUpWork,talkBlocker,talkTo,workStep} from './simulation.js';
import {chosenWork} from './resident-control.js';
import {speech} from './resident-bubbles.js';

export function walkTasks(hud,{paused,refocus,onChange}){
  const panel=hud.querySelector('.walk-task'),button=panel.querySelector('.walk-act');
  const label=button.querySelector('b'),note=panel.querySelector('.walk-note'),drop=panel.querySelector('.walk-drop');
  const others=hud.querySelector('.walk-jobs');
  let s,r,held=null,friend=null,offers=[],press=null,message='',messageUntil=0,lastOthers='';
  const say=text=>{message=text;messageUntil=text?performance.now()+4500:0;};
  const after=refused=>{if(refused)say(refused);onChange();refocus();};
  const take=offer=>{say('');after(takeUpWork(s,r,offer));};
  const talk=()=>{say('');after(talkTo(s,r,friend));};
  drop.onclick=()=>after(leaveWork(s,r));
  const run=()=>{if(r){draw();press?.();}};
  button.onclick=()=>{run();refocus();};

  function draw(){
    const work=chosenWork(r);
    if(held&&held!==work){
      if(held.finished)say(held.kind==='talk' ? ((r.needHistory?.social||0)>held.talks ? 'You and '+held.thing.name+' had a good talk.' : 'The conversation ended early.') : 'Finished: '+held.label);
      onChange();
    }
    held=work||null;
    const step=workStep(s,r),rows=[];
    let text='',detail='';
    press=null;
    if(step){
      const range=step.goal&&Math.round(Math.hypot(step.goal.x-r.x,step.goal.z-r.z)*METRES_PER_CELL);
      const percent=step.progress==null?'':' · '+Math.round(step.progress*100)+'%';
      if(step.kind==='talk'){
        text=step.step;press=()=>after(leaveWork(s,r));
        const mine=speech(s,r),theirs=speech(s,step.thing);
        detail=mine?'You: “'+mine+'”':theirs?step.thing.name+': “'+theirs+'”':(r.needTask?.elapsed>0?step.label:step.thing.name+' is coming over');
      }else if(step.settling)detail=r.handling.lifting?'Lifting the load…':'Setting it down…';
      else if(step.note)detail=step.label+' · '+step.note;
      else if(paused())detail=step.label+' · Resume time to carry on';
      else if(!step.goal)detail=step.label;
      else if(!step.inReach)detail=step.label+' · '+step.step+(range>2?', '+range+' m. Follow the arrow.':', a step closer');
      else{
        text=step.acting?'Stop':step.step;
        press=()=>{act(s,r);draw();};
        detail=step.label+percent+(step.acting?' · Working':'');
      }
    }else{
      const open=offers.filter(o=>!o.blocked);
      if(open.length){
        text=open[0].label;press=()=>take(open[0]);
        rows.push(...open.slice(1,3).map(o=>[o.label,()=>take(o)]));
        if(friend)rows.push(['Talk to '+friend.name,talk]);
      }else if(friend){
        const refusal=talkBlocker(s,r,friend);
        if(refusal)detail=refusal;
        else{text='Talk to '+friend.name;press=talk;}
      }
      if(!text&&offers[0]?.blocked)detail=offers[0].blocked;
    }
    if(performance.now()<messageUntil)detail=message;
    panel.hidden=!text&&!detail;
    button.hidden=!text;
    if(label.textContent!==text)label.textContent=text;
    if(note.textContent!==detail)note.textContent=detail;
    drop.hidden=!step||step.kind==='talk'||!!r.cargo||r.unpack?.phase==='carry';
    const signature=rows.map(([name])=>name).join('/');
    // The handlers read the latest offers, so redraw the buttons only when their words change.
    if(signature!==lastOthers){
      lastOthers=signature;
      others.replaceChildren(...rows.map(([name],i)=>{
        const b=document.createElement('button');
        b.textContent=name;b.onclick=()=>{others.rows[i]?.[1]();};
        return b;
      }));
    }
    others.rows=rows;
  }
  return {
    begin(state,resident){s=state;r=resident;held=chosenWork(r)||null;friend=null;offers=[];lastOthers='-';say('');},
    end(){r=null;press=null;},
    update(nearest){friend=nearest;offers=chosenWork(r)?[]:jobsInReach(s,r);draw();},
    press:run,
    get goal(){return this.working&&chosenWork(r).goal;},
    get working(){return !!chosenWork(r)&&!this.company;},
    get company(){const w=chosenWork(r);return w?.kind==='talk'?w.thing:null;},
  };
}
