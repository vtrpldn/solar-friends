import * as T from 'three';
import {ball,box,beam} from '../workshop/models.js';
import {wind} from './playtime.js';
const pi=Math.PI;
function ribbon(g,n,color){
  const coords=new T.BufferAttribute(new Float32Array(3*(n+1)),3);
  const line=new T.Line(new T.BufferGeometry().setAttribute('position',coords),new T.LineBasicMaterial({color}));
  line.frustumCulled=false;g.add(line);
  return fn=>{for(let i=0;i<=n;i++)coords.setXYZ(i,...fn(i/n));coords.needsUpdate=true;};
}
export function playScene(scene){
  const objects=new Map();
  function prop(key,create){
    if(!objects.has(key)){
      const g=new T.Group();scene.add(g);create(g);objects.set(key,g);
    }
    const g=objects.get(key);g.visible=true;return g;
  }
  const from=new T.Vector3(),to=new T.Vector3();
  return (s,actors,time)=>{
    for(const g of objects.values())g.visible=false;
    for(const [i,r] of s.people.entries()){
      const a=r.downtime,actor=actors[i];
      const visit=r.needTask||a;
      if(visit?.slot===0&&visit.animation==='kick'&&visit.companion){
        const teammate=actors[s.people.findIndex(p=>p.id===visit.companion)];
        if(teammate){
          const b=prop('pitch',g=>ball(g,.15,'plaster'));
          const u=1-Math.abs(time/2%2-1);
          b.position.lerpVectors(actor.position,teammate.position,u);
          b.position.y+=.18+1.3*u*(1-u);
        }
      }
      if(!actor?.visible||!a?.arrived||!a.sharedTime||r.walk.length)continue;
      const t=Math.max(0,a.sharedTime-(s.time-time));
      const mate=()=>actors[s.people.findIndex(p=>p.downtime?.circle===a.circle && p.downtime.part===1)];
      if(a.kind==='meteors'&&!a.part){
        const u=t%7/7;
        const g=prop('meteor',g=>beam(g,[0,0,0],[1.4,.6,0],.048,'plaster'));
        g.position.copy(actor.position).add(from.set(8-18*u,13-6*u,-4));
        g.scale.setScalar(Math.sin(pi*u));
      }
      if(a.kind==='kite' && !a.part){
        const g=prop('kite',g=>{
          g.string=ribbon(g,16,0xfce9b2);g.tail=ribbon(g,14,0xe24e27);
          const wing=new T.Group();g.add(wing);g.wing=wing;
          for(const sign of [-1,1]){
            const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,.69,0,sign*.57,.18,.09,0,-.81,0],3));
            geo.computeVertexNormals();
            wing.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:sign>0?0xffba27:0xdc3456,side:T.DoubleSide})));
          }
          beam(wing,[0,.69,0],[0,-.81,0],.027,'timber');
        });
        const gust=wind(time,r.x,r.z),lift=T.MathUtils.smoothstep(Math.min(t,a.remaining),0,6);
        g.position.copy(actor.localToWorld(from.set(.13,1.36,.37)));
        const x=(3+gust*2)*lift,y=(5+gust*2)*lift+.5,z=1.6*Math.sin(t*.8)*lift;
        g.wing.position.set(x,y,z);g.wing.rotation.set(-.35,.42+.43*Math.sin(time*.82),.34*Math.sin(t));
        g.string(u=>[x*u,y*u-.85*lift*u*(1-u),z*u]);
        g.tail(u=>[x+.18*Math.sin(6*u-4*t)*u,y-.68-1.74*u*lift,z+.41*Math.cos(t*3-u*5)*u]);
      }
      if(a.kind==='shore' && a.animation==='sandDraw'){
        const trace=prop('trace'+a.part,g=>g.line=ribbon(g,24,0x9f7046));
        trace.position.copy(actor.position);trace.rotation.y=actor.rotation.y;
        trace.line(u=>[.23*Math.sin(u*10),.055,.48+.44*u*Math.min(1,(t-15)/3)]);
      }
      if(a.kind==='rope' && a.role===0 && a.count===3 && a.animation==='turnRope'){
        const turner=actors[s.people.findIndex(p=>p.downtime?.circle===a.circle && p.downtime.role===1)];
        if(!turner)continue;
        const g=prop('rope',g=>g.line=ribbon(g,26,0xffcc54));
        actor.localToWorld(from.set(.1,0,.34));turner.localToWorld(to.set(.1,0,.34));
        const phase=t*5.4;
        g.line(u=>[T.MathUtils.lerp(from.x,to.x,u)+Math.sin(phase)*Math.sin(pi*u),
          T.MathUtils.lerp(from.y,to.y,u)+1.04-Math.cos(phase)*(.14+.87*Math.sin(pi*u)),
          T.MathUtils.lerp(from.z,to.z,u)]);
      }
      if(a.kind==='frescobol'&&!a.part&&mate()){
        const g=prop('frescobol',g=>ball(g,.087,'shirt'));
        actor.localToWorld(from.set(.24,1.35,.52));mate().localToWorld(to.set(.24,1.35,.52));
        const u=1-Math.abs(t/.84%2-1);
        g.position.lerpVectors(from,to,u);g.position.y+=1.1*u*(1-u);
      }
      if(a.kind==='planes'&&!a.trip){
        const g=prop('plane'+a.part,g=>{
          for(const side of [-1,1])box(g,.14,.015,.39,'plaster',.052*side,0,0).rotation.set(0,-.3*side,.24*side);
        });
        const u=T.MathUtils.smoothstep(t,4.1,7);
        actor.localToWorld(from.set(.16,1.23,.34));
        g.position.copy(from).add(to.set(4*u,1.8*u-3*u*u,2*u));
        g.rotation.set(.52*u,1.1,.21*Math.sin(t*5));
      }
      if(a.kind==='planes'&&a.trip&&!a.recovered){
        const g=objects.get('plane'+a.part);
        if(g)g.visible=true;
      }
      if(a.animation==='skipStone'||a.animation==='splash'){
        const splash=a.animation==='splash',u=splash?t*6/(2*pi)%1:(t%7-1.1)/2.2;
        if(u<0||u>1)continue;
        const g=prop('water'+a.part,g=>{for(let j=0;j<9;j++)ball(g,.046,j?'teal':'stone');});
        g.position.copy(actor.position);g.rotation.y=actor.rotation.y;
        for(const [j,p] of g.children.entries()){
          const k=splash?u:u*4%1;
          p.visible=splash||!j||u>.25;
          p.position.set((j-4)*k*.1,splash?1+3*u*(1-u):Math.max(0,1-4*u)+k*(1-k)*(1-u)*2,.3+u*(splash?1.6:5));
        }
      }
      if(a.kind==='riverside'&&!a.part){
        const g=prop('picnic',g=>{
          box(g,1.55,.024,1.23,'tile');
          for(let k=-3;k<=3;k++)box(g,.058,.01,1.23,'plaster',k*.2,.016);
          for(let k=0;k<4;k++)ball(g,.088,k%2?'leaf':'shirt',-.47+.12*k,.11,.34);
          box(g,.14,.37,.14,'teal',.55,.19,.36);
        });
        g.position.copy(actor.position);g.position.y+=.035;
      }
    }
  };
}
