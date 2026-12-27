import {spentTime,atOdds,LEISURE_RELIEF} from './friction.js';
import {shareRitual,tradition} from './traditions.js';
import {bedWorld} from './cultivation.js';
import {serviceAt} from './portable-camp.js';
import {campPoint} from './camp.js';
import {clock} from './village-life.js';

// Table coordinates match functional-facilities.js and props.js. A seat is
// reserved while fetching a plate. The route ends at the open approach.
function tables(site,size){
  const hall=site.key==='community-hall';
  const seats=[];
  for(const x of hall?[-2.5,2.5]:[0])
    for(const z of hall?[-1.8,.7,3.2]:[0])
      for(const side of [-1,1])for(const dx of [-.45,.45]){
        const point=(a,b)=>bedWorld(site,{x:a,z:b},size);
        seats.push({seat:point(x+dx,z+side*(hall?.8:.85)),facing:point(x+dx,z)});
      }
  return seats;
}
export function lunchPlace(s,r,i,api){
  const {hour}=clock(s.time);
  if(hour<12||hour>=14||r.outsideWork||!s.gear)return;
  const groups=[];
  for(const p of api.sites){
    if(!['community-hall','picnic-table'].includes(p.key)||!api.mealOpen(p))continue;
    const hall=p.key==='community-hall';
    groups.push({key:p.id,center:api.mealDoor(p),seats:tables(p,api.mealSize(p)),
      label:hall?'Lunch in the hall':'Lunch at the picnic table',comfort:hall?3:2});
  }
  const chairs=serviceAt(s,'chairs');
  if(chairs){
    const seats=[-.36,.36].map(z=>({seat:campPoint(chairs,0,-1+z),facing:campPoint(chairs,.8,-1)}));
    groups.push({key:'chairs',center:chairs,seats,label:'Lunch on camp chairs',comfort:1});
  }
  const diners=s.people.filter(p=>p!==r&&p.needTask?.lunch);
  for(const g of groups){
    const company=diners.filter(p=>p.needTask.lunch.key===g.key);
    g.slot=g.seats.findIndex((_,j)=>!company.some(p=>p.needTask.lunch.slot===j));
    const friend=Math.max(0,...company.map(p=>r.friendships?.[p.id]||0));
    const regular=company.find(p=>tradition(s,r,'lunch',p.id,g.key));
    if(regular){
      const beside=regular.needTask.lunch.slot^1;
      if(g.seats[beside]&&!company.some(p=>p.needTask.lunch.slot===beside))g.slot=beside;
    }
    g.score=(regular?6:0)+g.comfort*5+friend*.25+company.length*.5-(company.some(p=>atOdds(s,r,p))?12:0)-Math.hypot(g.center.x-r.x,g.center.z-r.z)*.35;
  }
  for(const g of groups.sort((a,b)=>b.score-a.score)){
    if(g.slot<0||g.score< -8||!api.route(r,g.center))continue;
    return {key:g.key,slot:g.slot,target:g.center,label:g.label,comfort:g.comfort,...g.seats[g.slot]};
  }
  const center=serviceAt(s,'kitchen')||chairs||api.camp();
  const trees=api.shade(center);
  for(const shade of [...trees,center]){
    const target=api.groundSpot(r,shade,i);
    if(target)return {key:'picnic',target,facing:{x:shade.x,z:shade.z},comfort:shade===center?0:1,
      label:shade===center?'Picnic at camp':'Lunch in the shade'};
  }
}
export function shareLunch(s,r,task,dt){
  const lunch=task.lunch;
  const seat=lunch.seat||r;
  const company=s.people.filter(other=>{
    const visit=other.needTask;
    if(other===r||!visit?.lunch||!visit.elapsed||other.walk.length)return false;
    const place=visit.lunch.seat||other;
    return Math.hypot(seat.x-place.x,seat.z-place.z)<2.5;
  });
  r.needs.fun=Math.min(100,r.needs.fun+dt*.08*lunch.comfort);
  if(!company.length)return;
  r.needs.social=Math.min(100,r.needs.social+dt*(.22+.08*lunch.comfort));
  if((lunch.together=(lunch.together||0)+dt)>=6&&!lunch.bonded){
    lunch.bonded=true;
    r.friendships??={};
    for(const p of company)spentTime(s,r,p,LEISURE_RELIEF/2);
    for(const p of company)shareRitual(s,r,p,'lunch',lunch.label,lunch.key);
    for(const p of company)r.friendships[p.id]=Math.min(100,(r.friendships[p.id]||0)+1);
  }
}
