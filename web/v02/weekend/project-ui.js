import {voyageLabel} from './canoe.js';
import {isFishing,netOpen,netWindow} from './marine.js';
import {tideAt,tideText} from './coast-layout.js';
import {DRYING} from './solar-drying.js';
import {holdsSite} from './curing-stacks.js';
import {HOUR} from './weather.js';
import {biologyLabel} from './biological-production.js';
export {projectLabel} from './project-names.js';

export function upgradeAction(project, operations) {
  if (project.solarUpgrade) return {label: 'Solar upgrade installed', disabled: true};
  if (operations.some(op => op.site === project.id && !op.done && op.recipe === 'solar_upgrade'))
    return {label: 'Solar upgrade queued', disabled: true};
  return {label: 'Install solar upgrade', disabled: false};
}

// Only rewind an unchanged, paused planning transaction. Never undo later work.
export function undoRoadPlan(state, entry) {
  if (!entry || JSON.stringify(state) !== entry.after) return false;
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, structuredClone(entry.before));
  return true;
}

export function productionSearchText(definition, processes, materials) {
  return [definition.name, definition.description,
    ...Object.values(processes).filter(recipe => recipe.kind === definition.kind).flatMap(recipe =>
      [recipe.name, ...Object.keys(recipe.output).map(id => materials[id]?.name || id)])
  ].join(' ').toLowerCase();
}

export function productionActivity(state, project, processes) {
  const jobs = (state.operations || []).filter(op => op.site === project.id && !op.done && !op.water);
  const operation = jobs.find(holdsSite) || jobs[0];
  if (!operation) return null;
  const recipe = processes[operation.recipe];
  const workers = state.people.filter(r => r.operation === operation.id && !r.needTask && !r.tentPhase);
  const progress = Math.min(1, operation.work / (operation.farm?.work ?? recipe.work*(operation.load||1)));
  if(recipe.muck){
    const carrying=operation.phase==='return';
    const label=carrying?'Taking manure to the heap':workers.length?'Cleaning pen':'Cleaning queued';
    const detail=carrying?`${operation.harvestOutput.scraps} kg · ${operation.status?.startsWith('Carrying')?operation.status:'Going to the compost heap'}`:
      `${workers[0]?.name || 'Waiting for a resident'} · ${Math.round(progress*100)}% cleaned`;
    return {progress,label,detail};
  }
  if(isFishing(operation.recipe)){
    const crew=workers.find(r=>r.canoe);
    if(crew){
      const c=crew.canoe;
      const detail=c.caught?recipe.output.food+' kg aboard':Math.round(progress*100)+'% complete';
      return {progress,label:voyageLabel(c),detail:recipe.name+' · '+crew.name+' · '+detail};
    }
    if(operation.recipe==='tide_net' && operation.phase!=='return' && !netOpen(state.time))
      return {progress,label:'Queued for high tide',detail:netWindow(state.time)+' · Residents resume automatically.'};
    const label=operation.phase==='return'?'Carrying catch home':workers[0]?.action==='produce'?'Fishing':workers.length?'Walking to the pier':'Fishing queued';
    return {progress,label,detail:`${recipe.name} · ${workers[0]?.name||operation.status||'Waiting for a resident'} · ${Math.round(progress*100)}% complete`};
  }
  if (operation.recipe === 'gather-wild-shellfish' && operation.phase!=='return' && !tideAt(state.time).low)
    return {progress,label:'Queued for low tide',detail:tideText(state.time)+' · Work resumes automatically.'};
  if (operation.recipe === 'gather-wild-shellfish' || operation.recipe === 'desalination') {
    const bed = operation.recipe === 'gather-wild-shellfish';
    const name = workers[0]?.name;
    const current = operation.phase==='return' ? 'Carrying the catch home' :
      workers[0]?.action==='produce' ? (bed?'Gathering shellfish':'Fitting filter') :
      bed ? 'Walking to the shore' : operation.phase==='pickup' ? 'Collecting supplies' : 'Taking parts to the pump';
    const label = !name ? (bed?'Harvest queued':'Filter queued') : current;
    const status=operation.status?.startsWith('Waiting')?operation.status:name||'Waiting for a resident';
    return {progress,label,detail:`${status} · ${Math.round(progress*100)}% complete`};
  }
  if(DRYING[operation.recipe]){
    // Loading and unloading each have half the resident work. The middle
    // 80% tracks the actual accumulated sunlight, including overnight pauses.
    const loaded=operation.planted;
    const onTrays=operation.phase==='growing';
    const sun=1-(operation.growthRemaining||0)/(DRYING[operation.recipe].sunHours*HOUR);
    const carrying=operation.phase==='return';
    const label=carrying?'Returning to stores':onTrays?'Solar drying':loaded?'Unload trays':'Load trays';
    const detail=onTrays?operation.status:operation.returnItems?'Spoiled · returning usable remains':
      `${recipe.name} · ${workers[0]?.name||'Waiting for a resident'} · ${label.toLowerCase()}`;
    return {label,detail,progress:carrying?1:progress*.2+(loaded?sun*.8:0)};
  }
  if (operation.phase === 'growing') return {progress, label: biologyLabel(operation.recipe), detail: `${recipe.name} · ${operation.status || 'Developing naturally'} · No resident needs to wait here`};
  const reportedStatus = operation.status === 'Building switched off' && state.infrastructure?.nodes[project.id]?.enabled ? '' : operation.status;
  const phase = reportedStatus || ({pickup:'Collecting supplies',process:'Working',return:'Returning from the upgrade'}[operation.phase] || 'Job queued');
  return {progress, label: operation.phase === 'return' ? 'Finishing batch' : workers.length ? 'Batch in progress' : 'Batch queued',
    detail: `${recipe.name} · ${phase} · ${Math.round(progress * 100)}% work complete · ${workers.length ? workers.map(r => r.name).join(', ') : 'Waiting for a resident'}`};
}

export function residentCareJob(state,r){
  if(r.needTask || r.tentPhase || (r.action!=='service' && r.action!=='collect'))return null;
  return state.upkeep?.jobs.find(j=>j.care && !j.done && j.person===r.id);
}

export function residentProject(state, resident) {
  if (resident.needTask || resident.tentPhase || resident.action === 'rest') return null;
  const operation = (state.operations || []).find(op => op.id === resident.operation && !op.done);
  const site=operation?.site ?? resident.job ?? residentCareJob(state,resident)?.target;
  return site!=null ? state.projects.find(p=>p.id===site) || null : null;
}
