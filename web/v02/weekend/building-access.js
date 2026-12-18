import {bedLayout,bedWorld} from './cultivation.js';
import {FUNCTIONAL_PROGRAM} from '../library/functional-program.js';
import {FUNCTIONAL_LAYOUTS, HOME_CHARACTER} from '../library/functional-layouts.js';
import {METRES_PER_CELL} from '../library/scale.js';
import { COMMUNITY } from '../library/community-defs.js';
// Coordinates are simulation cells (2 metres). Placement reservations remain unchanged.
export const BODY_RADIUS=.16;
// These items stand directly on existing paving without a graded foundation.
const streetFurniture=new Set(['garden-bench','picnic-table','streetlight','wayfinding-sign',
 'rain-barrel','tool-rack','seedling-bench','woodpile','clothesline','hammock','wash-station',
 'farm-gate','fire-circle','table-canopy','camp-kitchen','food-safe']);
export const standsOnRoad=key=>streetFurniture.has(key);
const small={ 'rain-barrel':[.48,.425], 'wayfinding-sign':[.18,.18], 'tool-rack':[.65,.24], 'supply-5':[1,.45], 'garden-bench':[.8,.3] };
export function accessGeometry(p,def,size) {
 const [w,d]=size,cx=p.x+(w-1)/2,cz=p.z+(d-1)/2;
 const completed=p.work>=def.work;
 if(completed&&(p.cultivation||p.key==='field')){
  const a=(p.rotation||0)*Math.PI/2,beds=bedLayout(p);
  const solids=beds.map(b=>{const c=bedWorld(p,b,size);return {...c,w:((p.rotation||0)%2?b.d:b.w)/2,d:((p.rotation||0)%2?b.w:b.d)/2};});
  if(p.key==='greenhouse')for(const wall of [{x:-3,z:0,w:.08,d:10},{x:3,z:0,w:.08,d:10},...[-5,5].flatMap(z=>[-1.75,1.75].map(x=>({x,z,w:2.5,d:.08})))]){
   const c=bedWorld(p,wall,size);solids.push({...c,w:((p.rotation||0)%2?wall.d:wall.w)/2,d:((p.rotation||0)%2?wall.w:wall.d)/2});
  }
  const work=beds.map(b=>{const c=bedWorld(p,b,size);return {x:c.x+Math.cos(a)*.5,z:c.z-Math.sin(a)*.5};});
  return {solids,entrances:[],work,delivery:work,placement:{x:cx,z:cz,w,d}};
 }
 if(completed&&p.key==='square'){
  const solids=[],turned=(p.rotation||0)%2;
  const add=(x,z,w,d)=>solids.push({...bedWorld(p,{x,z},size),w:(turned?d:w)/2,d:(turned?w:d)/2});
  for(const side of [-3.5,3.5]){
   add(0,side,2.4,.64);
   add(side,0,.64,2.4);
   for(const x of [-1.7,1.7])add(x,side,.72,.72);
  }
  const front=bedWorld(p,{x:0,z:4.9},size);
  return {solids,entrances:[],work:[front],delivery:[front],placement:{x:cx,z:cz,w,d}};
 }
 if(completed&&COMMUNITY[def.kind]?.leisure){
  const solids=[];
  const add=(x,z,width,depth)=>{
   const turned=(p.rotation||0)%2;
   solids.push({...bedWorld(p,{x,z},size),w:(turned?depth:width)/2,d:(turned?width:depth)/2});
  };
  // The front two metres form the stage or apron. Keep the back garden
  // and furniture solid, but let people walk onto the whole dance floor.
  if(def.kind==='campo-varzea'){for(const x of [-6,6])add(x,0,.4,3);}
  else if(def.kind!=='dance-courtyard')add(0,-1,6,4);
  if(['domino-pavilion','casa-jogos'].includes(def.kind)){
   add(0,2,1.15,.85);
   for(const x of [-2.46,2.46])add(x,2.56,.285,.285);
  }
  if(def.kind==='dance-courtyard'){
   for(const x of [-2.62,2.62])for(const z of [-2.62,1.55])add(x,z,.34,.34);
   add(0,-2.56,1.6,.48);
  }
  if(def.kind==='painting-garden')for(const x of [-1,1])add(x,1.15,.9,.62);
  const front=bedWorld(p,{x:0,z:4},size);
  return {solids,entrances:[],work:[front],delivery:[front],placement:{x:cx,z:cz,w,d}};
 }
 // Walk out along the deck from dry land. The side rails and boat
 // keep the route centred and the last bay stays clear of foot traffic.
 if(def.kind==='fishing-pier'){
  const entrance={x:cx,z:p.z-1};
  const solids=completed?[-1,1].map(side=>({x:cx+side,z:cz,w:1,d})): [{x:cx,z:cz,w,d}];
  return {solids,entrances:[entrance],work:[completed?{x:cx,z:p.z+4}:entrance],delivery:[entrance],placement:{x:cx,z:cz,w,d}};
 }
 // Harvest from dry sand even when the tide turns.
 if(def.kind==='wild-shellfish'){
  const work=[{x:cx,z:p.z-1},{x:p.x,z:p.z-1},{x:p.x+w-1,z:p.z-1}];
  return {solids:[{x:cx,z:cz,w,d}],entrances:[],work,delivery:work,placement:{x:cx,z:cz,w,d}};
 }
 const propDimensions=completed&&small[p.key];
 const layout=FUNCTIONAL_LAYOUTS[p.key];
 const angle=(p.rotation||0)*Math.PI/2;
 const shell=completed&&def.kind==='home'&&FUNCTIONAL_PROGRAM[p.key]?.shell;
 let dimensions=propDimensions||(shell&&shell.map(n=>n/METRES_PER_CELL));
 if(dimensions&&(p.rotation||0)%2)dimensions=[dimensions[1],dimensions[0]];
 // A car shelter is posts and a roof over cells walkers already avoid, at every stage.
 const open=def.kind==='carport'||(completed&&['shed','rain-shelter'].includes(def.kind));
 const offset=shell&&layout?.terrace?-1/METRES_PER_CELL:0;
 const solids=open?[]:[{x:cx+Math.cos(angle)*offset,z:cz-Math.sin(angle)*offset,w:dimensions?.[0]||w,d:dimensions?.[1]||d}];
 const depth=(p.rotation||0)%2?w:d;
 const lateral=layout?(HOME_CHARACTER[p.key].doorX-(layout.terrace?1:0))/METRES_PER_CELL:0;
 const front={x:cx+Math.round(Math.sin(angle))*(depth+1)/2+Math.round(Math.cos(angle))*lateral,z:cz+Math.round(Math.cos(angle))*(depth+1)/2-Math.round(Math.sin(angle))*lateral};
 if(completed&&COMMUNITY[def.kind]?.sheltered&&!open){
  const rect=solids[0],rotation=p.rotation||0;
  if(rotation%2){rect.w=Math.max(0,w-1);rect.x-=rotation===1?.5:-.5;}
  else {rect.d=Math.max(0,d-1);rect.z-=rotation===0?.5:-.5;}
 }
 const doorway=['home','workshop','kitchen','wash-station','eco_toilet'].includes(def.kind);
 const work=propDimensions?[{x:cx+Math.round(Math.sin(angle))*.75,z:cz+Math.round(Math.cos(angle))*.75}]:[front];
 return {solids,entrances:doorway?[front]:[],work,delivery:[front],placement:{x:cx,z:cz,w,d}};
}
export function insideSolid(point,solid,radius=0) {
 return Math.abs(point.x-solid.x)<solid.w/2+radius&&Math.abs(point.z-solid.z)<solid.d/2+radius;
}
export function segmentHitsSolid(from,to,solid,radius=BODY_RADIUS) {
 // Starting inside a solid, a walker may step out of it.
 if(Math.min(solid.w/2+radius-Math.abs(from.x-solid.x),solid.d/2+radius-Math.abs(from.z-solid.z))>=0&&Math.hypot(to.x-from.x,to.z-from.z)>1e-9)return false;
 let enter=0,leave=1;
 // The same slab test along x, then along z.
 let delta=to.x-from.x,lo=solid.x-solid.w/2-radius,hi=solid.x+solid.w/2+radius;
 if(Math.abs(delta)<1e-9){if(from.x<lo||from.x>hi)return false;}
 else {const t1=(lo-from.x)/delta,t2=(hi-from.x)/delta;enter=Math.max(enter,Math.min(t1,t2));leave=Math.min(leave,Math.max(t1,t2));}
 delta=to.z-from.z;lo=solid.z-solid.d/2-radius;hi=solid.z+solid.d/2+radius;
 if(Math.abs(delta)<1e-9){if(from.z<lo||from.z>hi)return false;}
 else {const t1=(lo-from.z)/delta,t2=(hi-from.z)/delta;enter=Math.max(enter,Math.min(t1,t2));leave=Math.min(leave,Math.max(t1,t2));}
 return enter<=leave;
}
