import { brl } from "./money.js";
import {amount, counted} from './amounts.js';
import {cropCondition} from './crop-stress.js';
import {renderCultivationOverview,autoBuyToggle,cropPlanControl,stages,bedStage} from './cultivation-overview.js';
import {fieldPlanner} from './field-planner.js';
import {HOUR,DAY} from './weather.js';
import {sandboxPickAt,harvestWindowStart,harvestExpired,harvestYield,daysToHarvest,CROPS,ensureCultivation,farmAutoBuy,farmJobError,farmJobSpec} from './cultivation.js';
import {cropLabel,cropFacts} from './crops.js';
import {pausePlanting,queueBedJob,configureBed,resizeField,plantingPurchase,holdInGround,PROJECTS} from './simulation.js';
function harvestTime(s,p,b){
 const days=daysToHarvest(s,p,b);
 if(!Number.isFinite(days))return 'Growth paused until the soil gets water.';
 const estimate=days<1?`${Math.max(1,Math.ceil(days*24))}h`:counted(days,'day');
 return `About ${estimate} to harvest at current conditions.`;
}
function workHint(s,p,b,stage,job){
 if(job)return job.status||'Work queued · waiting for a resident';
 switch(stage){
 case 'expired':return 'Residents will clear the expired crop and prepare the next planting.';
 case 'resting':return 'Change the crop rotation to start planting again.';
 case 'growing':return '';
 case 'prepared':return farmAutoBuy(s,p)?'Residents will sow this bed and buy any missing seeds.':'Residents will sow this bed once seeds are in stores.';
 case 'harvestable':
  if(s.mode==='sandbox'){
   const hours=Math.ceil((sandboxPickAt(b)-s.time)/HOUR);
   if(hours<=0)return 'Ready for automatic harvest.';
   return `Automatic harvest in about ${hours>24?counted(Math.ceil(hours/24),'day'):hours+'h'}. You can harvest now.`;
  }
  return CROPS[b.crop].window>=30?'Ripe. It keeps in the ground for weeks, so residents lift it as the stores run low. You can harvest it now.':holdInGround(s,b)?'Ripe. Residents pick it over the next few days, as the kitchen needs it. You can harvest it now.':'Residents will harvest this bed before starting lower-priority work.';
 case 'failed':return 'Residents will clear this failed crop and replant the bed.';
 case 'harvested':return 'Residents will prepare the next planting. Residues can cover the soil.';
 default:return 'A resident will loosen the soil before planting.';
 }
}
export function installFarmingUI({state,selected,scene,hit,select,changed,message,begin,placementGrid,confirmClear,openRoda}){
 const button=document.getElementById('build-field');
 const reopen=document.createElement('button');reopen.textContent='Manage cultivation beds';reopen.hidden=true;document.getElementById('selection').append(reopen);
 const panel=document.createElement('aside');panel.id='cultivation-panel';panel.hidden=true;
 panel.setAttribute('aria-label','Cultivation beds');
 panel.innerHTML='<header class="farm-heading"><div><small>FOOD & FARMING</small><h2 id="farm-title" data-hint="garden">Cultivation</h2></div><button id="close-farm" aria-label="Close cultivation">×</button></header><div id="farm-content"></div>';document.body.append(panel);
 const openSections=new Set();panel.addEventListener('toggle',e=>{if(e.target.matches('details[data-section]')){if(e.target.open)openSections.add(e.target.dataset.section);else openSections.delete(e.target.dataset.section);}},true);
 let hiddenSite=null,bedId=0,lastSite=null,lastRender=null,wholeSite=true,bulkFeedback='';
 const content=panel.querySelector('#farm-content');
 const planner=fieldPlanner({state,scene,hit,panel,content,begin,placementGrid,
  saved:changed,review:()=>{stop();changed();openRoda();},
  finish:id=>{stop();hiddenSite=null;select(id);refresh();}
 });
 function stop(){
  planner.close();
  delete document.body.dataset.cultivationOpen;
  lastRender=null;
  panel.hidden=true;
 }
 button.onclick=planner.start;
 reopen.onclick=()=>{hiddenSite=null;lastRender=null;refresh();};
 panel.querySelector('#close-farm').onclick=()=>{hiddenSite=selected();stop();reopen.hidden=false;reopen.focus({preventScroll:true});};
 function refresh(requestedBed){
  if(planner.placingField())return;
  const s=state(),p=s.projects.find(p=>p.id===selected());
  reopen.hidden=!p?.cultivation;
  if(!p||p.work<PROJECTS[p.key].work||hiddenSite===p.id){panel.hidden=true;delete document.body.dataset.cultivationOpen;return;}
  if(lastSite!==p.id){lastSite=p.id;bedId=0;hiddenSite=null;wholeSite=true;bulkFeedback='';content.scrollTop=0;}
  const farm=ensureCultivation(s,p);if(!farm){panel.hidden=true;delete document.body.dataset.cultivationOpen;return;}
  if(farm.beds[requestedBed]){bedId=requestedBed;wholeSite=false;content.scrollTop=0;}
  panel.hidden=false;reopen.hidden=true;document.body.dataset.cultivationOpen='true';
  const signature=JSON.stringify([Math.floor(s.time/(3200/24)),p.id,bedId,wholeSite,p.fieldSize,s.infrastructure?.nodes[p.id]?.enabled,s.expansionReserve,s.deliveryOnly,s.people.map(r=>r.operation),Object.keys(CROPS).map(id=>s.materials[`${id}_seed`]),s.materials.compost,s.money,farmAutoBuy(s,p),s.trip?.material,s.secondTrip?.material,s.delivery?.material,farm.beds.map(b=>[b.crop,b.rotation,b.legumeCredit,b.stage,harvestExpired(b,s.time),harvestYield(b,s.time),b.density,b.irrigation,b.residues,Math.floor((b.droughtDamage||0)*100),Math.floor(b.growth*100),Math.floor(b.moisture*100),Math.floor(b.fertility*100),Math.floor(b.cover*100),Math.floor(b.residueKg*10),Math.floor(b.irrigated)]),(s.operations||[]).filter(o=>o.site===p.id&&!o.done).map(o=>[o.id,o.status,Math.floor(o.work)])]);
  if(signature===lastRender)return;
  // Preserve focused controls while simulation updates the inspection text.
  if(panel.contains(document.activeElement)&&['SELECT','INPUT'].includes(document.activeElement.tagName))return;
  lastRender=signature;
  bedId=Math.min(bedId,farm.beds.length-1);const b=farm.beds[bedId];if(!b)return;
  const job=s.operations?.find(o=>!o.done&&o.site===p.id&&o.farm?.bed===bedId),standing=['growing','harvestable','failed'].includes(b.stage),locked=standing||!!job;
  const stage=bedStage(b,s.time),expired=stage==='expired';
  const condition=Math.min(b.elapsed?1-b.stress/b.elapsed:1,1-(b.droughtDamage||0)),max=harvestYield(b,s.time);
  document.getElementById('farm-title').textContent=`${p.key==='field'?'Field':p.key==='greenhouse'?'Greenhouse':'Garden'}${p.number?` ${p.number}`:''}`;
  document.getElementById('farm-title').dataset.hint=p.key==='greenhouse'?'greenhouse':'garden';
  if(wholeSite){
   renderCultivationOverview({content,s,p,confirmClear,feedback:bulkFeedback,changed:()=>{lastRender=null;changed();refresh();},message:text=>{bulkFeedback=text;message(text);},inspect:()=>{wholeSite=false;lastRender=null;refresh();content.scrollTop=0;}});
   const trial=s.commons?.trials.find(t=>t.site===p.id);
   if(trial){
    const link=document.createElement('button');
    link.type='button';link.id='farm-decision';link.className='farm-inspect';
    const decision=s.commons.decisions?.find(d=>d.id===trial.proposal);
    link.textContent=decision?'View proposal '+decision.id+' and replies':'View field agreement';
    link.onclick=()=>{
     openRoda();
     const screen=document.getElementById('neighbours-screen');
     screen.querySelector(decision?'[data-roda-tab=history]':'[data-roda-tab=meeting]')?.click();
     const target=screen.querySelector(decision?'[data-roda-fold="history-'+decision.id+'"]':'[data-field-record="'+p.id+'"]');
     if(!target)return;
     if(decision)target.open=true;
     target.tabIndex=-1;
     target.focus({preventScroll:true});
     target.scrollIntoView({block:'start'});
    };
    content.querySelector('.farm-overview-heading').after(link);
   }
   return;
  }
  const primary={expired:['clear','Clear expired crop'],failed:['clear','Clear failed crop'],unprepared:['prepare','Prepare soil'],prepared:['plant','Plant bed'],harvestable:['harvest','Harvest crop'],harvested:['prepare','Prepare next planting']}[stage];
  const conditionText=expired||!standing?[]:[cropCondition(b),b.browsed?'Wild visitors ate 8% of the available harvest.':'',b.grazed>=.01?`Escaped goats ate ${Math.round(b.grazed*100)}% of this bed.`:'',b.pollination>=.005?'Pollinators and insect hunters added '+amount(b.pollination*100)+'% to this harvest.':'',b.stormDamage?'Storms took '+amount(b.stormDamage*100)+'% of the crop.':'',b.moisture<.4?'Dry soil is slowing growth.':'',b.fertility<.5?'Low fertility is limiting growth.':'',b.density>1?'Dense spacing increases competition.':'',condition<.8?'Earlier stress has reduced this crop’s yield.':''].filter(Boolean);
  const metric=(label,value)=>`<div class="farm-metric"><span>${label}</span><strong>${Math.round(value*100)}%</strong><meter min="0" max="1" value="${value}" aria-label="${label}"></meter></div>`;
  const details=(id,title,body)=>`<details class="farm-details" data-section="${id}" ${openSections.has(id)?'open':''}><summary>${title}</summary>${body}</details>`;
  const row=(label,value,unit='kg')=>`<div><dt>${label}</dt><dd>${amount(value)} <span>${unit}</span></dd></div>`;
  content.innerHTML=`<button id="farm-whole-site" class="farm-inspect">← Manage whole planting area</button><label class="farm-bed-picker" for="farm-bed"><span>Bed</span><select id="farm-bed">${farm.beds.map(b=>`<option value="${b.id}">${b.id+1} of ${farm.beds.length} · ${stages[bedStage(b,s.time)]}</option>`).join('')}</select></label>
  <section class="farm-crop-summary"><div><h3>${cropLabel(b.crop)}</h3><span class="farm-area">${amount(b.w*b.d)} m² · ${standing?'Planted area':'Planned crop'}</span></div><span class="farm-stage" data-stage="${stage}">${stages[stage]}</span></section>
  ${standing?`<div class="farm-growth"><div><span>Growth</span><strong>${Math.round(b.growth*100)}%</strong></div><progress value="${b.growth}" max="1" aria-label="Crop growth"></progress></div>`:''}
  <section class="farm-work">${stage==='growing'?`<p id="farm-harvest-time">${harvestTime(s,p,b)}</p>`:''}
  <p>${workHint(s,p,b,stage,job)}</p><div id="farm-actions"></div><p id="farm-feedback" role="status"></p></section>
  <section class="farm-soil"><h4 data-hint="soil">Soil conditions</h4><div class="farm-metrics">${metric('Moisture',b.moisture)}${metric('Fertility',b.fertility)}${metric('Ground cover',b.cover)}<div class="farm-metric"><span>Organic matter</span><strong>${Math.round(b.organic*100)}<small> /100</small></strong><meter min="0" max="1" value="${b.organic}" aria-label="Organic matter index"></meter></div></div>${conditionText.length?`<p class="farm-constraint">${conditionText.join(' ')}</p>`:''}</section>
  <section class="farm-settings"><h4 data-hint="crop-care">Planting & care</h4><div class="farm-control-pair"><label for="farm-crop">Crop<select id="farm-crop" ${locked?'disabled':''}>${Object.keys(CROPS).map(id=>`<option value="${id}">${cropLabel(id)}</option>`).join('')}</select></label><label for="farm-density">Spacing<select id="farm-density" ${locked?'disabled':''}><option value="0.5">Wide</option><option value="1">Standard</option><option value="1.5">Dense</option></select></label></div><p class="farm-crop-facts">${cropFacts(b.crop)}</p>
  <div id="farm-plan-slot"></div>
  <label class="farm-check"><input type="checkbox" id="farm-irrigation" ${b.irrigation?'checked':''} ${job?'disabled':''}><span>Irrigate from village supplies</span></label>
  <label class="farm-residues-label" for="farm-residues">Crop residues<select id="farm-residues" ${job?'disabled':''}><option value="leave">Leave residues as cover</option><option value="collect">Collect for compost</option></select></label><div id="farm-auto-buy-slot"></div></section>
  ${standing?`<p class="farm-estimate">${b.stage==='harvestable'?'Recoverable harvest now':'Potential harvest'} <strong>${b.stage==='harvestable'?'':'0–'}${amount(max)} kg</strong><br><span>${b.stage==='harvestable'?(expired?'Clear this crop before replanting.':`${Math.max(0,CROPS[b.crop].window*2-(s.time-harvestWindowStart(b))/DAY).toFixed(1)} days until the harvest expires. Yield declines during the final ${CROPS[b.crop].window} days.`):'Future conditions and harvest timing still matter.'}</span></p>`:''}
  ${details('soil-care','Soil care & clearing','<div id="farm-secondary-actions"></div>')}
  ${details('balances','Water & material balances',`<dl class="farm-ledger">${row('Irrigation supplied',b.irrigated,'L')}${row('Rain received',b.rainLiters,'L')}${row('Residues on soil',b.residueKg)}${row('Compost decomposing',b.amendmentKg)}${row('Harvest carried away',b.exportedKg)}${row('Residues collected',b.residueExportedKg)}${row('Organic matter retained',b.soilOrganicKg)}${row('Decomposition losses',b.decomposedGasKg)}</dl>`)}
  ${p.key==='field'?details('resize','Field dimensions','<div class="farm-control-pair"><label>Width · grid cells<input id="farm-width" type="number" min="2" max="32" step="1"></label><label>Length · grid cells<input id="farm-depth" type="number" min="2" max="32" step="1"></label></div><button id="farm-resize">Update field</button>'):''}`;
  for(const [id,value]of [['farm-bed',bedId],['farm-crop',b.crop],['farm-density',b.density],['farm-residues',b.residues]])content.querySelector('#'+id).value=value;
  for(const id of ['farm-crop','farm-density'])content.querySelector('#'+id).dataset.disabledReason=job?'Wait for this bed’s queued work to finish.':'Clear or harvest the current crop before changing planting settings.';
  for(const id of ['farm-irrigation','farm-residues'])content.querySelector('#'+id).dataset.disabledReason='Wait for this bed’s queued work to finish before changing care settings.';
  const redraw=()=>{lastRender=null;changed();refresh();};
  content.querySelector('#farm-plan-slot').replaceWith(cropPlanControl([b],redraw,s,p));
  content.querySelector('#farm-auto-buy-slot').replaceWith(...autoBuyToggle(s,p,redraw,true));
  content.querySelector('#farm-whole-site').onclick=()=>{wholeSite=true;lastRender=null;refresh();content.scrollTop=0;};
  content.querySelector('#farm-bed').onchange=e=>{bedId=Number(e.target.value);e.target.blur();refresh();};
  for(const [id,key]of [['farm-crop','crop'],['farm-density','density'],['farm-irrigation','irrigation'],['farm-residues','residues']])content.querySelector('#'+id).onchange=e=>{const value=key==='irrigation'?e.target.checked:key==='density'?Number(e.target.value):e.target.value;message(configureBed(s,p.id,bedId,{[key]:value})||'Bed settings updated.');e.target.blur();changed();};
  if((job?.waitingSeeds&&job.farm.action==='plant')||b.plantingPaused){
   const toggle=document.createElement('button');
   toggle.textContent=b.plantingPaused?'Resume automatic planting':'Cancel seed wait and pause planting';
   toggle.onclick=()=>{pausePlanting(s,p,b);lastRender=null;changed();refresh();};
   content.querySelector('.farm-settings').append(toggle);
  }
  const actions=[...(primary?[primary]:[]),['amend','Apply compost'],['collect','Collect residues'],...(['growing','harvestable'].includes(b.stage)&&primary?.[0]!=='clear'?[['clear','Clear crop']]:[])];
  for(const [action,label]of actions){
   const button=document.createElement('button');button.textContent=label;button.dataset.farmAction=action;
   const spec=farmJobSpec(b,action),missing=Object.entries(spec.input).find(([id,n])=>(s.materials[id]||0)<n);
   const purchase=missing&&(action==='plant'||farmAutoBuy(s,p))?plantingPurchase(s,b,p,action):null;
   const error=farmJobError(s,p,b,action)||purchase?.error||(!purchase&&missing?`Needs ${missing[1]} ${missing[0]==='compost'?'kg of compost':CROPS[b.crop].start[0].replace(/s$/,missing[1]===1?'':'s')+' from Resources'}.`:'');button.disabled=!!error;button.title=error||(purchase?.cost?(action==='amend'?`Auto-buy compost: ${brl(purchase.cost)} plus collection. Work starts when it arrives.`:`Auto-buy ${CROPS[b.crop].start[0]}: ${brl(purchase.cost)} plus collection. Planting starts when they arrive.`):'');
   if(primary?.[0]===action){button.className='farm-primary';if(error&&!job)content.querySelector('#farm-feedback').textContent=error;}
   if(action==='clear')button.className='farm-danger';
   const order=()=>{const result=queueBedJob(s,p.id,bedId,action);message(result||`${label} queued for a resident.`);changed();};
   button.onclick=action==='clear'?()=>confirmClear(1,order):order;
   content.querySelector(primary?.[0]===action?'#farm-actions':'#farm-secondary-actions').append(button);
  }
  if(p.key==='field'){
   content.querySelector('#farm-width').value=p.fieldSize[0];content.querySelector('#farm-depth').value=p.fieldSize[1];
   content.querySelector('#farm-resize').onclick=()=>{message(resizeField(s,p.id,[Number(content.querySelector('#farm-width').value),Number(content.querySelector('#farm-depth').value)])||'Field dimensions updated.');changed();};
  }
 }
 return {...planner,refresh,open:bed=>{hiddenSite=null;lastRender=null;refresh(bed);}};
}
