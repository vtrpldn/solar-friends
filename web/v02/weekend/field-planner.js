import {CROPS, cropFacts, seedId} from './crops.js';
import {bedLayout, fieldSizeValid, seedUnits, farmAutoBuy} from './cultivation.js';
import {fieldPlanting} from './field-plan.js';
import {createFieldPreview, FIELD_TINTS} from './field-preview.js';
import {gardenEstimate,trialSize,estimateBasis,walkText} from './garden-estimate.js';
import {householdWater} from './reserve.js';
import {fieldPlacementError, fieldCost, planField, MATERIALS, plantingPacks} from './simulation.js';
import {errandFare} from './physical-trade.js';
import {buildingMoney} from './procurement-budget.js';
import {brl} from './money.js';
import {villageDiet, groupList} from './diet.js';

const presets = [
  {name:'Quick greens', crops:['radish','greens'], art:`
    <path fill="#adc76a" d="M32 35Q8 35 6 23Q1 16 10 15Q8 7 17 10Q28 9 32 35"/>
    <path fill="#74914d" d="M32 35Q20 26 25 10Q27 2 33 6Q40 3 42 11Q45 22 32 35"/>
    <path fill="#90b663" d="M32 35Q37 11 48 13Q56 7 56 17Q65 19 57 25Q51 34 32 35"/>
    <path fill="none" stroke="#f6ebaa" d="M32 35L15 18M32 35L34 12M32 35L51 19M23 26L21 18M42 26L50 26M33 22L38 17"/>`},
  {name:'Kitchen mix', crops:['corn','beans'], art:`
    <g transform="rotate(32 31 18)"><path fill="#edb941" d="M25 32Q15 2 28 2Q39 1 37 28L28 34Z"/>
    <path fill="none" stroke="#bd802f" d="M22 10L34 9M22 15L36 14M22 20L36 19M26 4L27 23M30 4L31 22"/>
    <path fill="#809b48" d="M28 35Q15 31 15 15Q25 19 28 31Q32 14 43 10Q42 29 28 35Z"/></g>
    <path fill="#ab5e43" d="M36 29C28 24 36 16 42 21C50 26 44 30 41 28Q40 32 36 29ZM46 35C40 29 52 25 56 28C62 34 54 35 51 33Q49 38 46 35Z"/>
    <path stroke="#f7cc8e" d="M37 24L40 25M48 31L52 30"/>`},
  {name:'Dry season', crops:['cassava','cowpea'], art:`
    <path fill="#b47445" d="M6 33Q13 15 36 14Q42 22 26 26L11 32L6 33ZM22 36Q27 25 41 19Q53 26 36 32Z"/>
    <path fill="#f4da98" d="M36 14Q30 15 32 20Q39 24 39 17ZM43 19Q37 21 39 25Q48 28 46 22Z"/>
    <path fill="#729655" d="M38 17Q28 18 20 9L36 13Q28 9 31 3L39 12Q38 5 45 2L42 13Q49 6 57 8L44 16L58 18Q49 23 38 17Z"/>
    <path fill="#f4d793" d="M46 32C45 24 57 22 58 29Q58 34 53 32Q48 37 46 32Z"/><path stroke="#543b33" d="M50 30L53 29"/>`},
];

function plannerMarkup(s) {
  const crops = Object.entries(CROPS).map(([id,c])=>`<option value="${id}">${c.name}</option>`).join('');
  return `<div class="field-tools">
    <div class="field-geometry"><strong id="field-summary"></strong><button type="button" id="field-reset">Redraw</button></div>
    <p id="field-help"></p>
    <div class="field-presets">${presets.map((p,i)=>`<button data-field-preset="${i}" title="${p.crops.map(id=>CROPS[id].name).join(' + ')}">
      <svg width="64" height="39" viewBox="0 0 64 39" fill="none" stroke="#605934" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${p.art}</svg>${p.name}</button>`).join('')}</div>
    <p id="field-diet" hidden></p>
    <div class="farm-control-pair">
      <label><span class="field-chip"></span>First crop<select id="field-crop">${crops}</select></label>
      <label><span class="field-chip"></span>Every other row<select id="field-pair"><option value="">Same crop</option>${crops}</select></label>
      <label>After harvest<select id="field-next"><option value="alternate">Swap crops</option><option value="repeat">Replant</option><option value="rest">Let beds rest</option></select></label>
      <label>Row direction · R<select id="field-direction"><option value="0">North–south</option><option value="1">East–west</option></select></label>
    </div>
    <div class="field-estimates">
      <div><span>${s.mode==='sandbox'?'Days between harvests':'Growing days'}</span><strong id="field-days"></strong></div>
      <div><span>Potential crop</span><strong id="field-yield"></strong></div>
      <div><span>Water / day</span><strong id="field-water"></strong></div>
    </div>
    ${s.commons?`<label class="field-buy">Water supply<select id="field-irrigation">
      <option value="shared">Irrigate as needed</option><option value="rain">Rain only</option></select></label>
    <p id="field-reserve"></p><details class="field-assumptions"><summary>How we estimate water and work</summary>${estimateBasis}</details>`:`<p class="field-aftercare">Residents prepare the soil, sow, water and harvest. ${s.mode==='sandbox'?'Sandbox crops grow instantly. Residents pick the first crop after six hours, then follow the schedule above. You can harvest sooner.':'Weather and soil affect the harvest.'}</p>`}
    ${s.mode==='sandbox'?'':`<label class="field-buy">Planting stock &amp; compost<select id="field-purchases">
      <option value="inherit">Follow village · ${s.autoBuy===false?'off':'on'}</option><option value="always">Buy missing</option><option value="never">Use stores only</option></select></label>`}
  </div>
  <div class="field-footer"><p id="field-cost" role="status"></p><button class="farm-primary" id="confirm-field" disabled>Place field</button></div>`;
}

// Quote the first sowing only. Orders use actual stock when the soil is ready.
function seedEstimate(s,beds,ids,plan) {
  if (s.mode==='sandbox') return 'Seeds and supplies are unlimited.';
  const needed = {};
  beds.forEach((b,i)=>{
    const id = seedId(ids[i]);
    needed[id] = (needed[id]||0) + seedUnits({...b,density:1});
  });
  const buying={};
  let cost=0;
  for (const [id,amount] of Object.entries(needed)) {
    const packs=plantingPacks(s,id,amount);
    cost+=packs*MATERIALS[id].price;
    if(packs)buying[id]=packs;
  }
  if (!cost) return 'First planting covered by stores and deliveries.';
  if (!(plan.autoBuy??farmAutoBuy(s))) return 'Planting will wait for supplies. Auto-buy is off.';
  const total=cost+errandFare(s,buying,MATERIALS);
  const waiting=total>buildingMoney(s);
  return `First planting ≈ ${brl(total)} incl. transport${waiting?' · May wait for funds':''}`;
}

function corners(a,b,rotation) {
  const size=[Math.abs(b.x-a.x)+1,Math.abs(b.z-a.z)+1];
  return {x:Math.min(a.x,b.x),z:Math.min(a.z,b.z),size:rotation?size.reverse():size,rotation};
}
const same=(a,b)=>a&&b&&a.x===b.x&&a.z===b.z;
const byId=id=>document.getElementById(id);

export function fieldPlanner({state,scene,hit,panel,content,begin,placementGrid,finish,saved,review}) {
  const canvas=byId('world'), preview=createFieldPreview(scene);
  let submitted=false, active=false, a=null,b=null, fixed=false, drag=null, rotation=0, plan, unlock;
  const cell=e=>{
    const p=hit(e);
    if(!p) return null;
    const gx=p.x/2+32,gz=p.z/2+32;
    return {x:Math.round(gx),z:Math.round(gz),gx,gz};
  };
  function draw() {
    const s=state(), rect=a&&b?corners(a,b,rotation):null;
    const first=rect && same(a,b) && !fixed;
    const error=rect&&!first ? fieldPlacementError(s,rect.x,rect.z,rect.size,rotation) : '';
    const valid=rect && fieldSizeValid(rect.size);
    const beds=valid ? bedLayout({key:'field',fieldSize:rect.size}) : [];
    const ids=beds.map((_,i)=>fieldPlanting(i,plan,rect.size).crop);
    if (rect) preview.draw(s,rect,error,ids);
    else preview.clear();
    const [width,depth]=rect ? (rotation?[...rect.size].reverse():rect.size) : [];
    byId('field-summary').textContent=!rect||first?'Outline your field':`${width*2} × ${depth*2} m${valid?' · '+beds.length+' beds':''}`;
    byId('field-reset').hidden=!rect;
    const help=byId('field-help');
    help.textContent=error||(!rect?'Drag or click two corners. Enter also marks a corner.':
      !fixed?'Mark the opposite corner, at least two cells per side.':
      'Drag a corner to resize or the middle to move.');
    help.classList.toggle('field-error',!!error);
    const confirm=byId('confirm-field');
    submitted=false;
    confirm.disabled=!fixed||!!error||!valid;
    confirm.dataset.disabledReason=error||'Finish the outline on the map first.';
    const crops=plan.crops.map(id=>CROPS[id]);
    byId('field-days').textContent=crops.map(c=>c.days).join(' / ');
    const potential=id=>Math.floor(beds.reduce((kg,bed,i)=>kg+(ids[i]===id?bed.w*bed.d*CROPS[id].yieldKg:0),0)+1e-8);
    const water=beds.reduce((litres,bed,i)=>litres+bed.w*bed.d*CROPS[ids[i]].water,0);
    byId('field-yield').textContent=valid?plan.crops.reduce((n,id)=>n+potential(id),0)+' kg':'—';
    byId('field-water').textContent=s.mode==='sandbox'?'Free':valid?Math.ceil(water)+' L':'—';
    byId('field-cost').textContent=valid?seedEstimate(s,beds,ids,plan):'Each grid cell is 2 × 2 m. Choose 2–32 per side.';
    if(!s.commons)return;
    const note=byId('field-reserve');
    note.hidden=!valid;
    if(!valid)return;
    const {x,z,size}=rect;
    const full=gardenEstimate(s,x,z,size,rotation,plan);
    const trial=trialSize(size);
    const stock=householdWater(s),reserve=s.commons.rules.reserve;
    const gap=Math.max(0,reserve+full.demand-stock);
    const comparison=trial[0]===size[0]?'':` · Smaller trial ${gardenEstimate(s,x,z,trial,rotation,plan).demand} L`;
    note.classList.toggle('field-risk',gap>0&&plan.irrigation!==false);
    note.textContent=plan.irrigation===false
      ?'No hauling. Dry weather can cost the harvest.'+comparison
      :`${full.loads} loads · ${walkText(full.hours)} walking${comparison}. Drinking stock ${stock.toFixed(1)} L · reserve ${reserve} L. ${gap?`Need ${Math.ceil(gap)} L more on a dry day.`:'Dry day covered.'}`;
  }

  // What these crops put on the table, set against what people have been missing.
  function drawDiet() {
    const note=byId('field-diet'), short=state().mode==='sandbox'?[]:villageDiet(state()).missing;
    const groups=[...new Set(plan.crops.map(id=>CROPS[id].group))], growable=short.filter(g=>Object.values(CROPS).some(c=>c.group===g));
    note.hidden=!growable.length;
    if(growable.length)note.textContent=`People are missing ${groupList(growable)}. `+
      (growable.some(g=>groups.includes(g))?'This field brings '+groupList(growable.filter(g=>groups.includes(g)))+'.':'These crops do not add any.');
  }
  function updatePlan() {
    const main=byId('field-crop'), pair=byId('field-pair'), next=byId('field-next');
    if (main.value===pair.value) pair.value='';
    for(const opt of pair.options) opt.disabled=opt.value===main.value;
    next.options[0].disabled=!pair.value;
    if (!pair.value && next.value==='alternate') next.value='repeat';
    plan={crops:[main.value,pair.value].filter(Boolean),rotation:next.value};
    if(byId('field-irrigation')?.value==='rain')plan.irrigation=false;
    const purchase=byId('field-purchases')?.value;
    if (purchase && purchase!=='inherit') plan.autoBuy=purchase==='always';
    for(const select of [main,pair]) {
      select.title=select.value?cropFacts(select.value):'All rows use the first crop.';
      select.previousElementSibling.style.backgroundColor=FIELD_TINTS[select.value||main.value];
    }
    content.querySelectorAll('[data-field-preset]').forEach((btn,i)=>{
      btn.setAttribute('aria-pressed',String(presets[i].crops.join()===plan.crops.join()));
    });
    rotation=Number(byId('field-direction').value);
    drawDiet();
    draw();
  }
  function preset(index) {
    const [main,pair]=presets[index].crops;
    byId('field-crop').value=main;
    byId('field-pair').value=pair||'';
    byId('field-next').value=pair?'alternate':'repeat';
    updatePlan();
  }
  function reset() {
    a=b=drag=null;
    fixed=false;
    canvas.style.cursor='crosshair';
    draw();
    canvas.focus({preventScroll:true});
  }
  function rotate() {
    byId('field-direction').value=String(1-rotation);
    updatePlan();
  }
  function confirm() {
    if (!fixed || byId('confirm-field').disabled) return;
    if(submitted){review();return;}
    const r=corners(a,b,rotation);
    const error=planField(state(),r.x,r.z,r.size,rotation,plan);
    if(error){
      draw();
      submitted=error.startsWith('For the village to decide');
      if(submitted){
        byId('confirm-field').textContent='See what the village is deciding';
        saved();
      }
      byId('field-cost').textContent=submitted?error.split('. ').slice(1).join('. ')+' No field planted yet.':error;
      return;
    }
    finish(state().projects.at(-1).id);
  }
  function start() {
    if (active) return;
    unlock=begin();
    active=true;
    panel.classList.add('farm-placement');
    placementGrid(true);
    panel.hidden=false;
    document.body.dataset.cultivationOpen='true';
    byId('farm-title').textContent='Plan a field';
    content.innerHTML=plannerMarkup(state());
    content.querySelectorAll('[data-field-preset]').forEach((btn,i)=>btn.onclick=()=>preset(i));
    for (const el of content.querySelectorAll('select')) el.onchange=updatePlan;
    byId('confirm-field').onclick=confirm;
    byId('field-reset').onclick=reset;
    preset(0);
    canvas.style.cursor='crosshair';
    canvas.focus({preventScroll:true});
  }
  function close() {
    if (!active) return;
    active=fixed=false;
    a=b=drag=null;
    if (typeof unlock==='function') unlock();
    panel.classList.remove('farm-placement');
    preview.clear();
    placementGrid(false);
    canvas.style.cursor='';
  }

  function handleAt(p) {
    if(!fixed || !p) return '';
    const {x,z,size:[w,d]}=corners(a,b,0), right=x+w-1, bottom=z+d-1;
    if(p.x<x||p.z<z||p.x>right||p.z>bottom)return '';
    // Even a 2 × 2 footprint needs a draggable centre between its four handles.
    if (w===2&&d===2&&Math.abs(p.gx-x-.5)<.47&&Math.abs(p.gz-z-.5)<.47) return 'move';
    return ((p.x===x||p.x===right)&&(p.z===z||p.z===bottom))?'corner':'move';
  }
  function pointTo(p) {
    if (!p || !a) return;
    if (drag?.kind==='move') {
      const dx=p.x-drag.from.x,dz=p.z-drag.from.z;
      if (!dx&&!dz) return;
      a={x:a.x+dx,z:a.z+dz};
      b={x:b.x+dx,z:b.z+dz};
      drag.from=p;
    } else {
      if(same(p,b)) return;
      b=p;
    }
    draw();
  }
  function previewCorner(e) {
    if(!active||!a||fixed||drag) return;
    pointTo(cell(e));
  }
  function markCorner(e) {
    if (!active) return false;
    const p=cell(e);
    if(!p || drag) return true;
    if(!a||fixed) { a=b=p; fixed=false; }
    else { b=p; fixed=true; }
    draw();
    if(fixed&&!byId('confirm-field').disabled) byId('confirm-field').focus({preventScroll:true});
    return true;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!active||e.button!==0) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const p=cell(e);
    if (!p || drag) return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    const kind=handleAt(p);
    drag={id:e.pointerId,kind,from:p,previous:{a,b,fixed}};
    if(kind==='corner'){
      // Reflect the chosen handle through the rectangle's centre.
      a={x:a.x+b.x-p.x,z:a.z+b.z-p.z};
      b=p;
    }else if(!kind){
      if (!a || fixed) a=p;
      b=p;
    }
    fixed=false;
    canvas.style.cursor=kind==='move'?'grabbing':'crosshair';
    draw();
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(!active || (!drag && e.buttons)) return;
    e.stopImmediatePropagation();
    const p=cell(e);
    if(drag && e.pointerId===drag.id) pointTo(p);
    else if(!fixed && a) pointTo(p);
    else {
      const handle=handleAt(p);
      canvas.style.cursor=handle==='move'?'grab':handle==='corner'?'nwse-resize':'crosshair';
    }
  },true);
  canvas.addEventListener('pointerup',e=>{
    if(!active||e.pointerId!==drag?.id) return;
    e.stopImmediatePropagation();
    pointTo(cell(e));
    drag=null;
    fixed=!same(a,b);
    draw();
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  },true);
  canvas.addEventListener('lostpointercapture',e=>{
    if(e.pointerId!==drag?.id) return;
    ({a,b,fixed}=drag.previous);
    drag=null;
    draw();
  });
  canvas.addEventListener('click',e=>{if(active)e.stopImmediatePropagation();},true);
  return {start,close,rotate,previewCorner,markCorner,placingField:()=>active};
}
