import {gate} from './commons.js';
import {passesOver} from './resident-control.js';
import {shelterGoats,herdOf,HERD_SIZE} from './animal-care.js';
import {recoveryRate} from '../library/physical-calibration.js';
import {eventSiteError} from './village-life.js';
import {installedProjectMaterials} from './project-materials.js';
import {fittedItems} from './field-fittings.js';
import {nodesChanged} from './wild-land.js';
// Dismantling conserves ownership: one project becomes recovered stock plus waste.
export function removalYield(p,defs,recipes,mode){
 const items=installedProjectMaterials(p,defs);
 for(const recipe of [p.solarUpgrade&&'solar_upgrade',p.coldStorage&&'cold_storage',p.desalination&&'desalination'])if(recipe)for(const [id,n]of Object.entries(recipes[recipe].input))items[id]=(items[id]||0)+n;
 for(const [id,n]of Object.entries(fittedItems(p.cultivation?.beds)))items[id]=(items[id]||0)+n;
 if(p.key==='goat-pasture-empty'&&p.stocked)items.goats=(items.goats||0)+2;
 if(herdOf(p)>1){const goats=defs[p.key].kind==='goat_pasture';items[goats?'goats':'hens']=(items[goats?'goats':'hens']||0)+HERD_SIZE[goats?'goat_pasture':'coop'];}
 const recovered={},lost={};
 for(const [id,n]of Object.entries(items)){
  const living=['goats','hens','bees'].includes(id);
  const factor=living||p.work===0?1:mode==='salvage'?recoveryRate(id,Math.ceil(p.condition??100)):0;
  recovered[id]=Math.floor(n*factor);lost[id]=n-recovered[id];
 }
 if(mode==='salvage'&&p.work>0){
  if(recovered.planks){recovered.reclaimed=(recovered.reclaimed||0)+recovered.planks;delete recovered.planks;}
  for(const id of ['bricks','walls'])if(recovered[id]){
   recovered.aggregate=(recovered.aggregate||0)+recovered[id];delete recovered[id];
  }
 }
 return {recovered,lost};
}
export function removalError(s,id,mode,defs){
  if(s.people.some(r=>r.canoe?.site===id))return 'Wait for the canoe to return.';
 const p=s.projects.find(p=>p.id===id);
 if(!p||defs[p.key].natural||!['salvage','demolish'].includes(mode))return 'Choose a constructed building.';
 if(p.cultivation?.beds.some(b=>['planted','growing','harvestable'].includes(b.stage)))return 'Clear or harvest the standing crops before removing this site.';
 if(p.removal)return 'Resident dismantling is already queued.';
 if(p.strays)return 'Wait until the goats are home.';
 const booking=eventSiteError(s,id);
 if(booking)return booking;
 if(p.pendingMaterials)return 'Wait for the purchased supplies to arrive before dismantling.';
 if(s.operations?.some(o=>!o.done&&o.site===id))return 'Finish the active batch or water job first.';
 if(s.people.some(r=>r.restSite===id&&r.tentPhase))return 'Wait until everyone has left this building.';
 if(s.people.some(r=>r.job===id&&r.cargo))return 'Wait for the current material delivery to finish.';
 return '';
}
// Taking down or moving a part-built site only handles what has been built.
const LABOR={salvage:.3,demolish:.1,move:.2};
export function removalLabor(definition,mode,p){
 return Math.max(30,Math.min(definition.work,p?.work??definition.work)*LABOR[mode]);
}
export function canUndoRemoval(p){
 return !!p?.removal&&(!p.removal.work||!!p.removal.blocked);
}
export function undoRemoval(s,id){
 const p=s.projects.find(p=>p.id===id);
 if(!p?.removal)return 'No dismantling or move is queued.';
 if(!canUndoRemoval(p))return p.removal.mode==='move'?'The move has already started.':'Dismantling has already started.';
 const pending=gate(s,'resume',[id],['land'],'Keep '+p.key+' in its original place');
 if(pending)return pending;
 delete p.removal;
 for(const r of s.people)if(r.removalJob===id){
  delete r.removalJob;
  if(r.action==='build' && !r.job && !r.needTask && !r.operation){
   r.action='idle';r.walk=[];r.target=null;
  }
 }
 return '';
}
export function requestRemoval(s,id,mode,defs){
 const error=removalError(s,id,mode,defs);
 if(error)return error;
 const p=s.projects.find(p=>p.id===id);
 p.removal={mode,work:0,required:removalLabor(defs[p.key],mode,p),status:'Waiting for a resident'};
 delete p.repeat;
 for(const r of s.people)if(r.job===id){r.job=null;r.workSpot=null;r.target=null;r.walk=[];}
 return '';
}
// Finished work can still wait on the village: a taken destination, a last
// crossing or full stores. The reason is checked again every few seconds.
const RECHECK_SECONDS=3;
function settlementError(s,p,api){
 const job=p.removal;
 // The destination check covers the routes a moved bridge has to keep.
 if(job.mode==='move'){const t=job.target;return api.placement(s,p.key,t.x,t.z,p.id,t.rotation);}
 const access=api.bridgeAccessError?.(s,p);
 if(access)return access;
 const {recovered}=removalYield(p,api.defs,api.recipes,job.mode);
 const added=Object.values(recovered).reduce((a,b)=>a+b,0),room=api.capacity({...s,projects:s.projects.filter(a=>a!==p)});
 // Overfull stores do not hold back a site that needs none of their space.
 if(!added&&room>=api.capacity(s))return '';
 return api.stored(s)+added>room?'Make storage space for recovered materials before removal':'';
}
function releaseWorkers(s,p){
 for(const r of s.people)if(r.removalJob===p.id){delete r.removalJob;r.action='idle';r.walk=[];r.target=null;}
}
function settlementBlocked(s,p,api){
 const job=p.removal;
 if(job.blocked&&s.time<job.recheckAt)return true;
 const error=settlementError(s,p,api);
 if(error){
  job.blocked=true;job.status=job.mode==='move'?'Move blocked. '+error:error;job.recheckAt=s.time+RECHECK_SECONDS;
  releaseWorkers(s,p);
  return true;
 }
 delete job.blocked;delete job.recheckAt;
 return false;
}
export function removalStep(s,r,dt,api){
 if(r.cargo||r.operation||r.outsideWork)return false;
 // A site that has to wait must not hold up the others in the queue.
 let p,spot;
 for(const site of s.projects){
  const job=site.removal;
  if(!job||passesOver(r,site)||s.people.some(a=>a!==r&&a.removalJob===site.id&&!a.needTask&&!a.tentPhase&&a.energy>=25))continue;
  if(s.people.some(a=>a.restSite===site.id&&a.tentPhase)){job.status='Waiting for residents to leave';continue;}
  if(job.work>=job.required&&settlementBlocked(s,site,api))continue;
  spot=api.workSpot(s,r,site);
  if(!spot){job.status='Needs an accessible work position';continue;}
  p=site;break;
 }
 if(!p)return false;
 const job=p.removal;
 for(const other of s.people)if(other!==r&&other.removalJob===p.id)delete other.removalJob;
 r.removalJob=p.id;r.job=null;r.action='build';
 if(!api.go(s,r,spot))return true;
 job.status=job.mode==='move'?'Preparing and relocating the structure':job.mode==='salvage'?'Carefully recovering materials':'Dismantling';
 const labor=Math.min(dt,job.required-job.work);job.work+=labor;r.work+=labor;r.energy=Math.max(0,r.energy-labor*.025);
 if(job.work<job.required)return true;
 if(settlementBlocked(s,p,api))return true;
 if(job.mode==='move'){
  const t=job.target;
  api.grade(s,p.key,t.x,t.z,t.rotation);Object.assign(p,t);delete p.removal;
  for(const person of s.people)if(person.removalJob===p.id){delete person.removalJob;person.action='idle';person.walk=[];person.target=null;}
  api.invalidate(s);api.say(s,`${api.defs[p.key].name} relocated by residents.`);return true;
 }
 const {recovered,lost}=removalYield(p,api.defs,api.recipes,job.mode);
 api.clearPlace?.(s,p);
 if(p.cultivation)api.leaveSoil?.(s,p,p.cultivation.beds);
 if(s.commons)s.commons.trials=s.commons.trials.filter(t=>t.site!==p.id);
 const remaining={...s,projects:s.projects.filter(a=>a.id!==p.id)};
 if(s.mode!=="sandbox")for(let n=2;n<=(recovered.goats||0);n+=2)shelterGoats(s,p);
 for(const [id,n]of Object.entries(recovered))if(n)api.change(s,id,n);
 const sys=s.infrastructure,node=sys?.nodes[p.id];
 if(node){sys.account.waterLost+=node.water.reduce((a,b)=>a+b,0);sys.account.curtailed+=node.charge;delete sys.nodes[p.id];nodesChanged(sys.nodes);sys.links=sys.links.filter(l=>l.from!==p.id&&l.to!==p.id);}
 s.projects=remaining.projects;
 for(const project of s.projects)if(project.depot===p.id){delete project.depot;project.staged=0;}
 for(const o of s.operations||[])if(o.water?.from===p.id && o.phase==='deliver')o.water.from=-1;
 const removedOperations=new Set((s.operations||[]).filter(o=>o.site===p.id||o.water?.from===p.id).map(o=>o.id));
 s.operations=(s.operations||[]).filter(o=>!removedOperations.has(o.id));
 for(const person of s.people)if(removedOperations.has(person.operation)){person.operation=null;person.cargo=false;person.action='idle';person.walk=[];person.target=null;}
 if(s.upkeep)s.upkeep.jobs=s.upkeep.jobs.filter(j=>j.target!==p.id);
 for(const person of s.people){if(person.home===p.id)person.home=null;if(person.restSite===p.id){person.restSite=null;person.tentPhase=null;}if(person.removalJob===p.id){delete person.removalJob;person.action='idle';person.walk=[];person.target=null;}}
 s.buildingHistory??=[];s.buildingHistory.push({time:s.time,key:p.key,mode:job.mode,recovered,lost});s.buildingHistory=s.buildingHistory.slice(-64);
 api.invalidate(s);api.say(s,`${api.defs[p.key].name} removed. Recovered materials are back in stores.`);return true;
}
export function validRemovals(s,defs,materials){
 return s.projects.every(p=>!p.removal||(['salvage','demolish','move'].includes(p.removal.mode)&&!defs[p.key].natural&&(p.removal.mode!=='move'||(p.removal.target&&Number.isInteger(p.removal.target.x)&&Number.isInteger(p.removal.target.z)&&[p.removal.target.x,p.removal.target.z].every(n=>n>=-30&&n<=93)&&[0,1,2,3].includes(p.removal.target.rotation)))&&Number.isFinite(p.removal.work)&&p.removal.work>=0&&p.removal.work<=p.removal.required&&[p,undefined].some(site=>p.removal.required===removalLabor(defs[p.key],p.removal.mode,site)+(p.removal.mode==='move'&&p.removal.digging>0?p.removal.digging:0))))&&
 (s.buildingHistory===undefined||(Array.isArray(s.buildingHistory)&&s.buildingHistory.length<=64&&s.buildingHistory.every(e=>defs[e.key]&&['salvage','demolish'].includes(e.mode)&&Number.isFinite(e.time)&&e.time>=0&&e.time<=s.time&&[e.recovered,e.lost].every(a=>a&&Object.entries(a).every(([id,n])=>materials[id]&&Number.isInteger(n)&&n>=0)))))&&s.people.every(r=>r.removalJob===undefined||s.projects.some(p=>p.id===r.removalJob&&p.removal));
}
