import {counted} from './amounts.js';
import * as THREE from 'three';
import {speciesFor,fauna,habitatNames,periods,inSeason} from './fauna.js';
import {animalRig,releaseRig} from './fauna-models.js';
import {settingsFor,BIOMES} from './world-settings.js';
import {calendar} from './weather.js';
import {fieldQuestion} from './field-question.js';
import {activePeriod} from './ecology.js';
import {benefitText} from './nature-benefits.js';
import {answer,pageDone,studyText,watched} from './field-study.js';
import {PACE} from './replanting.js';

let viewer;
function specimen(canvas,id){
 if(!viewer){
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(600,400,false);
  const scene=new THREE.Scene(),sun=new THREE.DirectionalLight(0xffebc3,2.1);
  sun.position.set(3,5,4);
  scene.add(new THREE.HemisphereLight(0xfffbea,0xb9c6cf,2),sun);
  const camera=new THREE.OrthographicCamera(-1.5,1.5,1,-1,.01,80);
  viewer={renderer,scene,camera};
 }
 const {renderer,scene,camera}=viewer;
 if(viewer.rig)releaseRig(viewer.rig);
 cancelAnimationFrame(viewer.frame);
 const rig=viewer.rig=animalRig(id);
 scene.add(rig.root);
 const box=new THREE.Box3().setFromObject(rig.root,true),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
 camera.zoom=1/Math.max(size.y*.74,Math.hypot(size.x,size.z)*.431);
 camera.updateProjectionMatrix();
 const ctx=canvas.getContext('2d');
 let angle=1.03,drag,previous=0;
 function draw(ms){
  if(canvas!==viewer.canvas||!canvas.isConnected||!canvas.getClientRects().length){
    if(viewer.rig===rig){releaseRig(rig);viewer.rig=null;}
    return;
  }
  viewer.frame=requestAnimationFrame(draw);
  if(ms-previous<40&&!drag)return;
  previous=ms;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  rig.pose(reduced?0:ms/1000,.28);
  camera.position.set(10*Math.sin(angle),2.7,10*Math.cos(angle)).add(center);
  camera.lookAt(center);
  renderer.render(scene,camera);
  ctx.clearRect(0,0,600,400);
  ctx.drawImage(renderer.domElement,0,0);
 }
 viewer.canvas=canvas;
 canvas.onpointerdown=e=>{drag={x:e.clientX,start:angle};canvas.setPointerCapture(e.pointerId);};
 canvas.onpointermove=e=>{if(drag)angle=drag.start-(e.clientX-drag.x)*.017;};
 canvas.onlostpointercapture=()=>drag=null;
 canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){angle+=e.key==='ArrowLeft'?-.25:.25;e.preventDefault();}};
 viewer.frame=requestAnimationFrame(draw);
}
const date=slot=>'Day '+(1+Math.floor((slot+9)/24))+' · '+String((slot+9)%24).padStart(2,'0')+':00';
const percent=value=>Math.round(100*value)+'%';
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// actions: {locate(visit, live), answered(id, right), replant: {plan(), run()}}. plan() describes the
// next batch of stumps as {sites, stock, error}.
export function showJournal(host,s,{locate,answered,replant}){
 const world=settingsFor(s.landSeed),list=speciesFor(world.biome,world.coast);
 const n=s.nature,records=n?.records||{},live=n?.visits||[],seen=Object.keys(records).length;
 const stats=[['Recorded',seen+' / '+list.length],['Here now',live.length],['Pollinator support',percent(n?.pollen||0)],['River health',n?percent(n.quality):'Pending']];
 if(host.dataset.slot===String(n?.slot)&&host.childElementCount)return stats;
 host.dataset.slot=String(n?.slot);
 const now=id=>live.find(v=>v.id===id);
 const rank=f=>now(f.id)?0:records[f.id]?1:2;
 list.sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name));
 let choice=list.find(f=>f.id===host.dataset.species)||list[0];
 delete host.dataset.species;
 host.innerHTML=`<div class="field-book">
 <div class="species-index"><div class="journal-filters"><input type="search" placeholder="Name, habitat or role" aria-label="Search wildlife"><select aria-label="Filter records"><option>All</option><option>Here now</option><option>Recorded</option><option>Unseen</option></select></div>
 <div class="species-list"></div></div>
 <div class="journal-leaf"><p class="journal-study"></p><article></article><details class="journal-quiz"></details>
 <details><summary>How the village changes habitat</summary>
 <p><b>Wildlife corridors</b> · ${n?.corridor||0} of ${n?.cover||0} trees in the largest connected patch. Keep a continuous belt of cover between groves. An orchard can bridge a gap. Leave native grasslands open for ground birds.</p>
 <p><b>Seed dispersal</b> · ${n?.seeds.length||0} young trees. Fruit eaters can bring seeds to clear ground near a stump. A planted pioneer such as embaúba stands tall enough to give cover after about two years and is full-sized in ${PACE.fast.years}; a canopy tree takes ${PACE.medium.years}, and the slowest hardwoods ${PACE.slow.years}. Seeds dropped by animals take half as long again. Shelter, nests, blossom and wood come as the tree grows.</p>
 <p class="journal-replant"><button></button><span role="status"></span></p>
 ${benefitText(s).map(([title,text])=>'<p><b>'+title+'</b> · '+text+'</p>').join('')}
 <p><b>Water</b> · Rain can wash accumulated manure from pens towards the stream. Clean pens and retain riverbank trees to buffer runoff. Poor water reduces aquatic visits and slows the recovery of fish off the coast. A wooded bank speeds it up and softens storm floods.</p>
 <p><b>Crop visitors</b> · ${n?.raids||0} visits to ripe beds. ${(n?.lost||0).toFixed(2)} kg lost at harvest. ${n?.raider?'Last visitor · '+fauna[n.raider].name+'.':''} In Story, greenhouses and plots within 14 m of a completed home have protection. Harvest promptly elsewhere.</p>
 </details></div></div>`;
 const field=host.querySelector('input'),filter=host.querySelector('select'),index=host.querySelector('.species-list'),page=host.querySelector('article');
 const quiz=host.querySelector('.journal-quiz');
 const study=host.querySelector('.journal-study'),planting=host.querySelector('.journal-replant');
 const progress=()=>study.textContent=studyText(s);
 function offerReplanting(){
  const {sites,stock,error}=replant.plan(),button=planting.firstChild;
  button.textContent=sites?'Replant '+sites+' cleared '+(sites===1?'place':'places'):'Replant cleared places';
  button.disabled=!!error||!sites;
  button.dataset.disabledReason=error||'No cleared places to replant yet.';
  planting.lastChild.textContent=error||stock+' native seedlings in store. Gaps beside standing trees come first.';
 }
 planting.firstChild.onclick=()=>{const text=replant.run();offerReplanting();planting.lastChild.textContent=text;};
 progress();offerReplanting();
 function entry(f){
  choice=f;
  const r=records[f.id],v=now(f.id),available=inSeason(f.id,calendar(s.time).month);
  const series=(n?.history||[]).map(row=>row.index[f.id]??0);
  const active=activePeriod(f.period,calendar(s.time).hour,s.rain,n&&n.slot-n.lastRain<=4);
  const outlook=!available?'Outside its visiting season.':!active?
   (f.period==='rain'?'Look during rain or in the next four hours.':'Try again during '+periods[f.period].toLowerCase()+'.'):
   (series.at(-1)??0)<35?'Limited habitat here. See the habitat notes below.':
   f.rare?'Suitable conditions. Sightings remain rare.':'Conditions are favourable. Check the next hourly survey.';
  const change=series.at(-1)-series[0];
  const trend=series.length<2?'Collecting daily samples':(change>0?'Rising':change<0?'Falling':'Steady')+' · '+counted(series.length,'day');
  page.innerHTML=`<div class="journal-tag">${BIOMES[world.biome].name} · ${v?'Here now':r?'Recorded':'Field guide'}${f.rare?' · Elusive':''}</div>
  <h3>${f.name} <em>${f.local}</em></h3>
  <div class="journal-profile"><figure><canvas width="600" height="400" tabindex="0" aria-label="${f.name}. Drag or use arrow keys to turn the model."></canvas><figcaption>Drag to turn · Model enlarged</figcaption></figure>
  <div><strong>${habitatNames[f.habitat]}</strong><div>${periods[f.period]} · ${f.role}</div>
  <p>${f.note}</p>${f.id==='sandpiper'?'<small>On this coast from September to April.</small>':f.id==='nestbird'?'<small>Nests from August to February in the game.</small>':''}</div></div>
  <div class="journal-record"><div>${r?'<b>'+r.count+(r.count===1?' observation':' observations')+'</b><br>First · '+date(r.first)+'<br>Latest · '+date(r.last):'No sightings yet.'}</div>
  ${r?'<button class="journal-find">'+(v?'Watch on map':'Visit last location')+'</button>':''}</div>
  <div class="journal-steps"></div>
  ${v?'':'<p class="journal-outlook">'+outlook+'</p>'}
  <div class="journal-trend"><strong data-hint="population">Population index</strong> · ${trend}<div aria-label="Daily habitat-based estimates">${series.map(value=>'<i title="'+value+' / 100" style="height:'+Math.max(2,value)+'%"></i>').join('')}</div></div>
  <small>Hourly village surveys include time advanced. The index estimates habitat support and seasonality on a scale of 0–100. It does not count individual animals.</small>`;
  const button=page.querySelector('.journal-find');
  if(button)button.onclick=()=>locate(v||{id:f.id,x:r.x,z:r.z},!!v);
  quiz.replaceChildren();quiz.open=false;quiz.hidden=false;
  quiz.classList.toggle('answered',answer(s,f.id)===true);
  fieldQuestion(quiz,f,answer(s,f.id),right=>{answered(f.id,right);progress();mark(f);label(index.querySelector('[data-species="'+f.id+'"]'),f);});
  mark(f);
  specimen(page.querySelector('canvas'),f.id);
  for(const b of index.children)b.setAttribute('aria-pressed',String(b.dataset.species===f.id));
 }
 // What this page still needs: a sighting of your own, then the field question.
 function mark(f){
  const seen=watched(s,f.id),right=answer(s,f.id)===true;
  page.querySelector('.journal-steps').innerHTML='<span>'+(seen?'✓ Watched':'○ Watch it while it is here')+'</span><span>'+(right?'✓ Field question answered':'○ Answer the field question')+'</span>';
 }
 function label(b,f){
  b.innerHTML='<b>'+f.name+'</b><small>'+f.local+' · '+(pageDone(s,f.id)?'✓ Finished':now(f.id)?'Here now':records[f.id]?records[f.id].count+' seen':'Unseen')+'</small>';
 }
 function show(){
  const rows=list.filter(f=>normalize([f.name,f.local,f.role,habitatNames[f.habitat]].join(' ')).includes(normalize(field.value.trim()))&&
   [true,now(f.id),records[f.id],!records[f.id]][filter.selectedIndex]);
  index.replaceChildren();
  for(const f of rows){
   const b=document.createElement('button');b.dataset.species=f.id;
   label(b,f);
   b.onclick=()=>entry(f);index.append(b);
  }
  if(rows.length)entry(rows.includes(choice)?choice:rows[0]);
  else {
   index.textContent='No matches. Try another name or filter.';
   page.replaceChildren();
   quiz.replaceChildren();quiz.open=false;quiz.hidden=true;
  }
 }
 field.oninput=filter.onchange=show;
 show();
 return stats;
}
