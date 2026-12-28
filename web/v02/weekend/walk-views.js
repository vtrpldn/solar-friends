// The walks behind the Access and Comfort views: the routes residents take, measured in metres.
//
// Everything is asked of a copy of the village with nobody in it. The copy shares the land and the
// buildings but has its own route cache, so looking at a view cannot change where anybody walks.
// Measuring a large village takes longer than a frame has, so work(budget) does a little at a
// time. Until a walk is measured again after a change, its last answer stands.
import {PROJECTS,onLand,supplyWalk,homeWalks} from './simulation.js';
import {tendedProjects} from './wild-land.js';
import {METRES_PER_CELL} from '../library/scale.js';

const WAYS=new Set(['road','bridge']);
export const walkMetres=walk=>Math.round(walk.cells*METRES_PER_CELL);

export function walkViews(){
  let source=null,view=null,ground='',land=null,mode='',walks=new Map(),queue=[];
  const measure={
    access:{wants:(p,def)=>!def.natural&&!WAYS.has(def.kind||p.key),of:supplyWalk},
    comfort:{wants:(p,def)=>def.kind==='home'&&p.work>=def.work&&!p.removal,of:homeWalks},
  };
  // Call when the view is drawn afresh. Tanks fill and pantries empty all the time, so Comfort
  // looks again at every home; that is quick while the land, and so the routes, stay the same.
  function begin(s,id){
    // A route is remembered until the land changes. Mud on the farm track and the tracks people
    // wear also move routes, so those start a new copy: mud at once, worn tracks once a day.
    const now=`${!!s.mainRoad?.muddy}:${s.footfall?.day}`;
    if(source!==s||id!==mode){walks=new Map();queue=[];land=null;}
    if(source!==s||ground!==now){view={};land=null;}
    source=s;ground=now;mode=id;
    for(const key of Object.keys(view))if(!(key in s))delete view[key];
    Object.assign(view,s,{people:[]});
    onLand(view,navigation=>{
      if(land===navigation&&(id==='access'||queue.length))return;
      land=navigation;
      queue=tendedProjects(s,PROJECTS).filter(p=>PROJECTS[p.key]&&!p.felled&&measure[id].wants(p,PROJECTS[p.key]));
      const wanted=new Set(queue.map(p=>p.id));
      for(const known of walks.keys())if(!wanted.has(known))walks.delete(known);
    });
  }
  // Measures for about `budget` milliseconds, at least one site. Returns whether any is left.
  function work(budget=Infinity){
    if(!queue.length)return false;
    const until=performance.now()+budget;
    onLand(view,()=>{do{const p=queue.shift();walks.set(p.id,measure[mode].of(view,p));}while(queue.length&&performance.now()<until);});
    return queue.length>0;
  }
  return {begin,work,of:p=>walks.get(p.id)};
}
// Every walk of a view at once, for whoever cannot wait.
export function measuredWalks(s,id){
  const walks=walkViews();
  walks.begin(s,id);walks.work();
  return walks;
}
