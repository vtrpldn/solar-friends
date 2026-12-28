// Draws goats that got out where the simulation has them (goat-escapes.js), instead of in their pen.
// The models stay children of the pen, so their places are worked out in its turned frame.
import {animateAnimals} from '../library/animal-motion.js';

const SPREAD=[[0,0],[1.15,.5],[-.7,1.1],[.6,-1.05]];
/** `world(x,z)` gives scene coordinates of a cell, height included. Returns false for a pen at home. */
export function showStrays(entry,time,dt,world){
  const g=entry.pen?.strays;
  if(!g){
    if(entry.herd){entry.herd=null;for(const a of entry.animals)if(a.home){Object.assign(a,a.home);delete a.home;}}
    return false;
  }
  const at=entry.herd??={x:g.x,z:g.z,yaw:0};
  // The simulation moves them once a second; the drawing walks the same way without the steps.
  const blend=dt>0?1-Math.exp(-3*dt):0,dx=g.x-at.x,dz=g.z-at.z;
  if(Math.hypot(dx,dz)>6)Object.assign(at,{x:g.x,z:g.z});
  else{at.x+=dx*blend;at.z+=dz*blend;}
  if(Math.hypot(dx,dz)>.12)at.yaw=Math.atan2(dx,dz);
  const {root}=entry,turn=-root.rotation.y,cos=Math.cos(turn),sin=Math.sin(turn);
  entry.animals.forEach((a,i)=>{
    const [sx,sz]=SPREAD[i%SPREAD.length],spot=world(at.x+sx/2,at.z+sz/2);
    const x=spot.x-root.position.x,z=spot.z-root.position.z;
    a.home??={x:a.x,y:a.y,z:a.z,yaw:a.yaw};
    // Heads down among the leaves, each facing its own way; in line behind a keeper.
    Object.assign(a,{x:x*cos+z*sin,z:z*cos-x*sin,y:a.home.y+spot.y-root.position.y,yaw:at.yaw+turn-Math.PI/2});
  });
  animateAnimals(entry.animals,time);
  if(Math.hypot(dx,dz)>.12)for(const a of entry.animals)a.root.rotation.y=a.yaw;
  return true;
}
