import {ball as lump,eyes,finish,foot,joint,sides,skin,tube} from '../library/animal-builder.js';
import {playScene} from './play-scene.js';
import * as THREE from 'three';
import {ball,beam,box,cylinder} from '../workshop/models.js';
import {footballBeat} from './neighbourhood.js';
const {smoothstep:smooth,lerp}=THREE.MathUtils;
const forward=new THREE.Vector3(0,0,1);

export function activityOffset(a,entry,offset,target,lag,yaw){
  const t=Math.max(0,a.elapsed-lag);
  const ease=smooth(t,0,1.65)*smooth(a.duration-t,0,1.65);
  if(a.kind==='rope' && a.count===3 && a.sharedTime){
    const t=a.sharedTime-lag;
    const round=Math.floor((t+1)/16);
    const f=smooth(t-round*16,-1,1);
    const lanes=[2.28,-2.28,0];
    const role=(a.part+round)%3;
    offset.z=lerp(lanes[(role+2)%3],lanes[role],f)-lanes[a.part];
    offset.x=(a.part-1)*.9*Math.sin(f*Math.PI);
    if(!round)offset.set(0,0,0);
  }
  if(a.count===2 && (a.kind==='charades'||a.kind==='peteca')){
    const u=(a.sharedTime||0)-lag-(a.kind==='charades'?11:12);
    const approach=smooth(u,-1.3,.2)-smooth(u,1.6,2.9);
    offset.set(Math.sin(yaw),0,Math.cos(yaw)).multiplyScalar(1.8*approach);
  }
  if(a.kind==='football' && a.sharedTime){
    const beat=footballBeat(a.sharedTime-lag);
    const step=beat.goal?0:.31*Math.sin(Math.PI*beat.flight);
    offset.set(step*Math.sin(yaw),0,step*Math.cos(yaw));
  }
  if(a.kind==='rede' && entry){
    const angle=.109*Math.sin(1.83*t)*ease;
    const fabric=entry.root.getObjectByName('rede');
    if(fabric){
      fabric.rotation.x=angle;
      fabric.position.set(0,1.41*(1-Math.cos(angle)),-1.41*Math.sin(angle));
    }
    offset.set(0,0,-.68*Math.sin(angle));
    entry.root.localToWorld(offset).sub(target).multiplyScalar(ease);
    return entry.root.rotation.y;
  }
  if(['hang','collectWash'].includes(a.kind) && entry){
    offset.set((a.kind==='hang'?1:-1)*.83*Math.cos(t*.77),0,.72);
    entry.root.localToWorld(offset).sub(target).multiplyScalar(ease);
    return entry.root.rotation.y+Math.PI;
  }
  if(a.kind==='shore' && a.waterZ!=null && a.sharedTime){
    const u=smooth(a.sharedTime-lag,20,27)*smooth(Math.min(a.duration-t,a.remaining??60),0,6);
    if(a.animation==='swim'){offset.z=2*(a.waterZ-a.target.z)*u;offset.y=-.78*u;}
  }
  if(a.kind==='banho' && a.waterX!=null && a.sharedTime){
    const play=a.sharedTime-lag;
    const leave=smooth(Math.min(a.duration-t,a.remaining??60),0,5);
    offset.x=2*(a.waterX-a.target.x)*smooth(play,0,6)*leave;
    offset.y=-.91*smooth(play,3,8)*leave;
    offset.z=.31*Math.sin(t*.94)*smooth(play,5,8)*leave;
    if(leave<1)return yaw+Math.PI;
  }
  return yaw;
}

// The caramelo of every Brazilian street: lean, short-haired and the colour of toffee.
function caramelo(){
  const dog=new THREE.Group(),body=joint(dog),coat=0xc08a4c,dark=0x4a3427,pale=0xeedcb8;
  tube(body,[[.45,-.36,.035,.05],[.455,-.3,.085,.1],[.46,-.14,.085,.095],[.435,.06,.105,.135],[.45,.2,.095,.125],[.5,.28,.06,.085]],
    ({up,z})=>up<-.4&&z>0?pale:coat);
  const head=joint(dog,0,.5,.22);
  tube(head,[[.49,.2,.07,.095],[.585,.28,.056,.066],[.635,.31,.052,.06]],({z})=>z>.24&&z<.3?0x397c72:coat);
  tube(head,[[.65,.24,.055,.058],[.675,.31,.078,.073],[.665,.38,.056,.052],[.64,.46,.034,.035],[.635,.51,.026,.026]],({ring})=>ring>1?dark:coat);
  lump(head,0x231c1a,[0,.65,.515],[.021,.017,.014]);
  lump(head,0xc0564a,[0,.607,.475],[.014,.022,.024]);
  eyes(head,.053,.695,.375,.013);
  for(const s of sides){
    // Ears stand at the root and fold over at the tip.
    skin(head,s,0x8f6236,[[s*.03,.735,.315],[s*.075,.71,.32],[s*.11,.755,.3],[s*.07,.785,.29]]);
    skin(head,s,0x7d5530,[[s*.07,.785,.29],[s*.11,.755,.3],[s*.125,.7,.345],[s*.09,.725,.35]]);
  }
  const tail=joint(dog,0,.5,-.34);
  tube(tail,[[.77,-.4,.008,.01],[.72,-.475,.018,.02],[.6,-.46,.024,.024],[.49,-.33,.026,.028]],({ring})=>ring?coat:pale,6);
  const legs=[];
  for(const side of sides)for(const end of [-1,1]){
    const x=.065*side,z=end*.185-.02,hind=end<0,leg=joint(dog,x,.42,z);
    tube(leg,[[.44,z,.045,hind?.08:.055,x],[.23,z+(hind?.035:-.01),.026,.032,x],[.13,z-(hind?.035:0),.02,.023,x],[.03,z,.019,.021,x]],({ring})=>ring>1?pale:coat,6);
    foot(leg,pale,x,z,.025,.035,.022,.055);
    legs.push({leg,side,end});
  }
  finish(dog);
  // Reuse the resident's walked route. Cut the trail at teleports, trips
  // and building entries rather than interpolating through walls or water.
  let trail=[],length=0,step=0;
  return {dog,follow(actor,dt,time){
    if(!actor){dog.visible=false;trail=[];length=0;return;}
    const here=actor.position;
    const gap=trail.length?trail.at(-1).distanceTo(here):0;
    if(gap>3){trail=[];length=0;}
    if(!trail.length || gap>.05){
      if(trail.length)length+=gap;
      trail.push(here.clone());
    }
    if(length<1.23){dog.visible=false;return;}
    dog.visible=true;
    const old=dog.position.clone();
    let span=trail[0].distanceTo(trail[1]);
    while(trail.length>2 && length-span>1.23){
      length-=span;trail.shift();span=trail[0].distanceTo(trail[1]);
    }
    dog.position.lerpVectors(trail[0],trail[1],(length-1.23)/span);
    const stride=Math.min(.15,old.distanceTo(dog.position));
    step+=stride*6.5;
    const angle=Math.atan2(here.x-dog.position.x,here.z-dog.position.z);
    dog.rotation.y+=Math.atan2(Math.sin(angle-dog.rotation.y),Math.cos(angle-dog.rotation.y))*(1-Math.exp(-9*dt));
    head.rotation.z=.11*Math.sin(2*time);tail.rotation.y=.8*Math.sin(time*9);
    for(const {leg,side,end} of legs)leg.rotation.x=side*end*Math.sin(step)*Math.min(.63,stride*28);
  }};
}
// Both players use the same clock. Endpoints are the raised palms in
// actor space so the flight follows the pair on rotated or sloping land.
export function makePeteca(scene){
  const shuttle=new THREE.Group();
  scene.add(shuttle);
  shuttle.visible=false;
  ball(shuttle,.089,'tile',0,0,0,[1,.73,1]);
  cylinder(shuttle,.063,.083,.042,'shirt',0,.044,0);
  for(let i=0;i<4;i++){
    const feather=new THREE.Group();
    shuttle.add(feather);
    feather.rotation.y=i*Math.PI/2;
    ball(feather,.047,i%2?'plaster':'teal',0,.193,.051,[.88,3.35,.33]).rotation.x=.32;
    beam(feather,[0,.06,0],[0,.318,.093],.008,'plaster');
  }
  const from=new THREE.Vector3(),to=new THREE.Vector3();
  const palm=(actor,v)=>actor.localToWorld(v.set(.18,1.35,.412));
  return (players,t)=>{
    shuttle.visible=!!(players[0] && players[1]);
    if(!shuttle.visible)return;
    const hit=Math.floor(t/1.4)%2,u=t/1.4%1;
    palm(players[hit],from);palm(players[1-hit],to);
    shuttle.position.lerpVectors(from,to,u);
    shuttle.position.y+=4.905*1.4*1.4*u*(1-u);
    if(t>17 && t<19.4)shuttle.position.y-=.48*Math.sin(Math.PI*(t-17)/2.4);
    shuttle.rotation.set(.27*Math.sin(Math.PI*u),t*5,.14*Math.sin(t*7));
  };
}

function matchBall(scene){
  const group=new THREE.Group();group.visible=false;scene.add(group);
  const sphere=ball(group,.154,'plaster',0,0,0);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    ball(sphere,.045,'teal',.133*Math.cos(a),.133*Math.sin(a),0,[1,1,1],0);
  }
  const posts=[-1,1].map(()=>cylinder(group,.047,.047,1.05,'timberLight'));
  const crossbar=box(group,1.63,.07,.07,'timberLight');
  const from=new THREE.Vector3(),to=new THREE.Vector3(),across=new THREE.Vector3();
  return (players,t)=>{
    group.visible=players.length>1;
    if(!group.visible)return;
    const {pass,flight,goal,phase}=footballBeat(t);
    const start=players[pass%players.length],end=players[(pass+1)%players.length];
    from.copy(start.position);to.copy(end.position);
    const shooter=players[3%players.length],keeper=players[4%players.length];
    forward.subVectors(keeper.position,shooter.position).setY(0).normalize();
    across.set(forward.z,0,-forward.x);
    crossbar.position.copy(keeper.position).addScaledVector(forward,.68);
    crossbar.position.y+=1.04;
    crossbar.rotation.y=Math.atan2(forward.x,forward.z);
    posts.forEach((post,i)=>{post.position.copy(crossbar.position).addScaledVector(across,i? .8:-.8);post.position.y-=.52;});
    if(pass===3)to.copy(keeper.position).addScaledVector(forward,.96).addScaledVector(across,.48);
    const u=goal?1:flight;
    sphere.position.lerpVectors(from,to,u);
    sphere.position.y+=.16+(pass===3?.76:.26)*4*u*(1-u);
    sphere.rotation.x=phase*6;
    if(goal)sphere.position.lerp(from.copy(players[0].position).setY(players[0].position.y+.16),smooth(phase,10,12));
  };
}
function cardTable(scene){
  const table=new THREE.Group();
  table.visible=false;scene.add(table);
  box(table,1.13,.06,1.13,'timber',0,.745,0);
  box(table,1.055,.012,1.055,'teal',0,.782,0);
  for(const x of [-1,1])for(const z of [-1,1])
    box(table,.067,.73,.067,'timberLight',.45*x,.365,.45*z);
  const cards=[];
  for(let i=0;i<4;i++){
    const card=box(table,.108,.009,.168,'plaster',0,.80+i*.008,0);
    const mark=box(card,.042,.004,.042,i%2?'tile':'hair',0,.006,0);
    mark.rotation.y=Math.PI/4;
    cards.push(card);
  }
  return (anchor,players,t)=>{
    table.visible=!!anchor && players.length>=2;
    if(!table.visible)return;
    table.position.copy(anchor);
    table.scale.setScalar(smooth(t,0,.68));
    for(const [i,card] of cards.entries()){
      card.visible=i<players.length && t%7>.51+i*.74;
      if(!card.visible)continue;
      const player=players[(Math.floor(t/7)+i)%players.length];
      const dx=player.position.x-anchor.x,dz=player.position.z-anchor.z;
      const scale=lerp(.49,.14,smooth(t%7-i*.74,.51,1.08));
      card.position.set(dx*scale,.80+i*.008,dz*scale);
      card.rotation.y=Math.atan2(dx,dz)+.14*i;
    }
  };
}

export function createStreetLife(scene,world){
  const {dog,follow}=caramelo();dog.visible=false;scene.add(dog);
  const play=playScene(scene);
  const football=matchBall(scene);
  const peteca=makePeteca(scene);
  const table=cardTable(scene);
  const grill=new THREE.Group();
  grill.visible=false;scene.add(grill);
  for(const x of [-.47,.47])for(const z of [-.29,.29])
    cylinder(grill,.023,.03,.61,'stone',x,.305,z);
  box(grill,1.07,.14,.69,'hair',0,.56,0);
  for(let i=-5;i<=5;i++){
    box(grill,.019,.018,.68,'stone',i*.09,.64,0);
    if(i%2===0)box(grill,.13,.068,.24,i%4?'leaf':'tile',i*.089,.689,.07).rotation.y=i*.1;
  }
  let lastWhistle=-1;
  return (s,actors,visual,dt,whistle,focus)=>{
    const players=[],cards=[],pair=[];
    let rally=0;
    let anchor,handTime;
    let favourite=null,clock=0;
    grill.visible=false;
    for(let i=0;i<s.people.length;i++){
      const r=s.people[i],g=actors[i],a=r.downtime;
      if(!g.visible || s.arrivalAnimating || r.canoe || r.tentPhase || r.action==='town')continue;
      if(i===Math.abs(s.landSeed||0)%5 && !r.sleepUntil && a?.kind!=='banho')favourite=g;
      if(a?.kind==='peteca' && a.arrived && a.sharedTime && !r.walk.length){
        pair[a.part]=g;rally=Math.max(0,a.sharedTime-(s.time-visual.time));
      }
      if(a?.kind==='peDeSerra' && a.part===0 && a.sharedTime && dt>0 && dt<.14){
        const distance=focus.distanceTo(g.position);
        if(distance<16)whistle.forro(a.circle,a.sharedTime,1-distance/16,a.count);
      }
      if(a?.kind==='grill' && a.part===0 && a.sharedTime){
        grill.visible=true;
        grill.position.set(0,0,1.05).applyQuaternion(g.quaternion).add(g.position);
        grill.rotation.y=g.rotation.y;
      }
      if(a?.kind==='football' && a.arrived && a.sharedTime && !r.walk.length){
        players[a.part]=g;clock=a.sharedTime-(s.time-visual.time);
      }
      if(a?.kind==='truco' && a.arrived && a.sharedTime && !r.walk.length){
        cards[a.part]=g;anchor=a.anchor;handTime=a.sharedTime-(s.time-visual.time);
      }
      const slot=Math.floor(visual.time/32);
      if(dt && ['build','produce','install'].includes(r.action) && !r.walk.length && slot!==lastWhistle &&
        (i+slot)%4===0 && focus.distanceTo(g.position)<14){
        lastWhistle=slot;whistle(i);
      }
      if(g.rig.motion?.action!=='walk' || r.cargo)continue;
      const wave=(visual.time+i*2.17)%13;
      if(wave<2.3 && actors.some((b,j)=>i!==j && b.visible && b.position.distanceToSquared(g.position)<9)){
        const amount=smooth(wave,0,.5)*smooth(2.3-wave,0,.5);
        const arm=g.rig.arms[1];
        arm.shoulder.rotation.z+=1.9*amount;
        arm.elbow.rotation.z+=amount*(.76+.41*Math.sin(wave*10));
        arm.shoulder.updateMatrixWorld(true);
      }
    }
    play(s,actors,visual.time);
    peteca(rally>=11&&rally<15||rally>=28&&rally<30?[]:pair,rally);
    football(players.filter(Boolean),Math.max(0,clock));
    table(anchor && world(anchor.x,anchor.z),cards.filter(Boolean),handTime);
    follow(favourite,dt,visual.time);
  };
}
