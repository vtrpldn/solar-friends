import {calendar} from './weather.js';
// Personal habits stay with the resident when the order of arrivals changes.
const icedMate=new Set(['iara','mateus','marina','gabriel','yara','rafael']);
const hotMate=new Set(['pedro','miguel','antonio','nina']);
import {rememberLeisure} from './resident-mind.js';

// Personal thermos breaks are recreation, never a substitute for water or food.
const drinks={
  cafe:['Taking a cafezinho break','shared a thermos of coffee.'],
  terere:['Cooling off with tereré','cooled off with tereré.'],
  chimarrao:['Warming up with chimarrão','sat together over chimarrão.'],
};
export function thermosBreak(s,r){
  const {hour,absoluteDay}=calendar(s.time);
  const morning=hour>=6 && hour<10;
  const hot=s.weather?.temperatureC>=28;
  if(!morning && !(hour>=(hot?12:14) && hour<17.5))return;
  const round=2*absoluteDay+Number(!morning);
  if(r.thermosRound===round)return;
  const cool=s.weather?.temperatureC<21 || s.rain;
  let animation='cafe';
  if(hot && icedMate.has(r.id))animation='terere';
  else if(!hot && hotMate.has(r.id) && (morning || cool))animation='chimarrao';
  return {kind:'thermos',animation,label:drinks[animation][0],round,duration:30};
}

export function shareThermos(s,r,visit,dt){
  r.thermosRound=visit.round;
  const available=p=>{
    const other=p.downtime;
    return p!==r && !(p.mind?.quietUntil>s.time) && !(r.mind?.quietUntil>s.time) &&
      other?.site===visit.site && p.action==='relax' && other?.kind==='thermos' && other.arrived &&
      !p.walk.length && (!other.companion || other.companion===r.id) &&
      Math.hypot(p.x-r.x,p.z-r.z)<1.65;
  };
  const friend=s.people.find(p=>p.id===visit.companion && available(p)) || s.people.find(available);
  visit.label=drinks[visit.animation][0]+(visit.site!=null?' under the canopy':'');
  if(!friend){
    delete visit.companion;
    visit.together=0;
    visit.facing=null;
    return;
  }
  if(visit.companion!==friend.id){visit.companion=friend.id;visit.together=0;}
  visit.facing={x:friend.x,z:friend.z};
  visit.label+=' with '+friend.name;
  visit.together+=dt;
  r.needs.social=Math.min(100,r.needs.social+dt*.22);
  const other=friend.downtime;
  if(visit.together>=10 && !visit.shared && !other.shared && other.companion===r.id){
    visit.shared=other.shared=true;
    rememberLeisure(s,r,friend,other.animation===visit.animation?drinks[visit.animation][1]:'took a break together with our thermoses.');
  }
}

const exchanges={
  thermos:[
    ['You brought your own thermos too?','Mine’s the one with the dent.','That doesn’t narrow it down.','The big dent!'],
    ['Shall we sit here a little longer?','Until the last sip.','Then I’ll drink slowly.','Me too.'],
  ],
  cafe:[
    ['Quer um café?', 'Só um pouquinho.'],
    ['Did you use the cloth filter?', 'I did. Can you tell?', 'I could smell it from outside.'],
    ['You take yours sweet?','Only if the spoon stands up.'],
  ],
  terere:[
    ['Any ice left?', 'A little. Here.'],
    ['A sprig of mint in the tereré?','Bruise the leaves a little first.','Like this?','Now you can smell it from here!'],
  ],
  chimarrao:[
    ['My first cuia was tiny.','How tiny?','Both hands around it, back then.','Ah, so you were tiny too.'],
    ['Ainda tá quente?', 'Tá. Vai devagar.'],
  ],
  drum:[
    ['Know a little baião?','Give me two beats to come in.','Here comes the tricky bit…','I heard that extra beat!'],
    ['From the top?','From where we got lost.','That was the top.','Then from the top!'],
  ],
  dance:[
    ['Two steps this way…','That’s my foot!','Want to lead instead?','Hold on tight.'],
    ['A little xote?','Only if we turn this time.','Ready?','Vai!'],
  ],
  dominoes:[
    ['That six is still out there.','You’ve been counting?','Only since you started smiling.','Then I’ll stop smiling.'],
    ['Quem bateu?','You did. Again.','Best of three?','We’re already on seven!'],
  ],
  paint:[
    ['What colour is that shadow?','Purple. Look under the leaves.','I was about to use black.','Try a little blue first.'],
    ['Did you paint me in?','You’re the tiny hat by the gate.'],
  ],
};
export function everydayLine(s,r,visit){
  const friend=s.people.find(p=>p.id===visit.companion);
  const other=friend?.needTask||friend?.downtime;
  if(!other || other.companion!==r.id || friend.walk.length || r.walk.length)return;
  const lead=r.id<friend.id;
  const first=lead?visit:other;
  const topic=first.kind==='thermos' && visit.animation!==other.animation?'thermos':
    first.animation==='violao'?'drum':first.animation;
  const scripts=exchanges[topic];
  if(!scripts)return;
  const beat=Math.floor(Math.min(visit.together,other.together)/3.5);
  if((beat%2===0)!==lead)return;
  const index=first.round==null?Math.floor((s.time-first.elapsed)/40):Math.floor(first.round/2)+first.round%2+r.id.length+friend.id.length;
  return scripts[Math.abs(index)%scripts.length][beat];
}
