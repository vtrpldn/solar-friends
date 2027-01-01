import {isAway} from './away.js';
import {isBaby,isChild} from './family.js';
import {neighbourhoodSpeech} from './neighbourhood.js';
import {everydayLine} from './everyday-life.js';
import {rhythm} from '../residents/roster.js';
import {onFoot,chosenWork} from './resident-control.js';
import {dialogueBeat} from './resident-motion.js';
import {voice,needVoice} from './resident-dialogue.js';
import {residentProject,projectLabel} from './project-ui.js';
import {profileFor} from './resident-personality.js';
import {calendar} from './weather.js';
import {foodPortions} from './food-storage.js';

export function speech(s,r,fast=false){
  if(r.welcome?.phase==='break'){
    const guest=r.id===r.welcome.guest;
    if(guest===(s.time-r.welcome.since>=4))return guest?'Thanks for walking with me.':'This is your place. Take a breather!';
    return;
  }
  const task=r.needTask;
  if(task?.kind==='social'){
    const friend=s.people.find(p=>p.id===task.partner);
    if(!friend?.needTask?.elapsed || friend.needTask.partner!==r.id || friend.walk.length || r.walk.length)return;
    // A walker talks only when the player asked to.
    if([friend,r].some(p=>onFoot(p) && chosenWork(p)?.kind!=='talk'))return;
    const beat=dialogueBeat(Math.min(task.elapsed,friend.needTask.elapsed));
    const script=task.conversation;
    if(beat>=0 && (script?.lead===r.id)===(beat%2===0))return script?.lines?.[beat];
    return;
  }
  if(fast)return;
  if(r.coffeeUntil>s.time && !r.walk.length && ['build','produce','install'].includes(r.action))return 'Aceito, sim.';
  if(r.downtime?.local)return neighbourhoodSpeech(r);
  if(task?.kind==='gather' && task.elapsed>0){
    const event=s.community?.events.find(e=>e.id===task.gathering && e.phase==='running');
    const present=s.people.filter(p=>p.needTask?.gathering===task.gathering && p.needTask.elapsed>0);
    // Pass the floor around the roda. Let the music play between calls.
    if(event && s.time%9<4 && present[Math.floor(s.time/9)%present.length]===r)
      return voice(r,event.kind);
  }
  const visit=task||r.downtime;
  if(visit?.companion && visit.together>0 && visit.together<14)return everydayLine(s,r,visit);
}

export function thought(s,r,catalog,cycle){
  if(isBaby(s,r))return;
  if(r.downtime?.arrived && (r.downtime.circle || r.downtime.kind==='footwork'))return;
  const need=needVoice(r);
  if(need)return voice(r,need);
  if(r.cargo)return voice(r,'carry');
  const site=residentProject(s,r);
  const wish=profileFor(r).aspiration.key;
  if(site && s.community?.events.some(e=>e.phase==='running' && e.kind==='mutirao' && e.site===site.id))
    return voice(r,'mutirao');
  if(site && cycle%2===0)return voice(r,'work').replace('{site}',projectLabel(site,catalog,s).toLowerCase());
  if(foodPortions(s)<s.people.length && cycle%2)return voice(r,'pantry');
  if(s.rain && cycle%3===0)return voice(r,'rain');
  const hour=calendar(s.time).hour;
  if((hour>=18 || hour<6) && cycle%3===1)return voice(r,'evening');
  if(cycle%3===2)return voice(r,'free');
  const built=s.projects.some(p=>p.key===wish && p.work>=catalog[wish].work);
  return voice(r,built?'built':'wish');
}

// A quick remark over a crate or a workbench is not a social visit.
// Keep it local to the view. It cannot reserve a resident or earn friendship.
const greetings={
  unpack:[
    ['I marked the seed bag with green thread.','I’ll keep it out of the crush.'],
    ['Take the light end. I’ve got the rest.','We can swap halfway.'],
    ['Which box did I put the coffee in?','The one you said to open first!'],
    ['Keep the cables out of the mud, please.','I’ll put them up high.'],
    ['Anyone seen my packing list?','Check the back of your hand.'],
  ],
  work:[
    ['Can I borrow your eyes for a second?','Show me what you’ve spotted.'],
    ['Hold that steady for me?','Got it. Take your time.'],
    ['Two more minutes, then a break?','Only if you take one too.'],
    ['Want to see how this works?','Slowly, please. I want to learn.'],
    ['Could we try the other side first?','All right. You lead.'],
  ],
  passing:[
    ['You’ve got a leaf in your hair.','Good. I was going for festive.'],
    ['Need a hand later?','Only if you have one free.'],
    ['Tell me something good!','We made it here, didn’t we?'],
    ['Hear that?','Give me a second. I was thinking.'],
    ['I left some time free tonight.','A miracle! Let’s guard it.'],
  ],
  break:[
    ['I could sit out here all afternoon.','I’ll keep you company for a bit.'],
    ['Mind if we do absolutely nothing?','I’m already halfway there.'],
    ['Want to hear my best joke?','Is it the one about the cassava?'],
    ['How many birds can you hear?','Wait. That second one is you!'],
    ['I brought a book.','Read me the first line?'],
  ],
};
export function smallTalk(s,previous){
  const available=r=>!isChild(s,r) && !r.needTask && !r.sleepUntil && !r.tentPhase && !r.outsideWork &&
    !r.canoe && !r.downtime?.local && !r.downtime?.companion && r.downtime?.kind!=='footwork' && !onFoot(r) && r.action!=='town' &&
    r.action!=='rest' && r.energy>=35 && !(r.mind?.quietUntil>s.time);
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  if(previous && s.time<previous.until){
    if(!previous.pair)return previous;
    const [a,b]=previous.pair;
    if(s.time<previous.start+7 && available(a) && available(b) && gap(a,b)<3)return previous;
    return {until:previous.until};
  }
  if(s.people.some(r=>r.needTask?.kind==='social'))return {until:s.time+4};
  const offset=Math.floor(s.time/23);
  const nearby=s.people.filter(available);
  for(let j=0;j<nearby.length;j++){
    const a=nearby[(offset+j)%nearby.length];
    const b=nearby.find(p=>p!==a && gap(a,p)<2.2);
    if(!b)continue;
    const sameJob=(a.job!=null && a.job===b.job) || (a.operation!=null && a.operation===b.operation);
    const kind=a.unpack||b.unpack||s.unpack?.delivered.length===0?'unpack':
      sameJob?'work':a.downtime?.arrived && b.downtime?.arrived?'break':'passing';
    return {pair:[a,b],start:s.time,until:s.time+23,lines:greetings[kind][rhythm(a.id)]};
  }
  return {until:s.time+1};
}

export function installBubbles(actors,catalog,redraw){
  const layer=document.getElementById('resident-bubbles');
  const toggle=document.getElementById('bubble-mode');
  const key='solar-friends-bubbles';
  try{toggle.value=localStorage.getItem(key)||'all';}catch{}
  toggle.onchange=()=>{
    try{localStorage.setItem(key,toggle.value);}catch{}
    redraw();
  };
  const point=actors[0].position.clone();
  function makeCard(){
    const card=document.createElement('div');
    card.hidden=true;
    layer.append(card);
    return card;
  }
  const cards=actors.map(makeCard);
  let lastState,lastFast,lastTime=-1,ideas=[],aside;
  function ideasAt(s,fast){
    if(s===lastState && lastTime===s.time && lastFast===fast)return ideas;
    lastFast=fast;
    lastTime=s.time;
    if(s!==lastState || s.time<aside?.start){lastState=s;ideas=[];aside=null;}
    aside=fast?null:smallTalk(s,aside);
    const turn=aside?.pair && (s.time-aside.start<3.5?0:1);
    const slot=Math.floor(s.time/9);
    return ideas=s.people.map((r,i)=>{
      if(r.sleepUntil || r.tentPhase || r.outsideWork || isAway(r) || r.action==='town' || r.needTask?.private)return;
      const text=speech(s,r,fast);
      if(text)return {text,talk:true};
      if(aside?.pair?.includes(r))return aside.pair[turn]===r?{talk:true,text:aside.lines[turn]}:undefined;
      if(fast || r.downtime?.circle || r.needTask?.partner || r.needTask?.gathering || r.downtime?.companion || r.needTask?.companion)return;
      if(slot%s.people.length!==i || s.time%9>4.8)return;
      // Freeze a thought for its brief appearance, even if a job changes.
      if(ideas[i]?.slot===slot)return ideas[i];
      return {text:thought(s,r,catalog,Math.floor(slot/s.people.length)+i),slot};
    });
  }
  return (s,camera,hide,fast,projectLabel)=>{
    const hidden=!!(hide || toggle.value==='off' || s.stage!=='playing' || s.arrivalAnimating);
    if(layer.hidden!==hidden)layer.hidden=hidden;
    if(layer.hidden)return;
    while(cards.length<actors.length)cards.push(makeCard());
    const first=camera.isPerspectiveCamera;
    const visible=[];
    ideasAt(s,fast).forEach((idea,i)=>{
      const actor=actors[i];
      if(!idea?.text || !actor.visible || (!idea.talk && toggle.value==='speech'))return;
      point.copy(actor.position);
      point.y+=2.12;
      if(first && point.distanceToSquared(camera.position)>18*18)return;
      point.project(camera);
      if(projectLabel && !projectLabel(point,innerWidth/innerHeight))return;
      const x=Math.round((point.x+1)*innerWidth/2), y=Math.round((1-point.y)*innerHeight/2);
      if(Math.abs(point.z)>1 || x<16 || x>innerWidth-16 || y<(first?229:219) || y>innerHeight-(first?150:86))return;
      visible.push({i,idea,x,y});
    });
    visible.sort((a,b)=>Number(!!b.idea.talk)-Number(!!a.idea.talk));
    const used=[];
    for(const {i,idea,x,y} of visible){
      const left=Math.max(10,Math.min(innerWidth-230,x-110));
      if(used.some(p=>Math.abs(p.left-left)<230 && Math.abs(p.y-y)<112))continue;
      const card=cards[i],r=s.people[i];
      if(card.dataset.line!==idea.text || card.dataset.who!==r.id || card.classList.contains('speech')!==!!idea.talk){
        card.dataset.line=idea.text;
        card.dataset.who=r.id;
        card.className=idea.talk?'speech':'thought';
        const paper=document.createElement('div'), name=document.createElement('b');
        name.textContent=r.name+(idea.talk?'':' ···');
        paper.append(name,document.createTextNode(idea.text));
        card.replaceChildren(paper);
      }
      card.style.transform='translate3d('+left+'px,'+y+'px,0)';
      card.style.setProperty('--tail',Math.max(16,Math.min(204,x-left))+'px');
      if(card.hidden)card.hidden=false;
      used.push({i,left,y});
    }
    cards.forEach((card,i)=>{if(!card.hidden && !used.some(p=>p.i===i))card.hidden=true;});
  };
}
