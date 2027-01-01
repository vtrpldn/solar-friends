import {canWork} from './family.js';
import {COMMUNITY} from '../library/community-defs.js';
import {FUNCTIONAL_PROGRAM} from '../library/functional-program.js';
import {bedWorld as worldPoint} from './cultivation.js';
import {eveningVenue} from './evenings.js';
import {HOUR} from './weather.js';
import {rememberLeisure,rememberShared,committed} from './resident-mind.js';
import {atOdds} from './friction.js';
import {enjoyVenue,feelOf,playHand,invitationAnswer,invitationEnd,INVITE_HOURS,tournamentWinner} from './venue-feel.js';
import {countMoment} from './dreams.js';

// Model coordinates in metres, paired in order. A slot belongs to a visitor
// from the moment they start walking, whether this is a break or free time.
export function leisurePlaces(p) {
  const def=COMMUNITY[p.key];
  if(!def?.leisure)return [];
  const point=(x,z)=>worldPoint(p,{x,z},def.size);
  if(def.leisure.seats)return def.leisure.seats.map(([x,z,fx,fz])=>({target:point(x,z),facing:point(fx,fz)}));
  const places=[];
  for(const x of [-1,1]){
    if(p.key==='dance-courtyard'){
      for(const z of [-1,1])places.push({target:point(x,z),facing:point(x,-z)});
    }else{
      const facing=p.key==='domino-pavilion'?point(0,2):point(x,p.key==='music-gazebo'?3:1);
      places.push({target:point(x,2),facing});
    }
  }
  return places;
}
export const sitePosition=p=>[p.x,p.z,p.rotation||0].join(',');
export const leisureVisit=r=>r.needTask?.slot!=null?r.needTask:r.downtime?.slot!=null?r.downtime:null;
export const visitorsAt=(s,p)=>s.people.filter(r=>leisureVisit(r)?.site===p.id);
export const capacity=p=>FUNCTIONAL_PROGRAM[p.key].capacity.players;
export const invited=(s,p)=>p?.inviteUntil>s.time;
export function leisureClosed(s,p){
  if(!COMMUNITY[p?.key]?.leisure||p.removal||!s.infrastructure?.nodes[p.id]?.enabled)return 'The venue is unavailable.';
  if(s.rain&&!COMMUNITY[p.key].sheltered)return 'Waiting for the rain to stop.';
  return '';
}
// What this friend would say if asked right now.
export function replyTo(s,r,p){
  return invitationAnswer(s,r,p,{closed:leisureClosed(s,p),committed:committed(r),
    strained:visitorsAt(s,p).find(other=>other!==r&&atOdds(s,r,other))});
}
export function inviteFriends(s,p){
  if(invited(s,p)){
    delete p.inviteUntil;
    delete p.guests;
    return 'Invitation ended. Friends already here can finish their break.';
  }
  const blocked=leisureClosed(s,p);
  if(blocked)return blocked;
  p.inviteUntil=s.invitesUntil=Math.max(s.invitesUntil||0,invitationEnd(s));
  p.guests=[];
  const free=capacity(p)-visitorsAt(s,p).length;
  const coming=s.people.filter(r=>canWork(s,r)&&r.offDuty!=='care'&&replyTo(s,r,p).yes).slice(0,Math.max(0,free));
  return (coming.length?coming.map(r=>r.name).join(', ')+(coming.length===1?' is':' are')+' on the way. ':'Nobody can stop just now. ')+
    'The invitation stays open for '+INVITE_HOURS+' game hours.';
}
// An open invitation this resident accepts now. Accepting uses up their turn, so
// one invitation is one visit each and nobody is pulled away from work twice.
export function acceptInvitation(s,r,sites,route){
  if(!(s.invitesUntil>s.time))return;
  for(const p of sites){
    if(!invited(s,p)||!replyTo(s,r,p).yes)continue;
    const visit=reserveLeisure(s,r,p,route);
    if(!visit)continue;
    (p.guests??=[]).push(r.id);
    return visit;
  }
}
export function reserveLeisure(s,r,p,route){
  if(leisureClosed(s,p))return null;
  const places=leisurePlaces(p);
  const otherVisits=visitorsAt(s,p).filter(a=>a!==r).map(leisureVisit);
  const slots=places.map((_,i)=>i).filter(i=>!otherVisits.some(v=>v.slot===i));
  // Fill the other half of a pair first, then use the nearest free station.
  const score=i=>Math.hypot(r.x-places[i].target.x,r.z-places[i].target.z)-
    (otherVisits.some(v=>v.slot===(i^1))?4:0);
  for(const slot of slots.sort((a,b)=>score(a)-score(b))){
    const {target,facing}=places[slot];
    if(s.people.some(a=>a!==r&&!a.tentPhase&&a.action!=='town'&&
      [a,a.needTask?.target,a.downtime?.target].some(t=>t&&Math.hypot(t.x-target.x,t.z-target.z)<.7)))continue;
    if(!route(r,target))continue;
    const def=COMMUNITY[p.key];
    return {site:p.id,sitePosition:sitePosition(p),slot,target,facing,label:def.activity,animation:def.leisure.animation};
  }
  return null;
}

// Sharing a real activity builds a little friendship. Walking past a table,
// reserving a seat or practising alone cannot earn the joint reward.
export function shareLeisure(s,r,visit,dt){
  const partner=s.people.find(other=>{
    const v=leisureVisit(other);
    return v?.site===visit.site && v.slot===(visit.slot^1) && v.elapsed>0 && !other.walk.length;
  });
  const def=COMMUNITY[s.infrastructure.nodes[visit.site].kind];
  if(def.leisure.animation==='drum' && visit.slot===1)visit.animation='violao';
  visit.label=visit.animation==='violao'?'Strumming a violão':def.activity;
  if(def.leisure.animation==='embaixadinhas')visit.animation=partner?'kick':'embaixadinhas';
  if(def.leisure.animation==='sanfona' && visit.slot===1)visit.animation='zabumba';
  if(def.leisure.animation==='photo' && (s.time/HOUR+9)%24>=18)visit.animation='look';
  if(def.leisure.animation==='cards')visit.animation=partner && Math.floor(s.time/7)%2===visit.slot?'slam':'cards';
  const venue=s.infrastructure.nodes[visit.site].kind;
  enjoyVenue(r,venue,dt,!!partner);
  if(!partner){delete visit.companion;return;}
  if(visit.companion!==partner.id){visit.companion=partner.id;visit.together=0;}
  visit.label=def.leisure.together+' with '+partner.name;
  visit.together+=dt;
  if(def.leisure.animation==='cards' && eveningVenue(s,'casa-jogos')){
    const board=s.infrastructure.nodes[visit.site];
    const round=Math.floor(s.time/9);
    const day=Math.floor((s.time/HOUR+9)/24);
    if(board.gameDay!==day){board.gameDay=day;board.scores={};}
    if(board.lastHand!==round && visit.together>5){
      board.lastHand=round;
      const winner=playHand(s,r,partner,round,visit.site);
      board.scores[winner.id]=(board.scores[winner.id]||0)+1;
    }
    visit.label='Card tournament · '+(board.scores[r.id]||0)+' wins';
  }
  const other=leisureVisit(partner);
  if(visit.together>=10 && !visit.shared && !other.shared){
    visit.shared=other.shared=true;
    rememberLeisure(s,r,partner,def.leisure.memory,feelOf(venue).bond);
  }
}

// Close invitations that ran out and announce the evening's card champion.
export function leisureHour(s,sites,say){
  for(const p of sites){
    if(p.inviteUntil!==undefined && !invited(s,p)){delete p.inviteUntil;delete p.guests;}
    const board=p.key==='casa-jogos' && s.infrastructure?.nodes[p.id];
    const result=board && tournamentWinner(s,board);
    if(!result)continue;
    countMoment(result.resident,'wins');
    rememberShared(s,result.resident,'I won the card tournament with '+result.hands+(result.hands===1?' hand.':' hands.'));
    say(s,result.resident.name+' won the card tournament with '+result.hands+(result.hands===1?' hand.':' hands.'));
  }
}
export const validInvitation=(s,p)=>p.inviteUntil===undefined && p.guests===undefined ||
  !!COMMUNITY[p.key]?.leisure && Number.isFinite(p.inviteUntil) && p.inviteUntil>=0 && p.inviteUntil<=invitationEnd(s) &&
  (p.guests===undefined || Array.isArray(p.guests) && p.guests.length<=20 && p.guests.every(id=>typeof id==='string'));
