// Informal invitations live on the host's downtime. Losing a host, a site
// or a safe route never leaves a reservation on a building or another job.
import {isChild} from './family.js';
import {occasions,evening} from './evenings.js';
import {games,playChoices,playTurn} from './playtime.js';
import {paddle} from './canoe.js';
import {outings,outingChoices,outingPose} from './outings.js';
import {tradition} from './traditions.js';
import {calendar,HOUR,weatherAt} from './weather.js';
import {rememberLeisure} from './resident-mind.js';
import {profileFor} from './resident-personality.js';
import {atOdds} from './friction.js';
import {eatMeal,foodPortions} from './food-storage.js';
import {harvestOutput} from './biological-production.js';
import {riverCenter,riverWidth} from './river-layout.js';
import {sitePosition} from './leisure.js';

const mimes=[
  ['mimeBird','A chicken?','A bird!'],
  ['mimeTree','A scarecrow?','A tree in the wind!'],
  ['mimeFish','Swimming?','A fish!'],
];
const circles={
  ...outings,...games,...occasions,
  charades:['Playing charades','Guess what I am.','No sound effects!','played charades.',5],
  peteca:['Playing peteca','Bora bater peteca?','Let’s see how long we can keep it up!','kept the peteca in the air.',2],
  frevo:['Dancing frevo','Can you show me that step again?','Slowly first?','danced frevo with spinning umbrellas.',5],
  repente:['Trading verses of repente','Me dá um mote?','E se for sobre a gente?','traded rhymes until we ran out of breath.',5],
  peDeSerra:['Playing forró pé de serra','Um xote?','I’ll keep time.','played forró pé de serra together.',6],
  chairs:['Pulling up a chair','Come sit a minute?','I’ll bring my chair.','caught up outside.',5],
  sunset:['Watching the sunset','Come see the light out here.','I’ll sit with you.','watched the sun go down.',4],
  football:['Playing futebol','Bora jogar?','I’ll take goal first!','played a little futebol.',4],
  capoeira:['Joining a roda de capoeira','Vamos treinar?','I’m a bit rusty.','kept the beat in the roda.',6],
  samba:['Making a roda de samba','Can you give me a beat?','Only if you sing the chorus!','played samba together.',6],
  truco:['Playing truco','Up for a hand of truco?','Deal me in!','played truco until we lost count.',4],
  fireSong:['Singing by the fire','Remember that old tune?','Start it. I know the chorus.','sang around the fire.',5],
  grill:['Sharing a churrasco','Who wants a skewer?','Save me the crispy bits!','shared a weekend churrasco.',5],
  banho:['Cooling off by the river','Coming for a dip?','Wait for me on the bank!','cooled off at the river.',3],
};
const active=(s,key)=>s.people.filter(p=>p.downtime?.circle===key);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const session=(kind,label,animation,duration,score,building)=>({
  kind,animation,label,duration,score,building,key:kind,site:building?.id
});
const occupied=(s,p)=>s.people.some(a=>a.downtime?.site===p.id||a.needTask?.site===p.id);
const social=(s,r)=>!(r.mind?.quietUntil>s.time) && r.energy>=38;
const sport=type=>['rope','frescobol','hiding','football','capoeira','peteca','frevo'].includes(type);
const interest={
  football:'exercise-garden',peteca:'volleyball-court',capoeira:'exercise-garden',
  frevo:'dance-courtyard',truco:'domino-pavilion',repente:'reading-room',
  samba:'music-gazebo',peDeSerra:'music-gazebo',fireSong:'music-gazebo',
  chairs:'garden-bench',sunset:'garden-bench',grill:'picnic-table',
};
const performance=kind=>['samba','peDeSerra','frevo','repente','fireSong','capoeira','concert'].includes(kind);
const ready=(s,p)=>!isChild(s,p) && p.offDuty!=='care' && social(s,p) && !p.sleepUntil && !p.outsideWork && !p.cargo && !p.needTask &&
  !p.tentPhase && !p.canoe && p.job==null && p.operation==null && p.linkJob==null &&
  !['town','build','produce','install','service','roadwork'].includes(p.action);

// A person can enjoy joining a friend's hobby without knowing how to lead it.
function hobbies(profile,hour,weekend,near,month){
  const likes=kind=>profile.favorites.includes(interest[kind]);
  const options=[];
  if(hour>=9 && hour<18 && (hour<11.5 || hour>=14)){
    if(likes('football'))options.push('football');
    if(likes('peteca'))options.push('peteca');
    if(likes('capoeira') && (weekend || near('exercise-garden')))options.push('capoeira');
    // A courtyard supports regular practice. Outdoor rehearsals also pick up early in the year.
    if(likes('frevo') && (weekend && month<2 || near('dance-courtyard')))options.push('frevo');
  }
  if(hour>=14 && hour<20){
    if(likes('truco'))options.push('truco');
    if((weekend || near('music-gazebo')) && likes('samba'))options.push('samba');
    if((weekend || near('dance-courtyard')) && likes('peDeSerra') && hour>=16)options.push('peDeSerra');
    if((weekend || near('reading-room')) && (likes('repente') || likes('samba')) && profile.interests.includes('stories'))options.push('repente');
  }
  return options;
}

export function socialChoices(s,r,i,api,cycle,penalty){
  const {hour,absoluteDay:day,month}=calendar(s.time);
  const choices=[], free=social(s,r), fav=profileFor(r).favorites;
  const mild=!s.rain && s.weather?.temperatureC<33;
  const sites=(api.sites||s.projects).filter(p=>!p.removal && p.work>=api.catalog[p.key].work &&
    s.infrastructure?.nodes[p.id]?.enabled!==false);
  const find=key=>sites.find(p=>p.key===key && !occupied(s,p));
  const home=sites.find(p=>api.catalog[p.key].kind==='home'&&!occupied(s,p));
  const add=(choice,extra={})=>choices.push({...choice,...extra,score:choice.score-penalty(choice.key)});
  const nearby=p=>p!==r && distance(p,r)<11;
  const invite=(type,score,building,extra={})=>{
    if(!free || s.rain || (sport(type) && (!mild || r.energy<60)))return;
    if(r.lastHosted?.[type]===day || r.inviteAfter>s.time || s.community?.events.some(e=>e.phase==='running'))return;
    if(!s.people.some(p=>nearby(p) && ready(s,p) && !(p.inviteAfter>s.time) && !p.downtime?.circle &&
      (!sport(type) || p.energy>=56) && (!p.downtime || p.downtime.duration-p.downtime.elapsed<15)))return;
    if(s.people.some(p=>p.downtime?.circle && nearby(p)))return;
    if(performance(type) && s.people.some(p=>p.musicBreakUntil>s.time || performance(p.downtime?.kind)))return;
    if(choices.some(c=>c.kind===type) || s.people.some(a=>a.downtime?.kind===type))return;
    const date=tradition(s,r,type,null,building?.id);
    const expected=date && s.people.find(p=>p.id===date.friend && nearby(p) && ready(s,p));
    add(session(type,circles[type][0],'wave',55,score+(expected?4:0),building),{
      preferred:expected && date.anchor,
      circle:r.id+'@'+s.time,host:r.id,place:0,...extra
    });
  };
  if(free && !s.rain && !(r.inviteAfter>s.time))for(const friend of s.people){
    const a=friend.downtime;
    if(!a?.circle || a.host!==friend.id || a.elapsed>29 || distance(r,a.target)>(a.destination||a.bank||a.beach?22:12) ||
      (sport(a.kind) && (!mild || r.energy<56)))continue;
    const members=active(s,a.circle);
    const place=Array.from({length:circles[a.kind][4]},(_,j)=>j).find(j=>!members.some(p=>p.downtime.place===j));
    if(place==null)continue;
    const affinity=members.some(p=>atOdds(s,r,p))?-9:Math.min(4,(r.friendships?.[friend.id]||0)/14);
    const preference=fav.includes(interest[a.kind]);
    const score=(tradition(s,r,a.kind,friend.id)?5:0)+(a.kind==='fireSong'?15:6)+affinity+Number(preference)*2+(100-r.needs.social)/26-distance(r,a.target)/10;
    add(session(a.kind,'Joining '+friend.name+' · '+circles[a.kind][0],'wave',60,score),
      {circle:a.circle,host:a.host,place,anchor:a.anchor,site:a.site,bank:a.bank,destination:a.destination,beach:a.beach,cover:a.cover});
  }
  if(s.rain){
    // The table has its own sheltered seats for reading, resting and drinks.
    const roof=sites.find(p=>p.key!=='table-canopy' && api.sheltered(api.catalog[p.key].kind));
    if(roof && !r.leisureRecent?.includes('shelter'))add(session('shelter','Taking cover from rain','breathe',21,5,roof),{sheltered:true});
  }
  const line=find('clothesline');
  if(line){
    const wash=find('wash-station');
    if(line.hungAt!=null){
      const threat=s.rain || weatherAt(s,s.time+HOUR*.5).rainMmPerHour>.05;
      if(threat || s.time-line.hungAt>=HOUR || hour>=17)
        add(session('collectWash','Taking in the washing','unpeg',14,threat?19:9,line),{sheltered:true});
    }else if(!s.rain && hour>=7 && hour<15 && wash && line.washDay!==day &&
      s.infrastructure.nodes[wash.id]?.water[0]>=4 && weatherAt(s,s.time+HOUR*.5).rainMmPerHour<=.05)
      add(session('laundry','Washing clothes','scrub',12,8,wash),{line:line.id});
  }
  if(s.rain || hour<6 || hour>22)return choices;
  if(free && !(r.inviteAfter>s.time))outingChoices(s,r,i,api,sites,hour,day,cycle,invite,add,foodPortions);
  if(free && !(r.inviteAfter>s.time))playChoices(s,r,i,api,sites,hour,day,cycle,invite);
  if(free)evening(s,r,sites,invite,find);
  const rede=find('hammock');
  if(rede)add(session('rede','Reading in the rede','rede',46,(r.energy<60?9:4)+Number(fav.includes('hammock'))*3,rede));
  if(home && hour<10 && home.sweptDay!==day)
    add(session('sweep','Sweeping the doorstep','sweep',14,6,home));
  if(hour<11 || (hour>=14 && hour<17)){
    const worker=free && s.people.find(p=>p!==r && !p.walk.length && ['build','produce','install'].includes(p.action) &&
      !p.cargo && !p.canoe && p.coffeeDay!==day && distance(p,r)<10 && !s.people.some(a=>a.downtime?.recipient===p.id));
    if(worker && r.deliveryDay!==day)add(session('bringCoffee','Bringing coffee to '+worker.name,'offer',9,8),{recipient:worker.id,anchor:{x:worker.x,z:worker.z}});
  }
  if(r.needs.hunger<90){
    const orchard=find('orchard');
    const fruit=orchard && s.operations?.find(o=>o.site===orchard.id && o.recipe==='fruit' && !o.done && o.phase==='process' && o.ripeAt!=null);
    if(fruit && !fruit.sampled)add(session('fruit','Picking a ripe fruit','pluck',10,8,orchard));
  }
  if(hour>=17 && hour<19 && home)invite('sunset',9,home);
  // Someone hoping for a quiet chat starts with the normal fireside visit.
  if(hour>=18 && hour<21 && fav.includes('music-gazebo') && r.needs.social>=profileFor(r).temperament.socialAt){
    const fire=sites.find(p=>p.key==='fire-circle' && distance(r,p)<11 &&
      s.people.some(friend=>friend.downtime?.site===p.id && friend.downtime.kind==='fire'));
    if(fire)invite('fireSong',11,fire);
  }
  if(day%7>=5 && hour>=11 && hour<15 && foodPortions(s)>s.people.length*2 && s.lastGrill!==day){
    const fire=find('fire-circle');
    if(fire)invite('grill',10,fire);
  }
  if(hour>=10 && hour<17 && s.weather?.temperatureC>=28 && api.river && (cycle+i)%4===0){
    const deck=sites.find(p=>p.key==='deck-banho' && distance(r,p)<12);
    const shore=deck && api.projectSpot?.(deck,r);
    const access=shore && api.river(shore);
    const useDeck=access && distance(access,deck)<7 && distance(r,access)<18 && api.route(r,access);
    const bank=useDeck?access:api.river(r);
    if(bank && distance(r,bank)<18)invite('banho',useDeck?10:8,useDeck?deck:null,{bank});
  }
  if(free && hour>=8 && hour<20 && !(r.inviteAfter>s.time)){
    const near=key=>sites.some(p=>p.key===key && distance(r,p)<9);
    const weekend=day%7>=5;
    const options=hobbies(profileFor(r),hour,weekend,near,month);
    if(hour>=16 && (weekend || hour>=18) && (cycle+i)%5===3 &&
       profileFor(r).interests.includes('stories') && s.people.some(p=>nearby(p) &&
         ready(s,p) && (r.friendships?.[p.id]||0)>=15))invite('charades',8);
    if(options.length && (cycle+i)%3===2){
      const type=options[(day+i+Math.floor(hour/2))%options.length];
      invite(type,weekend?8:6);
    }
    if((home && distance(r,home)<9 || !home && hour>=16) && (cycle+i)%4===1)
      invite('chairs',5.6,home);
  }
  return choices;
}

export function socialTarget(s,r,i,c,api){
  if(c.kind==='paddle'){
    const target={x:c.building.x+1,z:c.building.z+4};
    return api.route(r,target)?target:null;
  }
  if(c.destination||c.beach){
    const center=c.destination||c.beach;
    const point=api.groundSpot(r,center,i+c.place,false,true);
    if(point && (!c.beach||Math.abs(point.z-center.z)<=1)){
      c.anchor=center;
      return point;
    }
    return;
  }
  if(c.bank){
    const target=c.place?api.river({x:c.bank.x,z:c.bank.z+(c.place===1?1:-1)}):c.bank;
    return target && distance(target,c.bank)<2.5 && api.route(r,target)?target:null;
  }
  if(c.kind==='bringCoffee'){
    const point=api.groundSpot(r,c.anchor,i);
    return point && distance(point,c.anchor)<1.65?point:null;
  }
  if(c.circle){
    // Opposite seats fill first. Check the playing surface as well as
    // each destination so a fence cannot split a pitch or a card table.
    if(api.openPatch && c.site==null){
      const radius=c.kind==='football'?1.8:c.kind==='truco'?.61:1.14;
      const angle=[0,Math.PI,Math.PI/2,-Math.PI/2,Math.PI/4,-3*Math.PI/4][c.place];
      const slot=(center,angle)=>({x:center.x+radius*Math.sin(angle),z:center.z+radius*Math.cos(angle)});
      for(let j=0;j<(c.anchor?1:16);j++){
        const center=c.anchor||(!j && c.preferred && distance(r,c.preferred)<7?c.preferred:null)||{x:Math.round(r.x+3*Math.cos(j*2.4)),z:Math.round(r.z+3*Math.sin(j*2.4))};
        if(!c.anchor && ['kite','rope','planes','peteca','frevo','repente','peDeSerra'].includes(c.kind)){
          // Leave room around the players for umbrellas and instruments.
          if(![-1.4,-.7,0,.7,1.4].every(x=>api.openPatch({x:center.x+x,z:center.z-1.5},{x:center.x+x,z:center.z+1.5})))continue;
        }
        if(!c.anchor && c.kind==='football'){
          // A clear centre line alone can leave a goal inside a tree.
          const clear=[-2.5,-2,-1,0,1,2,2.5].every(x=>
            api.openPatch({x:center.x+x,z:center.z-2.5},{x:center.x+x,z:center.z+2.5}));
          if(!clear)continue;
        }
        const target=c.kind==='rope' && c.place===2?center:slot(center,angle);
        if(!api.openPatch(center,target) || !c.place && !api.openPatch(center,slot(center,Math.PI)))continue;
        if(s.people.some(p=>p!==r && (distance(p,target)<.7 || p.downtime && distance(p.downtime.target,target)<.8)))continue;
        if(!api.route(r,target))continue;
        if(c.kind==='planes'){
          const goal={x:target.x+2,z:target.z+1};
          if(!api.openPatch(target,goal)||!api.route(target,goal))continue;
          c.landing=goal;
        }
        c.anchor=center;
        return target;
      }
      return;
    }
    const center=c.anchor || (c.building?api.center(c.building):api.camp());
    const target=c.building?api.projectSpot(c.building,r):api.groundSpot(r,center,i+3*(c.place||0),false,true);
    if(!target)return;
    if(c.place && distance(target,center)>3.4)return;
    return target;
  }
  return c.building && api.projectSpot(c.building,r);
}
export function circleEnded(s,a){
  return a.circle && !s.people.some(p=>p.id===a.host && p.downtime?.circle===a.circle);
}
// Three tricks per hand, with one card turned up to set the manilha.
// Rank order is 4 5 6 7 Q J K A 2 3. Only manilhas break ties by suit.
function deal(people,seed){
  const deck=Array.from({length:40},(_,i)=>i);
  for(let i=39;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=seed%(i+1);
    [deck[j],deck[i]]=[deck[i],deck[j]];
  }
  const manilha=(deck.pop()%10+1)%10;
  const rank=card=>card%10===manilha?10+Math.floor(card/10):card%10;
  const hands=people.map(()=>[rank(deck.pop()),rank(deck.pop()),rank(deck.pop())]);
  const wins=people.map(()=>0);
  // A player with a weak hand occasionally bluffs.
  const raised=hands.some(cards=>cards.filter(v=>v>=8).length>=2) || seed%7===0;
  for(let trick=0;trick<3;trick++){
    const ranks=hands.map(cards=>cards[trick]);
    const high=Math.max(...ranks),best=ranks.indexOf(high);
    if(ranks.lastIndexOf(high)===best)wins[best]++;
  }
  const best=wins.indexOf(Math.max(...wins));
  const winner=wins.lastIndexOf(wins[best])===best?people[best]:null;
  return {winner:winner?.id,raised};
}
export function footballBeat(t){
  const phase=t%12;
  return {phase,pass:Math.min(3,Math.floor(phase/2)),flight:(phase%2)/2,goal:phase>=8};
}
function gather(s,r,a,dt,api){
  const people=active(s,a.circle).filter(p=>p.downtime.arrived&&!p.walk.length)
    .sort((x,y)=>x.downtime.place-y.downtime.place);
  const leader=people.find(p=>p.id===a.host);
  a.label=circles[a.kind][0];
  a.animation='look';
  if(!leader || people.length<(a.kind==='rope'?3:2)){
    if(a.attending && ['hiding','planes'].includes(a.kind) && active(s,a.circle).length>1){
      if(a.kind==='hiding' && !a.place && !a.trip){
        a.animation='counting';a.beat+=dt;
        if(a.beat>11)playTurn(s,r,a,[r],0,a.beat,api);
      }
      return;
    }
    if(a.attending){a.sharedTime=0;a.duration=a.elapsed;return;}
    if(a.elapsed>20 && !a.attending)a.duration=a.elapsed;
    a.label='Calling friends over';
    if(a.elapsed<2 && people.length)a.animation='wave';
    if(a.kind==='banho')a.animation='fire-sit';
    if(a.kind==='football' && a.elapsed>5)a.animation='embaixadinhas';
    a.sharedTime=0;delete a.part;
    return;
  }
  const host=leader.downtime;
  a.exchange=Math.floor(host.created/60);
  if(leader===r)host.beat=(host.beat||0)+dt;
  const t=a.sharedTime=host.beat||0;
  const index=people.indexOf(r), peer=people[(index+1)%people.length];
  a.remaining=host.duration-host.elapsed;
  a.part=index;a.count=people.length;
  a.facing=a.kind==='truco'?a.anchor:people.length===2?peer.downtime.target:a.anchor;
  if(!a.attending){
    if(!index && occasions[a.kind])s.eveningDay=calendar(s.time).absoluteDay;
    if(r===leader)(r.lastHosted??={})[a.kind]=calendar(s.time).absoluteDay;
    r.inviteAfter=s.time+HOUR*1.5;
    if(performance(a.kind))r.musicBreakUntil=s.time+HOUR*4;
  }
  a.attending=(a.attending||0)+dt;
  r.needs.social=Math.min(100,r.needs.social+.24*dt);
  if(index && a.attending>=10 && !a.bonded){
    a.bonded=true;
    rememberLeisure(s,leader,r,circles[a.kind][3]);
  }
  if(a.kind==='charades')a.guess=null;
  if(a.kind==='charades' && people.length===2 && t>11 && t<13.4){
    a.animation=index?'grin':'pat';return;
  }
  if(games[a.kind])return playTurn(s,r,a,people,index,t,api);
  switch(a.kind){
    case 'charades':{
      const turn=Math.floor(t/14),phase=t%14,actor=turn%people.length;
      const guesser=(actor+1)%people.length;
      const [motion,guess,answer]=mimes[(turn+a.exchange)%mimes.length];
      a.facing=people[index===actor?guesser:actor].downtime.target;
      a.animation=phase>=11?(index===actor?'laugh':index===guesser?'tease':'clap'):
        index===actor?motion:index===guesser && phase>=6?'chat':'look';
      a.guess=index===guesser && phase>=6 && phase<11?(phase<8.5?guess:answer):null;
      break;
    }
    case 'peteca':
      a.animation=t>=12&&t<14.4?'highFive':t>=28&&t<30?(index?'pickup':'miss'):index?'volleyBack':'volley';
      if(t>=28)a.label='Peteca · next rally';
      if(t<28)a.label='Peteca · '+(Math.floor(t/1.4)+1)+' hits';
      if(t>17 && t<18.7 && index)a.animation='saveVolley';
      break;
    case 'frevo':
      a.animation=index%2?'frevoLeft':'frevo';
      break;
    case 'peDeSerra':
      a.animation=['sanfona','zabumba','triangle','dance','dance','clap'][index];
      if(index===3 && people.length>4)a.facing=people[4].downtime.target;
      if(index===4)a.facing=people[3].downtime.target;
      break;
    case 'repente':
      a.animation=index<2?'violao':index===2?'pandeiro':'clap';
      a.verse=host.verse??=Math.floor(host.created/30)%verses.length;
      if(index<2)a.facing=people[1-index].downtime.target;
      break;
    case 'football': {
      const {goal,pass,phase}=footballBeat(t);
      const kicker=pass%people.length, receiver=(kicker+1)%people.length;
      a.facing=people[index===kicker?receiver:kicker].downtime.target;
      a.animation=goal?(phase<10 && index===kicker?'goal':index===receiver?'miss':'grin'):index===kicker?'kick':'guard';
      a.label=goal?'Resetting for another pass':phase>=6?'Shooting at goal':'Playing a pass';
      break;
    }
    case 'capoeira': {
      const turn=(index+people.length-Math.floor(t/9)%people.length)%people.length;
      a.animation=turn===0?'meiaLua':turn===1?'esquiva':turn===2?'berimbau':'clap';
      if(turn<2)a.facing=people[(index+(turn?people.length-1:1))%people.length].downtime.target;
      break;
    }
    case 'samba':a.animation=['pandeiro','violao','dance','drum','clap','dance'][index];break;
    case 'fireSong':a.animation=index===0?'violao':index%2?'sing':'clap';break;
    case 'truco':{
      const hand=Math.floor(t/7);
      const player=hand%people.length;
      a.animation=index===player?'slam':'cards';
      if(index===0 && host.hand!==hand){
        host.hand=hand;
        host.deal=deal(people,Math.floor(s.time*10)+hand);
        delete host.winner;
      }
      a.raised=host.deal?.raised;
      if(!index && t%7>=4 && !host.winner){
        const winner=people.find(p=>p.id===host.deal?.winner);
        host.winner=winner?.name||'Tie';
        if(winner)winner.downtime.points=(winner.downtime.points||0)+(a.raised?3:1);
      }
      a.label='Truco · '+(a.points||0)+' pts';
      break;
    }
    case 'banho':{
      const z=(a.target.z-32)*2;
      const mid=riverCenter(z,s.landSeed);
      const side=Math.sign((a.target.x-32)*2-mid);
      a.waterX=32+(mid+side*Math.max(.3,riverWidth(z,s.landSeed)-1.4))/2;
      a.facing={x:a.waterX,z:a.target.z};
      a.animation=t>12&&t<24&&Math.floor(t/3)%2===index?'splash':t<3||a.remaining<4?'walk':t<7?'wade':'swim';
      break;
    }
    case 'stories':
      a.animation=Math.floor(t/14)%people.length===index?'chat':'fire-sit';break;
    case 'meteors':a.animation='skyWatch';break;
    case 'concert':a.animation=index===0?'violao':index===1?'pandeiro':index%2?'clap':'sing';break;
    case 'feast':case 'birthday':case 'supper':
    case 'riverside':case 'grill':
      if(!index && a.kind==='grill')s.lastGrill=calendar(s.time).absoluteDay;
      if(t>12 && !a.served && r.needs.hunger<92 && foodPortions(s)>s.people.length && eatMeal(s,undefined,false,r)){
        if(a.kind==='feast')s.harvestFeast=true;
        a.served=true;r.needs.hunger=Math.min(100,r.needs.hunger+28);
      }
      a.animation=a.served?'eat':a.kind==='grill'&&!index?'grill':a.kind==='birthday'&&index?'clap':'crossSit';
      break;
    case 'stars':case 'dawn':case 'trail':case 'shore':outingPose(s,r,a,t,index);break;
    default:a.animation=index%2?'chairListen':'chairTalk';
  }
}

export function neighbourhoodStep(s,r,a,dt,api){
  if(a.circle){gather(s,r,a,dt,api);return true;}
  const t=a.elapsed, day=calendar(s.time).absoluteDay;
  const site=()=>api.sites.find(p=>p.id===a.site);
  switch(a.kind){
    case 'paddle':if(t>=1){a.duration=0;paddle(s,r,site());}break;
    case 'rede':
      a.animation=t<24?'rede':'redeNap';
      if(t>24){a.label='Dozing with a book';r.energy=Math.min(100,r.energy+dt*.18);}
      break;
    case 'sweep':if(t>8)site().sweptDay=day;break;
    case 'bringCoffee':{
      const friend=s.people.find(p=>p.id===a.recipient);
      if(!friend || distance(r,friend)>1.8 || friend.walk.length || friend.tentPhase || friend.cargo || friend.action==='town'){a.duration=0;break;}
      a.facing={x:friend.x,z:friend.z};
      if(t>=4 && !a.given){
        a.given=true;r.deliveryDay=friend.coffeeDay=day;
        friend.coffeeUntil=s.time+5;
        a.animation='cafe';
        rememberLeisure(s,r,friend,'took a coffee break at work.');
        friend.needs.social=Math.min(100,friend.needs.social+3);
      }
      break;
    }
    case 'laundry':{
      const line=api.sites.find(p=>p.id===a.line && !p.removal);
      if(!line || line.hungAt!=null){a.duration=0;break;}
      if(!a.washed){
        if(!api.wash(a.site)){a.duration=0;break;}
        a.washed=true;
      }
      if(t>=10){
        const target=api.projectSpot(line,r);
        if(!target){a.duration=0;break;}
        Object.assign(a,{kind:'hang',site:line.id,sitePosition:sitePosition(line),target,arrived:false,
          elapsed:0,label:'Hanging the washing',animation:'peg',facing:api.center(line)});
        r.target=null;r.idleGoal=target;api.go(r,target);
      }
      break;
    }
    case 'hang':if(t>=8){site().hungAt=s.time;site().washDay=day;a.duration=0;}break;
    case 'collectWash':
      if(t>=6){delete site().hungAt;a.label='Folding the washing';a.animation='fold';}
      break;
    case 'fruit':{
      const op=s.operations.find(o=>o.site===a.site && o.recipe==='fruit'&&!o.done&&o.phase==='process');
      if(!op || op.sampled && !a.picked){a.duration=0;break;}
      if(t>=4&&!a.picked && harvestOutput(s,op,{output:{food:12}}).food>0){
        op.sampled=a.picked=true;
        r.needs.hunger=Math.min(100,r.needs.hunger+12);
      }
      break;
    }
    default:return false;
  }
  return true;
}

// Original call-and-response sextilhas. The answering singer gets the
// last rhyme of each exchange. Leave breathing space between stanzas.
const verses=[
  ['Plantei feijão no terreiro','Bem na beira do caminho','Quem colheu a safra toda?','Foi o bode do vizinho!','E o que sobrou pra feira?','Um saquinho de carinho!'],
  ['Meu café ficou tão forte','Que acordou o povo inteiro','Acordou até a lua','E o galo no terreiro','Só não acordou meu pai','Que dormiu no cafezeiro!'],
  ['Vi um peixe lá no rio','Aprendendo a tocar viola','Quem lhe deu a primeira aula?','Foi um sapo lá da escola','E quem paga o professor?','Uma garça de cartola!'],
  ['Se o sol carrega a bateria','Quem carrega o coração?','Um abraço na varanda','Uma moda de violão','E se a noite for comprida?','Mais café no meu fogão!'],
  ['A galinha fez um ninho','Na cadeira do prefeito','Quem vai tirar a galinha?','Quem tiver mais jeito e peito','Pois se ela chegou primeiro','É dela por direito!'],
];
export function neighbourhoodSpeech(r){
  const a=r.downtime;
  if(!a?.arrived || r.walk.length)return;
  if(a.kind==='bringCoffee'&&a.elapsed<4)return 'Quer café?';
  if(a.kind==='collectWash'&&a.elapsed<3)return 'Quick, the washing!';
  if(!a.circle)return;
  const t=a.sharedTime||0, lead=a.place===0;
  if(!t)return;
  // Once someone actually joins, give them a moment to answer.
  if(a.kind==='birthday' && t<6)return a.part===1 && t<3?'Happy birthday!':lead&&t>=3?'You remembered!':undefined;
  if(t<3 && lead)return circles[a.kind][1];
  if(t<3)return;
  if(t<6 && a.part===1)return circles[a.kind][2];
  if(t<6)return;
  if(a.kind==='charades')return a.guess;
  if(a.kind==='repente'){
    const line=Math.floor((t-6)/3.4);
    if(line<0 || line%7===6 || a.part!==line%2)return;
    return verses[(a.verse+Math.floor(line/7))%verses.length][line%7];
  }
  if(a.kind==='peteca'){
    if(t>=28&&t<30)return lead?'Almost!':undefined;
    const hit=Math.floor(t/1.4)+1;
    if(hit===10 && a.part===0)return 'Dez!';
    return;
  }
  if(a.kind==='football' && t>=8 && t<11 && a.part===3%a.count)return 'Boa!';
  if(a.kind==='truco' && t%7<2 && a.animation==='slam' && a.raised)return 'Truco!';
  // Most of a break is spent doing the thing. Allow one short exchange,
  // with a different pair of lines on the next visit.
  if(t<18 || t>=24 || a.part!==Number(t>=21))return;
  const lines=asides[a.kind];
  if(!lines)return;
  return lines[a.exchange%lines.length][a.part];
}

const asides={
  chairs:[
    ['How’s your back today?', 'Better now I’m sitting down.'],
    ['I was going to get up.', 'So was I.'],
    ['Mind if I stay a bit?', 'Of course.'],
  ],
  sunset:[
    ['It goes so fast at the end.', 'A minute ago it was still up there.'],
    ['It’s cooler out here.', 'Let’s stay a bit.'],
  ],
  banho:[['Tá fria?', 'Só no começo.']],
  grill:[['Want this one?', 'Split it with me?']],
};
