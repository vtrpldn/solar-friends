import {fieldArea} from './garden-estimate.js';
import {CROPS,LEGUME_CREDIT,cropPlan,setCropPlan,restingBed,farmAutoBuy,farmJobError,seedUnits,harvestExpired,daysToHarvest} from './cultivation.js';
import {amount, counted} from './amounts.js';
import {fittingsControl} from './field-fittings-ui.js';
import {cropFacts} from './crops.js';
import {gate} from './commons.js';
import {configureBed,queueBedJob,plantingPurchase,holdInGround} from './simulation.js';

export const stages={expired:'Harvest expired',failed:'Crop failed',planted:'Planting',unprepared:'Unworked soil',prepared:'Ready to plant',growing:'Growing',harvestable:'Ready to harvest',harvested:'Harvest complete',resting:'Resting soil'};
export const bedStage=(b,time)=>restingBed(b)?'resting':harvestExpired(b,time)?'expired':b.stage;

export function configureCultivation(s,p,settings){
 const result={updated:0,skipped:0};
 if((s.commons||s.foundingPending)&&p.cultivation.beds.some(b=>settings.irrigation&&!b.irrigation||settings.crop&&settings.crop!==b.crop||settings.density>b.density)){
  const ids=p.cultivation.beds.map(b=>b.id);
  const pending=gate(s,'bulk',[p.id,ids,settings],['land','water'],'Field '+p.id+' · '+Object.entries(settings).map(([k,v])=>k+' '+v).join(', ')+' for '+ids.length+' beds');
  if(pending)return {...result,skipped:ids.length,pending};
 }
 for(const b of p.cultivation.beds){
  if(configureBed(s,p.id,b.id,settings))result.skipped++;
  else result.updated++;
 }
 return result;
}

export function queueCultivation(s,p,action){
 const result={queued:0,skipped:0,errors:new Set()};
 for(const b of p.cultivation.beds){
  if(farmJobError(s,p,b,action)){result.skipped++;continue;}
  const error=queueBedJob(s,p.id,b.id,action);
  if(error){result.skipped++;result.errors.add(error);}else result.queued++;
 }
 return result;
}

// Future crops can be planned while workers finish the current round.
export function cropPlanControl(beds,changed,s,p){
 const first=beds[0],all=beds.length>1;
 const sameCrop=beds.every(b=>b.crop===first.crop);
 const plan=beds.every(b=>cropPlan(b)===cropPlan(first))?cropPlan(first):'';
 const control=document.createElement('div');
 control.className='farm-plan';
 control.innerHTML=`<label for="farm-rotation">Crop rotation${all?` · all ${beds.length} beds`:''}</label>
 <select id="farm-rotation" aria-describedby="farm-plan-preview"></select>
 <p id="farm-plan-preview"></p><p class="farm-rotation-note"></p>`;
 const select=control.querySelector('select');
 if(!plan){
  const mixed=new Option('Mixed plans','');
  mixed.disabled=true;
  select.add(mixed);
 }
 select.add(new Option('Repeat the current crop','repeat'));
 select.add(new Option('Rest after harvest','rest'));
 for(const [id,crop] of Object.entries(CROPS)){
  if(!sameCrop||first.crop!==id)select.add(new Option(`Alternate with ${crop.name}`,id));
 }
 select.value=plan;
 select.onchange=()=>{
  if((s?.commons||s?.foundingPending)&&select.value!=='rest'&&gate(s,'rotation',[p.id,beds.map(b=>b.id),select.value],['water','land'],'Renew field '+p.id+' · '+select.value)){select.value=plan;changed();return;}
  for(const b of beds)setCropPlan(b,select.value);
  select.blur();
  changed();
 };
 const preview=control.querySelector('#farm-plan-preview'),note=control.querySelector('.farm-rotation-note');
 const crop=sameCrop?CROPS[first.crop].name:'Current crops';
 if(plan==='rest'){
  const resting=beds.filter(restingBed).length;
  preview.textContent=resting?(all?`${resting} of ${beds.length} beds resting`:'Resting until you change this plan'):'One harvest, then rest';
  note.textContent='Queued work continues. Residents pause after harvest until you choose another plan.';
 }else if(!plan){
  const plans=beds.map(cropPlan),repeat=plans.filter(id=>id==='repeat').length,rest=plans.filter(id=>id==='rest').length;
  // Beds in a single rotation can be in different halves of the cycle.
  const pair=CROPS[plans[0]]&&beds.every((b,i)=>
   b.crop===first.crop&&plans[i]===plans[0]||b.crop===plans[0]&&plans[i]===first.crop);
  preview.textContent=pair?`${CROPS[first.crop].name} ⇄ ${CROPS[plans[0]].name}`:
   `${plans.length-repeat-rest} alternating · ${repeat} repeating · ${rest} set to rest`;
  note.textContent=pair?'Beds alternate at their own pace. Inspect one for the next planting.':'Choose one plan for all beds or inspect a bed to edit it separately.';
 }else{
  if(plan==='repeat')preview.textContent=`${crop} · replant after harvest`;
  else{
   const next=CROPS[plan],count=beds.reduce((sum,b)=>sum+seedUnits(b),0);
   preview.textContent=`${crop} ⇄ ${next.name}`;
   note.textContent=`${next.name} · ${count} ${next.start[0].replace(/s$/,count===1?'':'s')} · ${next.days} growing days. `;
  }
  if(!all&&first.legumeCredit){
   note.textContent+=`A non-legume planted next can restore up to ${amount(100*first.legumeCredit)} fertility points.`;
  }else if(plan==='repeat'||!sameCrop||!!CROPS[first.crop].legume!==!!CROPS[plan].legume){
   note.textContent+=`Follow bush beans or cowpeas with a non-legume to restore up to ${100*LEGUME_CREDIT} fertility points.`;
  }
 }
 return control;
}

// Both views change one whole-site override. Absence means live inheritance.
export function autoBuyToggle(s,p,changed,bedView=false){
 const on=farmAutoBuy(s,p),label=document.createElement('label'),note=document.createElement('p');
 const select=document.createElement('select');
 select.id='farm-auto-buy';
 label.className='farm-auto-buy';
 label.append('Seeds, cuttings & compost',select);
 select.add(new Option(`Follow village (${s.autoBuy===false?'off':'on'})`,'inherit'));
 select.add(new Option('Always buy','always'));
 select.add(new Option('Never buy','never'));
 select.value=p.autoBuyInputs===undefined?'inherit':on?'always':'never';
 select.onchange=()=>{
  if((s.commons||s.foundingPending)&&select.value!=='never'&&gate(s,'buy',[p.id,select.value],['spending'],'Allow purchases for field '+p.id)){changed();return;}
  if(select.value==='inherit')delete p.autoBuyInputs;
  else p.autoBuyInputs=select.value==='always';
  changed();
  document.getElementById('farm-auto-buy')?.focus({preventScroll:true});
 };
 note.className='farm-care-note';
 note.textContent=(on?'Residents order missing seeds, cuttings and compost when savings cover them and collection. Work starts after they arrive.':'Planting and compost work need stock in stores. Buy seeds, cuttings and compost in Resources.')+(bedView?' Applies to every bed here.':'');
 return [label,note];
}
// Report the work the village already schedules. Only use a warning for
// something that actually needs the player's attention.
function residentCare(s,p,jobs,planting){
 const beds=p.cultivation.beds;
 if(s.infrastructure?.nodes[p.id]?.enabled===false)
  return ['Care paused','Switch this site back on to resume fieldwork.',true];
 if(jobs.some(o=>o.status?.startsWith('Storage full')))
  return ['Harvest waiting','Free space in the stores so residents can bring the crop home.',true];
 if(jobs.some(o=>o.accessRetryAt&&Object.values(o.accessRetryAt).some(t=>t>s.time)))
  return ['Access blocked','Check the path between the stores and the beds. Residents will try again.',true];
 const dry=beds.find(b=>b.moisture<.2 && (b.stage==='growing'||b.stage==='harvestable'&&!harvestExpired(b,s.time)));
 if(dry)return ['Dry soil in bed '+(dry.id+1),dry.irrigation?'Check the water supply for irrigation.':'Enable irrigation to help the crop through dry weather.',true];
 const waiting=jobs.find(o=>o.waitingSeeds);
 if(waiting){
  const issue=waiting.status?.includes('Auto-buy is off')?'supplies':waiting.status?.includes('savings');
  return [waiting.farm.action==='amend'?'Compost needed':'Planting supplies',waiting.status||'Residents will collect supplies when they arrive.',issue];
 }
 if(s.mode!=='sandbox'){
  // Check the next bed per crop. One seed order can supply several beds.
  const checked=new Set();
  for(const b of planting){
   if(b.stage!=='prepared'||checked.has(b.crop))continue;
   checked.add(b.crop);
   const {error}=plantingPurchase(s,b,p);
   if(error)return [CROPS[b.crop].name+' · planting on hold',
    farmAutoBuy(s,p)?error:`Auto-buy is off. Enable purchases below or buy ${CROPS[b.crop].start[0]} in Resources.`,
    farmAutoBuy(s,p)?true:'supplies'];
  }
 }
 if(jobs.length){
  const workers=new Map(s.people.filter(r=>r.operation&&!['rest','town'].includes(r.action)).map(r=>[r.operation,r]));
  const active=jobs.find(o=>workers.has(o.id));
  const o=active||jobs[0],bed=beds[o.farm.bed];
  const action={prepare:'Preparing soil',plant:'Planting',amend:'Adding compost',clear:'Clearing crops',collect:'Collecting residues',harvest:'Harvesting',fit_ollas:'Burying irrigation pots',fit_pipes:'Laying drainpipes',fit_trellis:'Raising a trellis'};
  const title=o.phase==='return'?'Bringing the load to stores':action[o.farm.action];
  const worker=workers.get(o.id);
  return [title+' · bed '+(bed.id+1),worker
   ? `${worker.name} · ${CROPS[o.farm.crop].name} · ${jobs.length} of ${beds.length} beds in the work queue.`
   : 'Residents will pick up queued work as they become available.'];
 }
 if(beds.every(restingBed))return ['Resting after harvest','Choose another crop rotation to resume planting.'];
 if(beds.some(b=>b.stage==='failed'||harvestExpired(b,s.time)))
  return ['Clearing next','Residents will remove lost crops and prepare the soil again.'];
 const ripe=beds.filter(b=>b.stage==='harvestable');
 if(ripe.length){
  if(ripe.every(b=>holdInGround(s,b)))return ['Keeping crops in the ground',s.mode==='sandbox'
   ? 'The first harvest is after six hours. Later harvests follow each crop’s growing time. You can pick now with a manual order.'
   : 'Residents will lift ripe crops as stores run low or the harvest window closes.'];
  return ['Harvest ahead','Residents will gather the ripe crops and follow your rotation plan.'];
 }
 if(planting.some(b=>!restingBed(b)))return [planting.some(b=>b.stage==='prepared')?'Planting next':'Soil preparation next',
  'Residents prepare, plant and tend the beds, then harvest and follow your rotation plan.'];
 const days=Math.min(...beds.filter(b=>b.stage==='growing').map(b=>daysToHarvest(s,p,b)));
 return ['Tending crops',Number.isFinite(days)
  ? `Next harvest in about ${days<=1?'a day':Math.ceil(days)+' days'} if conditions hold.`
  : 'Residents continue to look after these beds.'];
}

export function renderCultivationOverview({content,s,p,changed,message,inspect,feedback,confirmClear}){
 const ordersOpen=content.querySelector('.farm-manual[open]')?.dataset.site===String(p.id);
 const beds=p.cultivation.beds;
 const counts={},crops={};
 for(const b of beds){
  const stage=bedStage(b,s.time);
  counts[stage]=(counts[stage]||0)+1;
  crops[b.crop]=(crops[b.crop]||0)+1;
 }
 const jobs=(s.operations||[]).filter(o=>!o.done&&o.site===p.id&&o.farm);
 const involved=new Set(jobs.map(o=>o.farm.bed));
 const busy=b=>involved.has(b.id);
 const editable=b=>!busy(b)&&['unprepared','prepared','harvested'].includes(b.stage);
 const planting=beds.filter(editable),care=beds.filter(b=>!busy(b));
 const common=(items,key)=>items.length&&items.every(b=>b[key]===items[0][key])?String(items[0][key]):'';
 // With nothing to match, the placeholder must be the selected option: a
 // disabled first option is skipped, and the list would show its first real choice.
 const options=(items,key,choices)=>{
  const current=common(items,key);
  return `<option value="" disabled ${choices.some(([value])=>current===String(value))?'':'selected'}>${items.length?'Mixed':'In use'}</option>`+
   choices.map(([value,label])=>`<option value="${value}" ${current===String(value)?'selected':''}>${label}</option>`).join('');
 };
 content.innerHTML=`<section class="farm-overview"><div class="farm-overview-heading"><div><h3>Whole ${p.key==='field'?'field':p.key==='garden'?'garden':'greenhouse'}</h3><span class="farm-area">${beds.length} beds · ${p.key==='field'?fieldArea(p.fieldSize,beds):amount(beds.reduce((n,b)=>n+b.w*b.d,0))+' m² cultivated'}</span></div><span class="farm-stage">Automatic care</span></div>
 <div class="farm-care-status" role="status"><strong></strong><p></p></div>
 ${Object.keys(crops).length>1?`<p class="farm-crop-list">${Object.entries(crops).map(([id,total])=>`${CROPS[id].name} × ${total}`).join(' · ')}</p>`:''}
 <div class="farm-stage-list">${Object.entries(stages).filter(([stage])=>counts[stage]).map(([stage,label])=>`<div><span>${label}</span><strong>${counts[stage]}</strong></div>`).join('')}</div>
 <p id="farm-feedback" role="status"></p></section>
 <button id="farm-inspect-bed" class="farm-inspect">Inspect an individual bed</button>
 <section class="farm-settings"><h4 data-hint="crop-care">Planting & care</h4><p class="farm-intro">${planting.length?`Set the crop and spacing for ${planting.length} available bed${planting.length===1?'':'s'}.`:'All beds are in use. You can still plan the next crop.'}</p>
 <div class="farm-control-pair"><label>Crop<select id="farm-crop" ${planting.length?'':'disabled'}>${options(planting,'crop',Object.keys(CROPS).map(id=>[id,CROPS[id].name]))}</select></label><label>Spacing<select id="farm-density" ${planting.length?'':'disabled'}>${options(planting,'density',[[.5,'Wide'],[1,'Standard'],[1.5,'Dense']])}</select></label></div>${CROPS[common(planting,'crop')]?`<p class="farm-crop-facts">${CROPS[common(planting,'crop')].local} · ${cropFacts(common(planting,'crop'))}</p>`:''}
 <div id="farm-plan-slot"></div>
 <label class="farm-check"><input id="farm-irrigation" type="checkbox" ${care.length?'':'disabled'}><span>Irrigate from village supplies</span></label>
 <label class="farm-residues-label">Crop residues<select id="farm-residues" ${care.length?'':'disabled'}>${options(care,'residues',[['leave','Leave residues as cover'],['collect','Collect for compost']])}</select></label>
 <p class="farm-care-note">Care settings apply to ${care.length} beds without queued work.</p><div id="farm-auto-buy-slot"></div></section>
 <details class="farm-details farm-manual" data-site="${p.id}" ${ordersOpen?'open':''}>
  <summary>Manual work orders</summary>
  <p>Optional. Queue work now for every available bed.</p>
  <div id="farm-bulk-actions"></div><div id="farm-secondary-actions"></div>
 </details>`;
 const [title,note,warning]=residentCare(s,p,jobs,planting);
 const status=content.querySelector('.farm-care-status');
 status.querySelector('strong').textContent=title;
 status.querySelector('p').textContent=note;
 if(warning){
  status.classList.add('needs-attention');
  if(warning==='supplies'){
   const link=document.createElement('button');
   link.textContent='Review supply settings';
   link.onclick=()=>content.querySelector('#farm-auto-buy').focus();
   status.append(link);
  }
 }
 content.querySelector('#farm-feedback').textContent=feedback||'';
 content.querySelector('#farm-plan-slot').replaceWith(cropPlanControl(beds,changed,s,p));
 content.querySelector('#farm-auto-buy-slot').replaceWith(...autoBuyToggle(s,p,changed),fittingsControl(s,p,changed));
 for(const id of ['farm-crop','farm-density'])content.querySelector('#'+id).dataset.disabledReason='No empty, available beds. Finish queued work or clear existing crops before changing planting settings.';
 for(const id of ['farm-irrigation','farm-residues'])content.querySelector('#'+id).dataset.disabledReason='All beds have queued work. Wait for that work to finish before changing care settings.';
 const irrigation=content.querySelector('#farm-irrigation');irrigation.checked=common(care,'irrigation')==='true';irrigation.indeterminate=care.length>0&&common(care,'irrigation')==='';
 for(const [id,key]of [['farm-crop','crop'],['farm-density','density'],['farm-irrigation','irrigation'],['farm-residues','residues']])content.querySelector('#'+id).onchange=e=>{
  const value=key==='irrigation'?e.target.checked:key==='density'?Number(e.target.value):e.target.value;
  const result=configureCultivation(s,p,{[key]:value});e.target.blur();message(result.pending||`Updated ${counted(result.updated,'bed')}.${result.skipped?` ${counted(result.skipped,'busy or planted bed')} unchanged.`:''}`);changed();
 };
 // Eligibility checks scale with both bed and operation counts. Defer
 // that work until somebody actually opens the optional orders.
 const manual=content.querySelector('.farm-manual');
 function showOrders(){
  if(!manual.open||manual.dataset.ready||!content.contains(manual))return;
  manual.dataset.ready='yes';
  for(const [action,label,secondary]of [['prepare','Prepare soil'],['plant','Plant'],['harvest','Harvest'],['amend','Apply compost',true],['collect','Collect residues',true],['clear','Clear crops',true]]){
   const available=beds.filter(b=>!farmJobError(s,p,b,action)).length;
   if(!available)continue;
   const button=document.createElement('button');button.dataset.farmAction=action;button.textContent=`${label} · ${available} bed${available===1?'':'s'}`;if(action==='clear')button.className='farm-danger';
   const order=()=>{
    const result=queueCultivation(s,p,action);
    message(`${label} · ${counted(result.queued,'bed')} queued.${result.skipped?` ${counted(result.skipped,'bed')} skipped.`:''}${result.errors.size?` ${[...result.errors].join(' ')}`:''}`);changed();
   };
   button.onclick=action==='clear'?()=>confirmClear(available,order):order;
   content.querySelector(secondary?'#farm-secondary-actions':'#farm-bulk-actions').append(button);
  }
  if(!content.querySelector('#farm-bulk-actions').children.length)content.querySelector('#farm-bulk-actions').textContent=beds.some(busy)?'Residents are handling queued work.':'No planting or harvest work needed right now.';
 }
 manual.ontoggle=showOrders;
 showOrders();
 content.querySelector('#farm-inspect-bed').onclick=inspect;
}
