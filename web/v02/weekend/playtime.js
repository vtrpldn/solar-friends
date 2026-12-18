import {coastSpot} from './outings.js';
import {tideAt} from './coast-layout.js';
import {riverCenter} from './river-layout.js';

export const games={
  kite:['Flying a pipa','Let out a little more.','It’s climbing!','flew a kite together.',2],
  frescobol:['Frescobol','Easy ones first?','Straight to me.','rallied on the sand.',2],
  rope:['Skipping rope','Ready to jump in?','Count me in.','turned the rope and took turns jumping.',3],
  planes:['Paper planes','Fold the tip back.','Think it’ll glide?','tried out paper planes.',2],
  stones:['Skipping stones','Try a flat one.','I got three!','skipped stones across the water.',2],
  hiding:['Hide and seek','Count to ten.','No peeking.','played hide and seek.',3],
};
export const wind=(t,x,z)=>.65+.35*Math.sin(t*.37+(x*.14+z*.09)*.6);
export function playChoices(s,r,i,api,sites,hour,day,cycle,invite){
  if(!api.openPatch || hour<9 || hour>=18 || (hour>=12&&hour<14) || r.energy<58 ||
     s.weather?.temperatureC>32 || (cycle+i)%4!==3)return;
  const pick=(Math.floor((cycle+i)/4)+day)%6;
  if(pick===0 && hour>=14 && wind(s.time,r.x,r.z)>.57)invite('kite',7);
  if(pick===1 && s.people.filter(p=>!p.needTask&&!p.sleepUntil&&!p.cargo&&p.energy>56&&Math.hypot(p.x-r.x,p.z-r.z)<10).length>=3)invite('rope',7);
  if(pick===2)invite('planes',6);
  if(pick===3 && api.river){
    const bank=api.river(r);
    if(bank&&Math.hypot(bank.x-r.x,bank.z-r.z)<16)invite('stones',7,null,{bank});
  }
  if(pick===4){
    const beach=coastSpot(s,r);
    if(beach && tideAt(s.time).low)invite('frescobol',8,null,{beach});
  }
  if(pick===5 && day%7>=5){
    const cover=api.shade?.(r)[0]||sites.find(p=>['house','shed'].includes(p.key)&&Math.hypot(p.x-r.x,p.z-r.z)<7);
    if(cover)invite('hiding',7,null,{cover:{x:cover.x,z:cover.z}});
  }
}
export function playTurn(s,r,a,people,index,t,api){
  const cycle=t%14;
  switch(a.kind){
    case 'kite':a.animation=index?'look':'flyKite';break;
    case 'rope':
      a.role=(index+Math.floor(t/16))%3;
      a.animation=t>15 && (t+1)%16<2?'look':a.role===2?'jumpRope':'turnRope';
      a.facing={x:a.anchor.x,z:a.anchor.z+(a.role===0?-1:1)};
      break;
    case 'stones':
      a.facing={x:32+riverCenter((r.z-32)*2,s.landSeed)/2,z:r.z};
      a.animation=Math.floor(t/7)%2===index?'skipStone':'look';
      break;
    case 'planes':case 'hiding':{
      const hide=a.kind==='hiding';
      a.animation=hide?(index?'look':'counting'):cycle<3?'fold':cycle<7?'launchPlane':'look';
      if(!a.trip && t>(hide?(index?3:11):7)){
        const point=hide?api.groundSpot(r,a.cover,index+3,false,true):a.landing;
        if(point && api.route(r,point)){
          a.trip=true;a.target=point;a.arrived=false;r.target=null;r.idleGoal=point;api.go(r,point);
        }
      }
      if(a.trip && a.arrived)a.foundAt??=t;
      if(a.trip)a.animation=hide?(t-a.foundAt<3?(index?'laugh':'tease'):'grin'):t-a.foundAt>1.4?'look':'pickup';
      if(a.foundAt && t-a.foundAt>5)a.duration=a.elapsed;
      if(a.trip && a.arrived){a.recovered=t-a.foundAt>1;a.facing=people[(index+1)%people.length].downtime.target;}
      break;
    }
    case 'frescobol':a.animation=index?'batBack':'bat';break;
  }
}
