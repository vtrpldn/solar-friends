import {CROPS,LEGUME_CREDIT,cropPlan,setCropPlan,restingBed,farmAutoBuy,farmJobError,seedUnits,harvestExpired} from './cultivation.js';
import {cropLabel,cropFacts} from './crops.js';
import {configureBed,queueBedJob} from './simulation.js';

export const stages={expired:'Harvest expired',failed:'Crop failed',planted:'Planting',unprepared:'Unworked soil',prepared:'Ready to plant',growing:'Growing',harvestable:'Ready to harvest',harvested:'Harvest complete',resting:'Resting soil'};
export const bedStage=(b,time)=>restingBed(b)?'resting':harvestExpired(b,time)?'expired':b.stage;

export function configureCultivation(s,p,settings){
 const result={updated:0,skipped:0};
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
export function cropPlanControl(beds,changed){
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
   note.textContent+=`A non-legume planted next can restore up to ${(100*first.legumeCredit).toFixed(1)} fertility points.`;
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
  if(select.value==='inherit')delete p.autoBuyInputs;
  else p.autoBuyInputs=select.value==='always';
  changed();
  document.getElementById('farm-auto-buy')?.focus({preventScroll:true});
 };
 note.className='farm-care-note';
 note.textContent=(on?'Residents order missing seeds, cuttings and compost when savings cover them and collection. Work starts after they arrive.':'Planting and compost work need stock in stores. Buy seeds, cuttings and compost in Resources.')+(bedView?' Applies to every bed here.':'');
 return [label,note];
}
export function renderCultivationOverview({content,s,p,changed,message,inspect,feedback}){
 const beds=p.cultivation.beds;
 const counts={};
 for(const b of beds){
  const stage=bedStage(b,s.time);
  counts[stage]=(counts[stage]||0)+1;
 }
 const busy=b=>(s.operations||[]).some(o=>!o.done&&o.site===p.id&&o.farm?.bed===b.id);
 const editable=b=>!busy(b)&&['unprepared','prepared','harvested'].includes(b.stage);
 const planting=beds.filter(editable),care=beds.filter(b=>!busy(b));
 const common=(items,key)=>items.length&&items.every(b=>b[key]===items[0][key])?String(items[0][key]):'';
 // With nothing to match, the placeholder must be the selected option: a
 // disabled first option is skipped, and the list would show its first real choice.
 const options=(items,key,choices)=>`<option value="" disabled ${choices.some(([value])=>common(items,key)===String(value))?'':'selected'}>${items.length?'Mixed':'In use'}</option>`+choices.map(([value,label])=>`<option value="${value}" ${common(items,key)===String(value)?'selected':''}>${label}</option>`).join('');
 content.innerHTML=`<section class="farm-overview"><div class="farm-overview-heading"><div><h3>Whole ${p.key==='field'?'field':p.key==='garden'?'garden':'greenhouse'}</h3><span class="farm-area">${beds.length} beds · ${beds.reduce((n,b)=>n+b.w*b.d,0).toFixed(1)} m² cultivated</span></div><span class="farm-stage">${beds.filter(busy).length} busy</span></div>
 <div class="farm-stage-list">${Object.entries(stages).filter(([stage])=>counts[stage]).map(([stage,label])=>`<div><span>${label}</span><strong>${counts[stage]}</strong></div>`).join('')}</div>
 <p class="farm-intro">Manage this entire planting area. Residents work through queued beds as they become available.</p><div id="farm-bulk-actions"></div><p id="farm-feedback" role="status"></p></section>
 <section class="farm-settings"><h4>Planting & care</h4><p class="farm-intro">${planting.length?`Set the crop and spacing for ${planting.length} available bed${planting.length===1?'':'s'}.`:'All beds are in use. You can still plan the next crop.'}</p>
 <div class="farm-control-pair"><label>Crop<select id="farm-crop" ${planting.length?'':'disabled'}>${options(planting,'crop',Object.keys(CROPS).map(id=>[id,cropLabel(id)]))}</select></label><label>Spacing<select id="farm-density" ${planting.length?'':'disabled'}>${options(planting,'density',[[.5,'Wide'],[1,'Standard'],[1.5,'Dense']])}</select></label></div>${CROPS[common(planting,'crop')]?`<p class="farm-crop-facts">${cropFacts(common(planting,'crop'))}</p>`:''}
 <div id="farm-plan-slot"></div>
 <label class="farm-check"><input id="farm-irrigation" type="checkbox" ${care.length?'':'disabled'}><span>Irrigate from village supplies</span></label>
 <label class="farm-residues-label">Crop residues<select id="farm-residues" ${care.length?'':'disabled'}>${options(care,'residues',[['leave','Leave residues as cover'],['collect','Collect for compost']])}</select></label>
 <p class="farm-care-note">Care settings apply to ${care.length} beds without queued work.</p><div id="farm-auto-buy-slot"></div></section>
 <details class="farm-details"><summary>Soil care & clearing</summary><div id="farm-secondary-actions"></div></details>
 <button id="farm-inspect-bed" class="farm-inspect">Inspect an individual bed</button>`;
 content.querySelector('#farm-feedback').textContent=feedback||'';
 content.querySelector('#farm-plan-slot').replaceWith(cropPlanControl(beds,changed));
 content.querySelector('#farm-auto-buy-slot').replaceWith(...autoBuyToggle(s,p,changed));
 for(const id of ['farm-crop','farm-density'])content.querySelector('#'+id).dataset.disabledReason='No empty, available beds. Finish queued work or clear existing crops before changing planting settings.';
 for(const id of ['farm-irrigation','farm-residues'])content.querySelector('#'+id).dataset.disabledReason='All beds have queued work. Wait for that work to finish before changing care settings.';
 const irrigation=content.querySelector('#farm-irrigation');irrigation.checked=common(care,'irrigation')==='true';irrigation.indeterminate=care.length>0&&common(care,'irrigation')==='';
 for(const [id,key]of [['farm-crop','crop'],['farm-density','density'],['farm-irrigation','irrigation'],['farm-residues','residues']])content.querySelector('#'+id).onchange=e=>{
  const value=key==='irrigation'?e.target.checked:key==='density'?Number(e.target.value):e.target.value;
  const result=configureCultivation(s,p,{[key]:value});e.target.blur();message(`Updated ${result.updated} beds.${result.skipped?` ${result.skipped} busy or planted beds unchanged.`:''}`);changed();
 };
 for(const [action,label,secondary]of [['prepare','Prepare soil'],['plant','Plant'],['harvest','Harvest'],['amend','Apply compost',true],['collect','Collect residues',true],['clear','Clear crops',true]]){
  const available=beds.filter(b=>!farmJobError(s,p,b,action)).length;
  if(!available)continue;
  const button=document.createElement('button');button.dataset.farmAction=action;button.textContent=`${label} · ${available} bed${available===1?'':'s'}`;button.className=secondary?(action==='clear'?'farm-danger':''):'farm-primary';
  button.onclick=()=>{
   if(action==='clear'&&!confirm(`Clear standing crops in ${available} beds? Only recoverable residues will remain.`))return;
   const result=queueCultivation(s,p,action);
   message(`${label}: ${result.queued} beds queued.${result.skipped?` ${result.skipped} beds skipped.`:''}${result.errors.size?` ${[...result.errors].join(' ')}`:''}`);changed();
  };
  content.querySelector(secondary?'#farm-secondary-actions':'#farm-bulk-actions').append(button);
 }
 if(!content.querySelector('#farm-bulk-actions').children.length)content.querySelector('#farm-bulk-actions').textContent=beds.some(busy)?'Residents are handling queued work.':'No planting or harvest work needed right now.';
 content.querySelector('#farm-inspect-bed').onclick=inspect;
}
