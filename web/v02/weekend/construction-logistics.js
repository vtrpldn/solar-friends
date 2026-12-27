import {HOUR} from './weather.js';
import {activeTrips} from './trip-state.js';
import {amount, outOf} from './amounts.js';
import {projectFreight} from './physical-trade.js';
import {materialMeasure} from './material-measures.js';
import {HAND_LOAD} from './production-hauling.js';

// Adjacent small bundles can share one walk to or from a depot. Keep
// individual oversize units (e.g. a rolled tank) on their own trip.
export function depotLoadCount(bill,materials,offset,maximum) {
  if(maximum<=1)return maximum;
  let kg=0,m3=0,count=0;
  for(const [id,n] of Object.entries(bill)){
    const batch=materials[id].batch, bundles=Math.ceil(n/batch);
    if(offset>=bundles){offset-=bundles;continue;}
    const unit=materialMeasure(id);
    for(let j=offset;j<bundles;j++){
      const quantity=Math.min(batch,n-j*batch);
      kg+=unit.kg*quantity;m3+=unit.m3*quantity;
      if(kg>HAND_LOAD.kg+1e-8 || m3>HAND_LOAD.m3+1e-8)return count||1;
      if(++count===maximum)return count;
    }
    offset=0;
  }
  return count||1;
}
export const STORAGE_KINDS = ['warehouse', 'covered-storage', 'supply-5'];
export function crewLimit(definition) {
  if(definition.kind==="road") return 1;
  return Math.max(2, Math.min(3, Math.max(Math.ceil(definition.work / 350), Math.ceil(definition.size[0] * definition.size[1] / 2))));
}
export function carriedLoads(person) { return person.cargo ? person.haulLoads || 1 : 0; }
// Share of the paid bill already set aside for a home whose parts are made here.
export function localShare(project) {
  const sum = items => Object.values(items).reduce((a, b) => a + b, 0);
  return 1 - sum(project.localSupply) / sum(project.billOfMaterials);
}
export function constructionProgress(state, project, definition, loads) {
  const done = project.work >= definition.work;
  const delivering = project.delivered < loads;
  const phase = done ? 'Ready to use' : project.localSupply ? 'Making materials' : project.pendingMaterials ? 'Collecting materials'
    : delivering ? 'Delivering supplies' : project.key==='road' ? 'Laying path' : 'Building';
  const value = done ? 1 : project.localSupply ? localShare(project) : project.pendingMaterials ? 0 : delivering
    ? project.delivered / loads : project.work / definition.work;
  const crew = state.people.filter(r => r.job === project.id);
  return {
    phase, value: Math.max(0, Math.min(1, value)),
    detail: done ? 'Construction complete' : `${!project.pendingMaterials && !project.localSupply && !delivering ? `${Math.floor(value * 100)}% built · ` : ''}${constructionStatus(state, project, definition, loads)}`,
    workers: done ? '' : crew.length ? `Assigned: ${crew.map(r => r.name).join(', ')}` : state.unpack ? 'Crew unpacking. Builders join automatically.' : 'Builders join automatically when available.',
  };
}
export function constructionStatus(state, project, definition, loads) {
  const crew = state.people.filter(r => r.job === project.id);
  if (project.localSupply) return `Workshops are making the materials · ${Math.floor(localShare(project)*100)}% ready`;
  if (project.pendingMaterials && state.delivery?.shipments?.some(part => part.project === project.id)) return state.delivery.gate ? 'Materials left at the gate · residents are carrying them in' : 'Materials purchased · supplier truck on its way';
  if (project.pendingMaterials && projectFreight(state, [project]).truck) return 'Materials purchased · waiting for a supplier truck';
  if (project.pendingMaterials) return activeTrips(state).some(trip=>(trip.projects || [trip.project]).includes(project.id)) ? 'Materials purchased · resident collecting in town' : 'Materials purchased · waiting for town pickup';
  if (project.digging > 0) return `Levelling the ground by hand · about ${Math.ceil(project.digging/HOUR)} person-hours left`;
  if (project.delivered < loads) {
    const moving = crew.reduce((n,r) => n + carriedLoads(r), 0);
    return `${amount(project.delivered)} of ${amount(loads)} loads on site · ${moving} being carried${project.staged ? ` · ${project.staged} waiting at nearby storage` : ''}`;
  }
  const building = crew.filter(r => r.action === 'build').length;
  if (building && project.key==='road') return 'Laying path · '+Math.floor(project.work/definition.work*100)+'% of this section';
  if (building) {const estimate=constructionEstimate(state,project,definition);return `${outOf(building,crewLimit(definition))} builders · ~${amount(estimate.assemblyHours)} game hours of assembly left (before skill, needs and weather)`;}
  if (state.people.every(r => r.energy < 25 || r.tentPhase || r.needTask || r.action === 'town')) return 'Supplies ready · residents resting or meeting needs';
  return 'Supplies ready · crew finishing other work';
}

// Assembly work excludes hauling and personal breaks. These are game estimates,
// not calibrated construction-industry person-hours.
export function crewEfficiency(workers) {
  return 1 / (1 + 0.12 * Math.max(0, workers - 1));
}
export function constructionEstimate(state, project, definition) {
  const workers=state.people.filter(r=>r.job===project.id&&r.action==='build').length;
  const remainingHours=Math.max(0,definition.work-project.work)*.45/60;
  return {remainingHours,workers,crewLimit:crewLimit(definition),
    assemblyHours:workers?remainingHours/(workers*crewEfficiency(workers)):null};
}
