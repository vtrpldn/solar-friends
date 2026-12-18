import {isCoastal,shoreZ,tideAt} from './coast-layout.js';
import {canPaddle} from './canoe.js';
import {HOUR} from './weather.js';

export const outings={
  dawn:['Walking at sunrise','Coming for a walk?','Let me grab my shoes.','caught the early light.',3],
  trail:['Walking among the trees','Come see what I found.','Which way?','took a nature walk.',3],
  riverside:['Picnic by the river','Shall we sit here?','I brought fruit.','shared a riverside picnic.',3],
  stars:['Stargazing','See those three in a line?','Just above the trees?','watched the stars together.',4],
  shore:['Afternoon on the beach','Look at this shell.','Tiny, isn’t it?','explored the beach.',3],
};
export function coastSpot(s,r){
  if(!isCoastal(s.landSeed))return;
  const x=Math.round(r.x),z=Math.floor(32+shoreZ((x-32)*2,s.landSeed)/2)-2;
  if(Math.abs(z-r.z)<22)return {x,z};
}
export function outingChoices(s,r,i,api,sites,hour,day,cycle,invite,add,food){
  const n=cycle+i+day;
  if(hour>=19 && hour<21.5 && s.weather?.cloudCover<.42 && n%5===0)invite('stars',8);
  if(hour<6||hour>=18||s.weather?.temperatureC>33)return;
  if(hour>=9 && hour<16 && n%9===0 && (r.lastPaddle==null||s.time-r.lastPaddle>24*HOUR)){
    const pier=sites.find(p=>p.key==='fishing-pier' && Math.hypot(p.x-r.x,p.z-r.z)<18 && canPaddle(s,r,p));
    if(pier)add({kind:'paddle',key:'paddle',building:pier,site:pier.id,score:8,label:'Taking the canoe out',duration:2,animation:'look'});
  }
  // Stagger invitations so the first free resident does not lead every afternoon.
  if(!api.shade || n%7!==4)return;
  if(hour<8||hour>=14){
    const tree=api.shade(r)[0];
    if(tree || hour<8)invite(hour<8?'dawn':'trail',7,null,{destination:tree?{x:tree.x,z:tree.z}:{x:r.x+5,z:r.z}});
  }
  if(hour>=11&&hour<15&&food(s)>s.people.length*2&&api.river && r.needs.hunger<87){
    const bank=api.river(r);
    if(bank && Math.hypot(bank.x-r.x,bank.z-r.z)<17)invite('riverside',9,null,{bank});
  }
  const beach=coastSpot(s,r);
  if(beach&&hour>=13&&hour<17 && tideAt(s.time).level<.8)invite('shore',8,null,{beach});
}
export function outingPose(s,r,a,t,index){
  switch(a.kind){
    case 'stars':a.animation=t<4?'crossSit':'skyWatch';break;
    case 'dawn':case 'trail':
      a.animation=t<9?'look':index?'crossSit':'photo';
      a.facing=a.destination;break;
    case 'shore':
      a.animation=t<7?'shell':t<15?'look':t<23?'sandDraw':s.weather.temperatureC>=27?'swim':'crossSit';
      a.facing={x:a.target.x,z:a.target.z+3};
      a.waterZ=32+shoreZ((a.target.x-32)*2,s.landSeed)/2+.9;break;
  }
}
