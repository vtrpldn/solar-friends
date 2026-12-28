import {PROJECTS,PROCESSES,MATERIALS,materialText,prioritize,releaseFromQueue,setBuildingTarget,residentWorkPlan} from './simulation.js';
import {facts, counted} from './amounts.js';
import {acceptsTarget,mainProduct} from './building-policy.js';
import {productionStock} from './food-planning.js';
import {productionAction,runProductionAction} from './food-controls.js';
import {canSwitchBuilding,switchBuilding} from './infrastructure.js';
import {roomFor} from './stores.js';
import {SITE_ACTIONS} from './site-actions.js';
import {renderUtilityPlanning,renderServiceRule} from './utility-planning-ui.js';
import {serviceFactor,serviceRule,OVERHAUL_BELOW,INTERVALS,assetCondition,serviceParts,pausedRepair,requestService} from './asset-upkeep.js';
import {LEAKS_BELOW} from './wear-effects.js';
import {quantityText} from './material-measures.js';

const byId=id=>document.getElementById(id);
function button(text,action){
  const b=document.createElement('button');
  b.type='button';
  b.textContent=text;
  b.onclick=action;
  return b;
}
const bulk=p=>['covered-storage','warehouse'].includes(PROJECTS[p.key].kind);
function intakeButton(p,changed){
  const toggle=button('Prefer deliveries within 20 m',()=>{
    p.localIntake=!p.localIntake;
    changed(p.localIntake?'Nearby deliveries preferred.':'Normal delivery order restored.');
  });
  toggle.setAttribute('aria-pressed',String(!!p.localIntake));
  toggle.title='Nearby producers prefer this store after specialist shelves. Full or paused stores are skipped.';
  return toggle;
}

export function targetSummary(s,p){
  if(!p.replenish)return '';
  const recipe=PROCESSES[p.replenish.recipe],id=mainProduct(recipe);
  const stock=productionStock(s,recipe,PROCESSES);
  const product=id==='meals'?(recipe.preservedDays?.meals?'Preserved meals':'Fresh meals'):MATERIALS[id].name;
  return product+' · '+quantityText(id,stock)+' / '+quantityText(id,p.replenish.target);
}

// Both entry points edit the recipe selected for a single batch. Keep the
// draft intact across simulation frames, including incoming stock changes.
function renderTarget(host,s,p,recipeId,changed){
  const recipe=PROCESSES[recipeId];
  const valid=acceptsTarget(p,PROJECTS,recipe);
  host.hidden=!!p.removal || (!valid&&!p.replenish);
  if(host.hidden)return;
  if(s.mode==='sandbox'){
    host.textContent='Sandbox has unlimited supplies. Stock targets are available in Story.';
    delete host.dataset.key;
    return;
  }
  const key=JSON.stringify([p.id,recipeId,p.replenish]);
  if(host.dataset.key!==key){
    host.dataset.key=key;
    host.innerHTML='<strong data-hint="stock-target"></strong><p class="target-state"></p><div class="target-entry"><label>Keep in stock <input type="number" min="1" step="1" max="10000" required></label></div><p class="target-help"></p>';
    const input=host.querySelector('input'),entry=host.querySelector('.target-entry');
    entry.hidden=!valid;
    if(valid){
      const id=mainProduct(recipe),n=recipe.output[id];
      input.value=p.replenish?.recipe===recipeId?p.replenish.target:n*2;
      const help=host.querySelector('.target-help');
      input.oninput=()=>{
        help.textContent=input.validity.valid
          ? 'Aim for '+materialText(id,input.valueAsNumber)+'. Whole batches add '+quantityText(id,n)+' at a time. Counts village stock and work in progress.'+
            (s.commons?' New recipes and larger targets go to the roda.'+(recipe.water?' Each batch uses '+recipe.water+' L.':''):'')
          : 'Enter a whole number of stock units from 1 to 10,000.';
      };
      input.oninput();
      entry.append(button(p.replenish?'Update target':'Set target',()=>{
        if(!input.reportValidity())return;
        const error=setBuildingTarget(s,p.id,{recipe:recipeId,target:input.valueAsNumber});
        changed(error||'Target saved. Residents will handle the work.');
      }));
    }
    if(p.replenish)host.append(button('Clear target',()=>changed(setBuildingTarget(s,p.id,null)||'Default planning restored. Queued work will finish.')));
  }
  host.querySelector('strong').textContent=targetSummary(s,p)||'Automatic batches';
  host.querySelector('.target-state').textContent=p.replenish
    ? PROCESSES[p.replenish.recipe].name+' · '+residentWorkPlan(s,p).reason
    : 'Set a target to reserve this building for the selected recipe.';
}

const requestsByKind=new Map(Object.entries(SITE_ACTIONS).map(([id,d])=>[d.kind,id]));
function actionDetail(el,id){
  const recipe=PROCESSES[id];
  const d=recipe?.kind==='camp-kitchen' ? recipe : SITE_ACTIONS[id];
  el.hidden=!d;
  if(!d)return;
  const list=items=>Object.entries(items).map(([key,n])=>materialText(key,n)).join(' + ');
  el.textContent=list(d.input)+(d.water?' + '+d.water+' L water':'')+' → '+list(d.output)+' · About '+Math.round(d.work*.45)+' min of work';
}
// What wear costs this building today.
export function wearText(kind,p){
  const condition=assetCondition(p);
  if(['water-pump','solar_farm','hydro'].includes(kind))
    return serviceFactor(p,kind)?' · '+Math.round(serviceFactor(p,kind)*100)+'% output':' · Broken down';
  if(['kitchen','workshop'].includes(kind)&&condition<95)
    return ' · Works at '+Math.round((.5+.5*serviceFactor(p))*100)+'% speed';
  if(condition<LEAKS_BELOW&&['home','shed','warehouse'].includes(kind))return ' · Roof leaks when it rains';
  return '';
}
export function canRequestService(s,p){
  const def=PROJECTS[p.key];
  return s.mode!=='sandbox' && !!INTERVALS[def.kind] && p.work>=def.work && !p.removal &&
    assetCondition(p)<100 && (!!pausedRepair(s,p) || !s.upkeep?.jobs.some(j=>j.target===p.id&&!j.done));
}
function schedule(s,p,changed){
  const reserved=pausedRepair(s,p)?.partsPaid;
  changed(requestService(s,p,PROJECTS)||(reserved?'Service resumed with reserved parts.':'Service scheduled. Residents will collect the supplies.'));
}
const serviceLabel=(s,p)=>pausedRepair(s,p)?.partsPaid?'Resume service · Parts reserved':assetCondition(p)<OVERHAUL_BELOW?'Schedule overhaul':'Schedule service · 1 tool pack + 1 fastener pack';

export function directoryActions(host,s,p,recipes,changed){
  const node=s.infrastructure?.nodes[p.id];
  if(p.removal)return;
  if(p.work<PROJECTS[p.key].work){
    const priority=button(p.prioritized?'✓ Doing this next · Undo':'Do this next',()=>{
      if(p.prioritized)releaseFromQueue(s,p.id);else prioritize(s,p.id);
      changed(s.log[0]);
    });
    priority.setAttribute('aria-pressed',String(!!p.prioritized));
    host.append(priority);
    return;
  }
  if(canSwitchBuilding(s.infrastructure,node)){
    host.append(button(node.enabled?'Switch power off':'Switch power on',()=>{
      if(switchBuilding(s.infrastructure,p.id))changed(node.enabled?'Power switched on.':'Power switched off.');
    }));
  }
  if(roomFor(p,PROJECTS)){
    host.append(button(p.storagePaused?'Resume stocking':'Pause stocking',()=>{
      p.storagePaused=!p.storagePaused;
      s.nextShelfCheck=0;
      changed(p.storagePaused?'Stocking paused. Supplies remain available.':'Stocking resumed.');
    }));
    if(bulk(p))host.append(intakeButton(p,changed));
  }
  if(canRequestService(s,p))host.append(button(serviceLabel(s,p),()=>schedule(s,p,changed)));
  if(!recipes.length)return;
  const select=document.createElement('select');
  select.setAttribute('aria-label','Batch recipe');
  for(const [id,name] of recipes)select.add(new Option(name,id));
  if(p.replenish)select.value=p.replenish.recipe;
  const batch=button('Start batch',()=>changed(runProductionAction(s,p.id,select.value)));
  const details=document.createElement('small'),reason=document.createElement('small'),target=document.createElement('div');
  target.className='stock-target';
  function update(){
    const action=productionAction(s,p.id,select.value);
    batch.hidden=!!action.switchOn;
    batch.textContent=action.label||'Start batch';
    batch.disabled=action.disabled;
    actionDetail(details,select.value);
    reason.textContent=action.reason;
    reason.hidden=!action.reason;
    renderTarget(target,s,p,select.value,changed);
  }
  select.onchange=update;
  update();
  host.append(select,batch,details,reason,target);
}

const pages={
  Overview:'site-action selected-benefit utility-planning construction-summary priority cancel-project cancel-project-note copy-building',
  Operations:'production-controls husbandry leisure seed-house quintal-controls everyday-place',
  Storage:'local-shelves intake-control',
  Maintenance:'schedule-service service-rule maintenance-info move remove-building undo-removal',
};
export function createInspector(){
  const panel=byId('selection'),tabs=byId('building-tabs');
  let active='Overview',last;
  const buttons={};
  for(const name of Object.keys(pages)){
    const b=button(name,()=>{active=name;show();panel.scrollTop=0;});
    b.dataset.page=name;
    buttons[name]=b;
    tabs.append(b);
  }
  function show(){
    for(const [name,ids] of Object.entries(pages)){
      buttons[name].setAttribute('aria-pressed',String(name===active));
      for(const id of ids.split(' '))byId(id).classList.toggle('outside-page',name!==active);
    }
    const showStatus=active==='Overview'||(active==='Operations' && !last?.replenish);
    byId('building-service').classList.toggle('outside-page',!showStatus);
    byId('toggle-building').classList.toggle('outside-page',!['Overview','Operations'].includes(active));
    panel.querySelector('.building-notes').classList.toggle('outside-page',active!=='Maintenance');
  }
  return (s,p,changed)=>{
    const def=p&&PROJECTS[p.key];
    const enabled=p && !def.natural && p.key!=='road';
    panel.classList.toggle('building-inspector',!!enabled);
    tabs.hidden=!enabled;
    if(!enabled){
      if(!last)return;
      last=null;
      for(const el of panel.querySelectorAll('.outside-page'))el.classList.remove('outside-page');
      for(const id of ['maintenance-info','stock-target','intake-control','site-action','schedule-service','site-action-detail','utility-planning','service-rule'])byId(id).hidden=true;
      return;
    }
    const complete=p.work>=def.work;
    const special=['husbandry','leisure','seed-house','quintal-controls','everyday-place'].some(id=>!byId(id).hidden);
    buttons.Operations.hidden=!complete||!!p.removal||(!special && byId('production-controls').hidden);
    buttons.Storage.hidden=byId('local-shelves').hidden;
    buttons.Maintenance.hidden=false;
    if(p!==last){
      active=p.removal?'Maintenance':special||p.key==='fishing-pier'?'Operations':'Overview';
      last=p;
      delete byId('stock-target').dataset.key;
      delete byId('intake-control').dataset.site;
      panel.scrollTop=0;
      panel.querySelector('.building-notes').open=false;
    }
    if(buttons[active].hidden)active='Overview';
    const intake=byId('intake-control');
    intake.hidden=buttons.Storage.hidden||!bulk(p);
    if(!intake.hidden && (intake.dataset.site!==String(p.id)||intake.firstChild?.getAttribute('aria-pressed')!==String(!!p.localIntake))){
      intake.dataset.site=p.id;
      intake.replaceChildren(intakeButton(p,changed));
    }
    const request=requestsByKind.get(def.kind);
    const shortcut=byId('site-action');
    shortcut.hidden=!request||buttons.Operations.hidden;
    if(!shortcut.hidden){
      shortcut.textContent=SITE_ACTIONS[request].name+' →';
      shortcut.onclick=()=>{
        byId('production').value=request;
        buttons.Operations.click();
        byId('production').onchange();
        byId('production').focus();
      };
    }
    actionDetail(byId('site-action-detail'),byId('production').value);
    const service=byId('schedule-service');
    service.hidden=!canRequestService(s,p);
    service.textContent=serviceLabel(s,p);
    service.onclick=()=>schedule(s,p,changed);
    renderUtilityPlanning(byId('utility-planning'),s,complete&&!p.removal?p.id:null,changed);
    const rule=byId('service-rule');
    rule.hidden=!complete||!!p.removal||s.mode==='sandbox'||!INTERVALS[def.kind]||s.upkeep?.automatic===false;
    if(!rule.hidden)renderServiceRule(rule,s,p,changed);
    const care=byId('maintenance-info');
    const job=s.upkeep?.jobs.find(j=>j.target===p.id&&!j.done);
    const notes=[];
    if(complete && s.mode!=='sandbox' && INTERVALS[def.kind]){
      notes.push('Condition '+Math.floor(assetCondition(p))+'%'+wearText(def.kind,p));
      if(!job)notes.push(s.upkeep?.automatic===false?'Automatic upkeep is off.':'Residents schedule service below '+serviceRule(s,p)+'%.');
    }
    if(p.batteryAgeDays!==undefined)notes.push('Battery age '+counted(Math.floor(p.batteryAgeDays),'day'));
    if(job){
      const person=s.people.find(r=>r.id===job.person);
      notes.push([person?.name,job.status||'Service queued'].filter(Boolean).join(' · '));
      notes.push(job.partsPaid?'Parts reserved':Object.entries(serviceParts(job)).map(([id,n])=>materialText(id,n)).join(', '));
    }
    care.textContent=facts(...notes);
    care.hidden=!notes.length;
    renderTarget(byId('stock-target'),s,p,byId('production').value,changed);
    show();
  };
}
