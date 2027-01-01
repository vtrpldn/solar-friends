// Why a building is not moving faster, in one sentence. Everything here is read from what
// residents are doing right now; nothing is stored.
import {workers} from './family.js';
import {HOUR} from './weather.js';
import {constructionProgress,carriedLoads,crewLimit,crewEfficiency} from './construction-logistics.js';
import {PROJECTS,PROCESSES,offDuty,requiredLoads} from './simulation.js';
import {campLoads} from './portable-camp.js';
import {outOf} from './amounts.js';

const join=list=>list.length<2?list.join(''):list.slice(0,-1).join(', ')+' and '+list.at(-1);
function doing(s,r){
  if(r.action==='town')return 'on a town trip';
  if(r.outsideWork)return 'at work in town';
  if(r.sleepUntil||r.tentPhase||r.action==='rest')return 'resting';
  if(r.needTask)return 'eating or washing';
  if(r.canoe)return 'out in the canoe';
  const op=s.operations?.find(o=>o.id===r.operation&&!o.done);
  if(op?.water)return op.water.service?'emptying the latrine':'fetching water';
  if(op?.farm)return 'tending beds';
  if(op)return PROCESSES[op.recipe]?.gathering?'gathering materials':'making supplies';
  if(r.job!=null)return 'on another building';
  if(r.unpack&&s.unpack)return 'unpacking the camp';
  return 'free';
}
export function elsewhere(s,project){
  const groups=new Map();
  for(const r of s.people){
    if(r.job===project.id)continue;
    const what=doing(s,r);
    if(what!=='free')groups.set(what,(groups.get(what)||0)+1);
  }
  return [...groups].sort((a,b)=>b[1]-a[1]).map(([what,n])=>n+' '+what);
}
// Game hours of walking left, from the pile to the site and back, one load at a time.
export function haulingHours(s,project,loads=requiredLoads(project)){
  const left=Math.max(0,loads-project.delivered), crew=Math.max(1,Math.min(crewLimit(PROJECTS[project.key]),workers(s).length));
  const trip=2*Math.max(3,Math.hypot(project.x-s.stock.x,project.z-s.stock.z))/.7;
  return left*trip/crew*.45/60;
}
// Working hours to the end with the people on it now; 0 while nobody is, or while it waits for materials.
export function hoursLeft(s,project){
  const def=PROJECTS[project.key],crew=s.people.filter(r=>r.job===project.id).length;
  if(!crew||project.pendingMaterials||project.localSupply||project.key==='road')return 0;
  const pace=crew*crewEfficiency(crew);
  return (project.digging||0)/HOUR/crew+haulingHours(s,project)+Math.max(0,def.work-project.work)*.45/60/pace;
}
export function constructionReason(s,project){
  const def=PROJECTS[project.key], loads=requiredLoads(project);
  if(project.work>=def.work)return 'Finished';
  if(project.pendingMaterials||project.localSupply)return constructionProgress(s,project,def,loads).detail;
  if(s.unpack&&campLoads(s).length>s.unpack.delivered.length)return 'Waiting for the camp to be unpacked.';
  const crew=s.people.filter(r=>r.job===project.id), moving=crew.reduce((n,r)=>n+carriedLoads(r),0);
  const off=offDuty(s);
  const state=project.digging>0?'Levelling by hand, about '+Math.ceil(project.digging/HOUR)+' person-hours of digging left':project.delivered<loads?outOf(project.delivered,loads,'loads')+' carried over':Math.floor(project.work/def.work*100)+'% built';
  if(off&&!crew.length)return state+'. '+(off==='rain'?'Work resumes when the rain stops.':'Work resumes at 06:00.');
  const busy=elsewhere(s,project), who=busy.length?' '+join(busy)+'.':'';
  if(!crew.length)return state+'. Nobody is here yet:'+(who||' residents are on their way.');
  if(project.digging>0)return state+' · '+crew.length+(crew.length===1?' person':' people')+' on site.'+(crew.length<2?who:'');
  const hours=haulingHours(s,project,loads);
  if(project.delivered<loads)return state+(moving?', '+moving+' on the way':'')+(hours>=1?' · about '+Math.ceil(hours)+' working hours of carrying left':'')+'.'+(crew.length<2?who:'');
  return state+' · '+crew.length+(crew.length===1?' person':' people')+' on site.'+(crew.length<2?who:'');
}
