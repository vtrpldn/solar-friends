import {eveningVenue} from './evenings.js';
import {familiarCompany} from './traditions.js';
import {socialChoices,socialTarget,neighbourhoodStep,circleEnded} from './neighbourhood.js';
import {HOUR} from './weather.js';
import {thermosBreak,shareThermos} from './everyday-life.js';
import {routine,routineBonus} from './resident-decisions.js';
import {COMMUNITY} from '../library/community-defs.js';
import {enjoyVenue, venuePull, VENUE_FEEL} from './venue-feel.js';
import {atOdds} from './friction.js';
import {reserveLeisure, invited, shareLeisure, sitePosition, visitorsAt} from './leisure.js';
import {profileFor} from './resident-personality.js';
import {personalVisit} from './personal-hobbies.js';
import {leisurePreference,enjoyHobby} from './resident-mind.js';
import {inviteConversation} from './resident-needs.js';
import {plotVisit,plotWork} from './own-plots.js';

const ACTIVITIES = {
  'fire-circle': {kind:'fire', animation:'fire-sit', label:'Sitting by the fire', duration:32},
  'reading-room': {kind:'reading', animation:'read', label:'Reading a book', duration:48},
  'outdoor-classroom': {kind:'reading', animation:'read', label:'Reading in the shade', duration:42},
  'exercise-garden': {kind:'stretching', animation:'stretch', label:'Stretching in the exercise garden', duration:24},
  'volleyball-court': {kind:'stretching', animation:'stretch', label:'Warming up at the court', duration:24},
  'community-hall': {kind:'reading', animation:'read', label:'Reading in the community hall', duration:38},
  'shed': {kind:'stretching', animation:'stretch', label:'Stretching under cover', duration:24},
  'rain-shelter': {kind:'stretching', animation:'stretch', label:'Stretching under cover', duration:24},
};
// A table under a roof gives more to do than a bare shelter: take turns at each.
const CANOPY = [
  {kind:'reading', animation:'read', label:'Reading under the canopy', duration:42},
  {kind:'table', animation:'fire-sit', label:'Sitting under the canopy', duration:36},
];

export function clearDowntime(r) {
  r.downtime=null;
  r.idleGoal=null;
  r.idleUntil=0;
}

export function downtimeMotion(r) {
  if(r.action!=='relax' || !r.downtime?.arrived || r.walk.length)return null;
  const {kind,elapsed,animation}=r.downtime;
  if(kind==='breather')return elapsed<3?'yawn':'breathe';
  if(kind==='stretching' || kind==='walk')return elapsed<7?'neck-stretch':elapsed<14?'shoulder-roll':'stretch';
  if(kind==='fire' && elapsed>=10 && elapsed<22)return 'ground-relax';
  return animation;
}

export function downtimeLabel(r) {
  const activity=r.action==='relax' && r.downtime;
  return activity ? activity.arrived ? activity.label : activity.kind==='walk' ? 'Taking a walk around the village' : `On the way: ${activity.label.toLowerCase()}` : null;
}

export function downtimeInvalid(s,r,catalog,sites=s.projects) {
 const activity=r.downtime;if(!activity)return false;
 const site=activity.site==null?null:sites.find(p=>p.id===activity.site);
 return circleEnded(s,activity) || (activity.site!=null && (!site || site.removal || site.work<catalog[site.key].work || s.infrastructure.nodes[site.id]?.enabled===false ||
   activity.sitePosition!==sitePosition(site))) ||
   (s.rain && !activity.sheltered) || s.time-activity.created>180;
}

// Downtime is a visit with a destination and a duration, not a standing animation
// selected by a repeating timer. Only time actually spent there restores fun.
export function idleActivity(s,r,i,dt,api) {
  let activity=r.downtime;
  if(activity) {
    if(downtimeInvalid(s,r,api.catalog,api.sites)){clearDowntime(r);r.walk=[];r.target=null;activity=null;}
  }
  if(activity) {
    r.action='relax';
    if(!api.go(r,activity.target))return;
    // go() can report a nearby fallback for an unreachable goal. Never play a
    // destination-specific pose or grant recovery from that fallback.
    if(Math.hypot(r.x-activity.target.x,r.z-activity.target.z)>.15){clearDowntime(r);r.target=null;return;}
    if(!activity.arrived && activity.communityKind)(r.visitedVenues??={})[activity.communityKind]=true;
    activity.arrived=true;
    if(activity.kind==='walk' && activity.next){
      activity.target=activity.next;activity.next=null;activity.arrived=false;r.idleGoal=activity.target;r.target=null;
      api.go(r,activity.target);return;
    }
    activity.elapsed+=dt;
    // A venue with its own character restores in its own way (venue-feel.js).
    const place=activity.communityKind;
    if(place && activity.slot==null)enjoyVenue(r,place,dt,s.people.some(p=>p!==r && p.downtime?.site===activity.site && p.downtime.arrived && !p.walk.length));
    else if(activity.kind!=='walk' && activity.slot==null)r.needs.fun=Math.min(100,r.needs.fun+dt*.18);
    // Company found while relaxing starts a conversation: readily by the fire,
    // now and then wherever two residents happen to be resting close by.
    const fire=activity.kind==='fire'||activity.kind==='table';
    if(activity.kind==='plot'){plotWork(s,r,activity,dt,api);if(r.errand){clearDowntime(r);r.target=null;return;}}
    else if(activity.kind==='hobby')enjoyHobby(s,r,activity);
    else if(activity.local)neighbourhoodStep(s,r,activity,dt,api);
    else if(activity.kind==='thermos')shareThermos(s,r,activity,dt);
    else if(activity.slot!=null){
      shareLeisure(s,r,activity,dt);
      if(activity.animation==='sketch'||activity.animation==='photo')enjoyHobby(s,r,activity);
    }
    else if(activity.kind!=='walk' && activity.elapsed>6 && r.needs.social<profileFor(r).temperament.acceptsAt &&
       s.time>=(activity.nextInvitation||0)) {
      activity.nextInvitation=s.time+(fire?12:30);
      const center=activity.facing||activity.target;
      if(inviteConversation(s,r,i,api,{center,near:center,idleOnly:true}))return;
    }
    if(r.canoe || activity.elapsed<activity.duration)return;
    clearDowntime(r);r.target=null;
  }

  const profile=profileFor(r),cycle=r.idleCycle||0;
  r.idleCycle=cycle+1;r.lookAt=null;
  const hour=(9+s.time*.45/60)%24;
  const penalty=key=>{const index=(r.leisureRecent||[]).indexOf(key);return index<0?0:10-index*3;};
  const candidates=socialChoices(s,r,i,api,cycle,penalty).map(c=>({...c,local:true}));
  const hobby=personalVisit(s,r,api);
  if(hobby)candidates.push({...hobby,score:hobby.score-penalty(hobby.key)});
  const plot=plotVisit(s,r,api);
  if(plot)candidates.push({...plot,score:plot.score+(profile.interests.includes('growing')?2:0)-penalty(plot.key)/2});
  const drink=thermosBreak(s,r);
  const breakPartner=drink && s.people.find(a=>a!==r && a.downtime?.kind==='thermos' && !a.downtime.companion && Math.hypot(a.x-r.x,a.z-r.z)<4);
  if(drink && !s.rain)candidates.push({...drink,key:'thermos',score:5+(breakPartner?2:0)});
  for(const site of api.sites||s.projects) {
    const def=api.catalog[site.key],kind=def.kind,venue=COMMUNITY[kind]?.leisure;
    const choice=venue ? {kind:venue.animation,duration:venue.duration} :
      site.key==='table-canopy'?CANOPY[(cycle+site.id)%CANOPY.length]:ACTIVITIES[kind];
    if(!choice || site.removal || site.work<def.work || s.infrastructure.nodes[site.id]?.enabled===false)continue;
    const sheltered=api.sheltered(kind);
    if(s.rain && !sheltered)continue;
    if(drink && site.key==='table-canopy'){
      candidates.push({...drink,key:'thermos',site:site.id,sheltered,score:7.5,building:site});
    }
    const key=`site:${site.id}`;
    const invitation=venue && invited(s,site)?8:0;
    const visitors=venue?visitorsAt(s,site).filter(a=>a!==r):[];
    const company=visitors.some(a=>atOdds(s,r,a))?-9:visitors.length?2:0;
    const pull=VENUE_FEEL[kind]?venuePull(r,kind):0;
    const communityKind=COMMUNITY[kind]?kind:null;
    const curiosity=communityKind && !r.visitedVenues?.[kind]?2.75:0;
    const score=3+curiosity+eveningVenue(s,site.key)+familiarCompany(s,r,site.id)+invitation+company+pull+leisurePreference(r,kind)+(choice.kind==='fire'?(hour>=17||hour<7?4:-2):0)
      -(Math.hypot(site.x-r.x,site.z-r.z)/30)-penalty(key);
    candidates.push({...choice,communityKind,key,site:site.id,sheltered,score,building:site});
  }
  if(r.energy<50 && !s.rain)candidates.push({kind:'breather',animation:'breathe',label:'Taking a breather',duration:12,key:'breather',score:7-penalty('breather')});
  if(!s.rain){
    // Leave space for footwork. No ball practice during rain, heat or fatigue.
    if(!(r.practiceAfter>s.time) && (profile.favorites.includes('exercise-garden') || profile.favorites.includes('volleyball-court')) &&
       hour>=7 && hour<18 && r.energy>=60 && !(s.weather?.temperatureC>=32) && (cycle+i)%3===1){
      const football=!profile.favorites.includes('exercise-garden') || (Math.floor((cycle+i)/3)+i)%2===0;
      const animation=football?'embaixadinhas':'ginga';
      candidates.push({kind:'footwork',animation,key:animation,duration:24,
        label:football?'Doing embaixadinhas':'Practising capoeira ginga',
        score:(profile.hobby==='Outdoor exercise'?8:4.5)-penalty(animation)});
    }
    if(hour>=6 && hour<19)candidates.push({kind:'reading',animation:'ground-read',label:'Reading outdoors',duration:42,key:'reading-outdoors',score:(profile.interests.includes('books')?5:1)-penalty('reading-outdoors')});
    candidates.push({kind:'stretching',animation:'stretch',label:'Taking a stretching break',duration:22,key:'stretching-outdoors',score:(profile.hobby==='Outdoor exercise'?5:2)-penalty('stretching-outdoors')});
    candidates.push({kind:'walk',animation:'stretch',label:'Stretching after a walk',duration:8,key:'walk',score:4-penalty('walk')});
  }
  const period=routine(s,r);
  for(const c of candidates)c.score+=routineBonus(period,c.kind,leisurePreference(r,c.building?.key)>0);
  for(const candidate of candidates.sort((a,b)=>b.score-a.score)){
    const venue=!candidate.local && COMMUNITY[candidate.building?.key]?.leisure;
    const visit=venue && reserveLeisure(s,r,candidate.building,api.route);
    let target;
    if(candidate.local)target=socialTarget(s,r,i,candidate,api);
    else if(venue)target=visit?.target;
    else if(candidate.building)target=api.projectSpot(candidate.building,r);
    else{
      const center=candidate.kind==='hobby'?r:candidate.kind==='thermos' && breakPartner?breakPartner.downtime.target:api.camp();
      target=api.groundSpot(r,center,i+cycle*2);
    }
    if(!target)continue;
    // Reserve a real free spot, including people still on the way there.
    if(s.people.some(p=>p!==r && p.downtime && Math.hypot(p.downtime.target.x-target.x,p.downtime.target.z-target.z)<.8))continue;
    let next=null;
    if(candidate.kind==='walk'){
      const center=api.camp();
      next=api.groundSpot(r,{x:center.x+(cycle%2?4:-4),z:center.z+3},i+cycle);
      if(!next || Math.hypot(next.x-target.x,next.z-target.z)<2 || !api.route(target,next))continue;
    }
    if(candidate.kind==='footwork' && s.people.some(p=>p!==r && Math.hypot(p.x-target.x,p.z-target.z)<1))continue;
    const facing=candidate.building && (candidate.local || ['fire','table'].includes(candidate.kind))?api.center(candidate.building):null;
    if(candidate.kind==='footwork')r.practiceAfter=s.time+2*HOUR;
    if(candidate.circle && !candidate.place)candidate.anchor??=candidate.building?api.center(candidate.building):target;
    const {building,score,...chosen}=candidate;
    const site=building || (candidate.site!=null && api.sites.find(p=>p.id===candidate.site));
    if(candidate.site!=null && !site)continue;
    if(candidate.kind==='footwork')r.practiceAfter=s.time+2*HOUR;
    if(candidate.circle && !candidate.place)r.inviteAfter=s.time+60;
    r.downtime={...chosen,target,next,facing,sitePosition:site?sitePosition(site):null,...visit,created:s.time,elapsed:0,arrived:false};
    r.leisureRecent=[candidate.key,...(r.leisureRecent||[]).filter(key=>key!==candidate.key)].slice(0,3);
    r.idleGoal=target;r.action='relax';r.target=null;r.leisureKind=building?api.catalog[building.key].kind:null;
    api.go(r,target);return;
  }
  // A crowded or inaccessible village still permits a short, visible stretch.
  // Reconsider destinations afterward instead of standing indefinitely.
  r.downtime={kind:'stretching',animation:'stretch',label:'Stretching while waiting for a free spot',target:{x:r.x,z:r.z},created:s.time,elapsed:0,duration:12,arrived:true,sheltered:true};
  r.action='relax';
}
