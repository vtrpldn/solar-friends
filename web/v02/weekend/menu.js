import {ensureFoodStorage} from './food-storage.js';
import { showStudy } from "./menu-studies.js";
import { query } from "./url-flags.js";
import { brl, brlWhole } from "./money.js";
import "./keyboard-focus.js";
import {renderDevTools} from './dev-tools.js';
import { disabledReason, installDisabledInfo } from './disabled-info.js';
import {saveSlots} from "./save-slots.js";
import {installSaveDialog} from "./save-dialog.js";
import {DEFAULT_SETTINGS,OCEAN_REACH,OPTIONS,PRESETS,BIOMES,applySettings,registerWorld,townDuration} from './world-settings.js';
import {STARTING_CAPITAL} from "./economy-reference.js";
import {riverEditor} from './river-editor.js';
import {drawMap} from './map-preview.js';
import {layFarmTrack} from './farm-track.js';
import {reachMetres} from './coast-layout.js';
import {MAP_HALF} from './map-size.js';
import { freshLandSeed } from "./land-layout.js";
import { prepareCamp, createWeekend, createSandbox, save, restore, beginArrival } from "./simulation.js";
import {loadVillage} from './load-village.js';
import { saveKey } from "./modes.js";
import { ECOVILLAGES, createEcovillage, ecovillageSettings, VILLAGE_MAX_REACH, VILLAGE_ORIGIN } from "./ecovillages.js";
const $ = (id) => document.getElementById(id);
let pending = null, selectedVillage = null, pendingSave = null;
import {setupRoster} from './starting-group.js';
const startingGroup=setupRoster($("starting-group"));
const reachSlider = $("setup-ocean-reach");
// Visiting a fixed village must not erase a deeper choice for fresh land.
let preferredReach = OCEAN_REACH.default, villageReach = VILLAGE_MAX_REACH;
reachSlider.min = OCEAN_REACH.min;
reachSlider.oninput = () => {
  if (selectedVillage) villageReach = reachSlider.valueAsNumber;
  else preferredReach = reachSlider.valueAsNumber;
  updatePreview();
};
const menuSaves = saveSlots();
installSaveDialog($("saved-villages"), {slots: menuSaves});
function existing(mode) {
  try {
    return loadVillage(localStorage, saveKey(mode), restore);
  } catch {
    return null;
  }
}
function enter(mode) {
  location.href = `./?mode=${mode}`;
}
const story = existing("story"),
  sandbox = existing("sandbox");
$("continue-game").hidden = !story;
$("continue-sandbox").hidden = !sandbox;
if (!story)
  document.querySelector('[data-start="story"]').classList.add("primary");
const storyProjectCount=story?.projects.filter(p=>!p.natural).length || 0;
if (story)
  $("continue-label").textContent =
    story.stage === "arrival"
      ? "Choose a place for your tents."
      : `${storyProjectCount} ${storyProjectCount === 1 ? "project" : "projects"} · ${brl(story.money)} shared savings`;
$("continue-game").onclick = () => enter("story");
$("continue-sandbox").onclick = () => enter("sandbox");
function start(mode, decision) {
  try {
    const seed = Number($("setup-seed").value);
    const settings = readSettings();
    if (!selectedVillage) registerWorld(seed,settings);
    const state = selectedVillage
      ? createEcovillage(selectedVillage,mode,settings.coast,settings.oceanReach)
      : beginArrival(layFarmTrack(applySettings(mode === "sandbox"
          ? createSandbox(seed,startingGroup(),true) : prepareCamp(createWeekend(seed,startingGroup())), settings)));
    // Keep legacy villages playable. New Story villages start by drafting their charter.
    if(mode==='story'){
      state.foundingPending=true;
      for(const lots of Object.values(ensureFoodStorage(state).lots))for(const lot of lots)lot.origin??={starting:1};
    }
    const data = save(state);
    menuSaves.start(mode, data, {decision, expected: pendingSave});
    enter(mode);
  } catch (error) {
    $("replace-save").close();
    $("setup-error").textContent = error.name === "QuotaExceededError"
      ? "Browser storage is full. Your autosave is intact. Export it from Load village before freeing space."
      : error.message || "This browser could not save your village. Allow local storage and try again.";
  }
}
document.querySelectorAll("[data-start]").forEach(
  (b) =>
    (b.onclick = () => {
      pending = b.dataset.start;
      $("setup-title").textContent = b.querySelector("strong").textContent;
      $("setup-description").textContent = b.querySelector("span").textContent;
      $("setup-details").open = false;
      $("starting-group").open = false;
      $("setup-error").textContent = "";
      $("setup-seed").value=freshLandSeed();
      resetLand();
      chooseStart(null);
      for(const key of ["savings","supplies"]) { $("setup-"+key).disabled=pending==="sandbox";disabledReason($("setup-"+key),"Sandbox provides unlimited savings and supplies, so this starting amount does not apply."); }
      $("world-setup").showModal();
      $("world-setup").scrollTop = 0;
    }),
);
$("cancel-new").onclick = () => $("replace-save").close();
$("confirm-new").onclick = () => start(pending, "replace");
$("copy-new").onclick = () => start(pending, "copy");

const labels={coast:'Map type',biome:'Brazilian biome',landscape:'Landscape',water:'Water availability',resources:'Land resources',savings:'Starting savings',supplies:'Starting supplies',town:'Town access'};
const names={ocean:'Ocean coast',inland:'Inland', 'mata-atlantica':'Mata Atlântica',cerrado:'Cerrado',caatinga:'Caatinga',gentle:'Gentle',rolling:'Rolling',rugged:'Rugged',dry:'Dry',seasonal:'Seasonal',abundant:'Abundant',sparse:'Sparse',balanced:'Balanced',rich:'Rich',tight:'Tight',modest:'Modest',comfortable:'Comfortable',essentials:'Bare essentials · 60%',camp:'Weekend camp · 100%',prepared:'Well prepared · 170%',nearby:'Nearby · 4 km',drive:'A drive away · 6 km',remote:'Remote · 18 km'};
for(const [id,b] of Object.entries(BIOMES))names[id]=b.name;
for (const [tier, amount] of Object.entries(STARTING_CAPITAL)) {
  names[tier] += ' · ' + brlWhole(amount);
}
for(const [key,values] of Object.entries(OPTIONS)){
 const field=key==='coast' ? $('map-type') : document.createElement('div');
 const label=document.createElement('label'),select=document.createElement('select');
 label.textContent=labels[key];label.htmlFor=select.id='setup-'+key;
 for(const value of values)select.add(new Option(names[value],value));
 field.append(label,select);
 if(key==='coast'){
   // Shared by fresh plots and established villages. Existing saves retain their own map.
   select.value='ocean';
   select.onchange=updatePreview;
 }else{
   select.value=DEFAULT_SETTINGS[key];
   select.onchange=()=>{$('setup-preset').value='custom';updatePreview();};
   if(key==='biome'||key==='landscape')$('map-fields').append(field);
   else $('setup-fields').insertBefore(field, $('setup-seed').parentElement);
 }
}
const sliders=['forest','slope','channel'];
const strokes=[];
let brush=1,drawing=false;
const plot=$('land-preview');
let heightmap,importId=0;
const source=$('height-source');
function clearHeight(){
  importId++;
  heightmap=undefined;
  source.value='';
  $('height-status').textContent='';
  $('clear-height').hidden=true;
  $('setup-start').disabled=false;
}
$('clear-height').onclick=()=>{clearHeight();updatePreview();};
source.onchange=async()=>{
  const file=source.files[0];
  clearHeight();
  updatePreview();
  if(!file)return;
  const id=importId;
  $('setup-start').disabled=true;
  $('height-status').textContent='Reading terrain…';
  let image;
  try{
    if(file.type!=='image/png')throw Error('PNG required');
    image=await createImageBitmap(file,{resizeWidth:MAP_HALF+1,resizeHeight:MAP_HALF+1,resizeQuality:'high'});
    if(id!==importId)return;
    const tile=document.createElement('canvas');
    tile.width=tile.height=MAP_HALF+1;
    const ctx=tile.getContext('2d');
    ctx.drawImage(image,0,0);
    const {data}=ctx.getImageData(0,0,tile.width,tile.height);
    let samples='';
    for(let i=0;i<data.length;i+=4){
      const value=Math.round((data[i]*.299+data[i+1]*.587+data[i+2]*.114)*data[i+3]/255);
      samples+=value.toString(16).padStart(2,'0');
    }
    heightmap=samples;
    $('height-status').textContent=file.name+' · 82% imported relief, 18% seeded detail';
    $('clear-height').hidden=false;
  }catch{
    if(id===importId)$('height-status').textContent='Could not read the heightmap. Choose a grayscale PNG.';
  }finally{
    image?.close();
    if(id===importId){$('setup-start').disabled=false;updatePreview();}
  }
};
function resetLand(){
  clearHeight();
  strokes.length=redo.length=0;
  $('reach-radius').value=44;
  $('radius-label').value='44 m';
  selectBrush(1);
  $('land-form').value='native';
  for(const key of sliders)$('land-'+key).value=50;
}
for(const key of sliders)$('land-'+key).oninput=updatePreview;
$('land-form').onchange=updatePreview;
$('reset-land').onclick=()=>{resetLand();updatePreview();};
const river=riverEditor($('river-guide'),$('river-meter'));
const radius=()=>$('reach-radius').valueAsNumber;
const plotSeed=()=>Number($('setup-seed').value);
const redo=[];
function guide(){
  river.draw(plotSeed(),brush,radius());
}
$('reach-radius').oninput=()=>{
  $('radius-label').value=radius()+' m';
  guide();
};
$('undo-land').onclick=()=>{if(strokes.length)redo.push(strokes.pop());updatePreview();};
$('redo-land').onclick=()=>{if(redo.length)strokes.push(redo.pop());updatePreview();};
function selectBrush(tool){
  brush=tool;
  plot.style.cursor=brush===2?'ew-resize':'crosshair';
  for(const button of document.querySelectorAll('[data-brush]'))button.setAttribute('aria-pressed',String(Number(button.dataset.brush)===brush));
  showBrushHint();
  guide();
}
for(const button of document.querySelectorAll('[data-brush]'))button.onclick=()=>selectBrush(Number(button.dataset.brush));
function position(e){
  const r=plot.getBoundingClientRect();
  return {
    x:Math.round(((e.clientX-r.left)/r.width*2-1)*MAP_HALF),
    z:Math.round(((e.clientY-r.top)/r.height*2-1)*MAP_HALF)
  };
}
function paint(e){
  const point=position(e),{x,z}=point;
  river.hover(point);
  if(!drawing){if(brush>=2){showBrushHint();guide();}return;}
  const line=strokes.at(-1),last=line.at(-1);
  if(brush>=2){
    const change=river.stroke(point,brush,radius());
    if(change&&last&&last[0]===change[0])return;
    line.length=0;
    if(change)line.push(change);
    // While dragging, redraw only the guide and channel geometry.
    // Recompute elevation, trees and shoreline once on release.
    registerWorld(plotSeed(),readSettings());
    guide();
    return;
  }else{
    if(Math.abs(x)>MAP_HALF||Math.abs(z)>MAP_HALF)return;
    if(last&&Math.hypot(x-last[0],z-last[1])<9)return;
    if(strokes.flat().length>=128)return;
    line.push([x,z,brush]);
  }
  updatePreview();
}
plot.onpointerdown=e=>{
  if(e.button||drawing||strokes.flat().length>=128)return;
  if(brush>=2&&!river.begin(position(e),plotSeed())){
    $('land-caption').textContent='Start on the river or one of its handles.';
    return;
  }
  plot.setPointerCapture(e.pointerId);
  drawing=true;strokes.push([]);paint(e);
};
plot.onpointermove=paint;
plot.onpointerup=e=>{if(drawing&&brush>=2)paint(e);};
plot.onpointercancel=()=>{if(drawing)strokes.at(-1).length=0;};
plot.onpointerleave=()=>{river.hover(null);if(brush>=2)guide();};
plot.onlostpointercapture=e=>{
  if(!drawing)return;
  drawing=false;
  river.end();
  if(!strokes.at(-1)?.length)strokes.pop();
  else redo.length=0;
  $('undo-land').disabled=!strokes.length;
  $('redo-land').disabled=!redo.length;
  if(brush>=2)updatePreview();
};
function readSettings(){
 const coast=$('setup-coast').value;
 if(selectedVillage)return ecovillageSettings(selectedVillage,coast,villageReach);
 const settings=Object.fromEntries(Object.keys(OPTIONS).map(key=>[key,$('setup-'+key).value]));
 for(const key of sliders){
   settings[key]=$('land-'+key).valueAsNumber;
   $(key+'-value').value=Math.round(key==='channel'?40+1.2*settings[key]:settings[key]*2)+'%';
 }
 $('undo-land').disabled=!strokes.length;
 $('redo-land').disabled=!redo.length;
 return {...settings,...(heightmap?{heightmap}:{}),oceanReach:preferredReach,form:$('land-form').value,sculpt:strokes.flat()};
}
const coastHint='Fish from a pier, collect shellfish at low tide or harness the current for power.';
function showBrushHint(){
 $('land-caption').textContent=strokes.flat().length>=128?'Brush limit reached. Undo to keep shaping.':
   brush===2?'Drag the river sideways. Gold lines show the affected banks.':
   brush===3?'Click to widen by 8 m or drag sideways to size the pool.':
   brush===4?'Click to narrow by 8 m or drag sideways for finer control.':
   brush===5?'Click the river to restore its original course and width here.':
   'Drag to shape hills. Banks and beaches stay level.';
}
function drawLandPreview(seed,settings){
 const canvas=$(selectedVillage?'village-preview':'land-preview');
 const coastal=settings.coast==='ocean';
 canvas.setAttribute('aria-label',coastal?
   (selectedVillage?.name || 'Terrain')+' and river with '+settings.oceanReach+'% ocean reach':'Inland terrain and river');
 showBrushHint();
 drawMap(canvas,seed,settings,selectedVillage,selectedVillage?VILLAGE_ORIGIN:{x:32,z:32});
 if(!selectedVillage)guide();
}
function updatePreview(){
 const seed=selectedVillage?.seed ?? Number($('setup-seed').value), settings=readSettings();
 const coastal=settings.coast==='ocean', reach=settings.oceanReach;
 $('reach-control').hidden=!coastal;
 reachSlider.max=selectedVillage?VILLAGE_MAX_REACH:OCEAN_REACH.max;
 reachSlider.value=reach;
 $('ocean-reach-value').value=reach+'% · '+reachMetres(reach)+' m';
 reachSlider.setAttribute('aria-valuetext',reach+' percent, '+reachMetres(reach)+' metres');
 $('reach-hint').textContent='Measured from the southern edge of the plot. Maximum '+reachSlider.max+'%.';
 $('village-preview').hidden=!coastal;
 if(!Number.isInteger(seed)||seed<1||seed>4294967295)return;
 registerWorld(seed,settings);
 if(!selectedVillage || coastal)drawLandPreview(seed,settings);
 if(selectedVillage)return updateVillageTerms();
 const land = `${names[settings.biome]} · ${names[settings.landscape]} terrain · ${settings.water === 'dry' ? 'Scarce' : names[settings.water]} water · ${names[settings.resources]} resources`;
 const travel = `Town trips take about ${Math.round(townDuration(settings.town)*.45)} game minutes, plus walking and parking.`;
 const supplies = {essentials:'basic supplies', camp:'weekend camp supplies', prepared:'extra supplies'};
 const budget = pending==='sandbox' ? 'Money and supplies are unlimited.' :
   `Start with ${brlWhole(STARTING_CAPITAL[settings.savings])} and ${supplies[settings.supplies]}.`;
 $('setup-summary').textContent = land + '\n' + budget + ' ' + travel;
}
$('setup-preset').onchange = () => {
  const key = $('setup-preset').value;
  if (key === 'custom') {
    $('setup-details').open = true;
    return;
  }
  resetLand();
  const preset = key === 'balanced' ? DEFAULT_SETTINGS : PRESETS[key];
  for (const [field,value] of Object.entries(preset)) {
    // Map type and ocean reach belong to both kinds of start.
    if (field !== 'coast' && field !== 'oceanReach') $('setup-' + field).value = value;
  }
  updatePreview();
};
$('setup-seed').oninput=updatePreview;
$('reroll-land').onclick=()=>{strokes.length=redo.length=0;$('setup-seed').value=freshLandSeed();updatePreview();};
$('setup-back').onclick=()=>$('world-setup').close();
$('setup-start').onclick = () => {
  if (!selectedVillage && !$('setup-seed').checkValidity()) {
    $('setup-details').open = true;
    $('setup-seed').reportValidity();
    return;
  }
  let old;
  try { old = menuSaves.current(pending); }
  catch {
    $('setup-error').textContent = 'This browser blocked local storage. Allow storage before starting a new village.';
    return;
  }
  pendingSave = old?.data ?? null;
  if (!old) return start(pending);
  const label = pending === 'sandbox' ? 'Sandbox' : 'Story';
  $('replace-copy').textContent = old.protectedSave
    ? `This replaces your ${label} autosave. “${old.name}” stays in Named villages. The other mode is unchanged.`
    : `This replaces your unnamed ${label} autosave. Save a copy first to keep it. Named villages and the other mode are unchanged.`;
  $('copy-new').hidden = !!old.protectedSave;
  $('replace-save').showModal();
};

if (query.has('load-error')) $('menu-status').textContent =
  'Your save could not load. Open Load village to export it or check for a recovery copy.';

installDisabledInfo();
renderDevTools(document.getElementById('dev-tools'));
// Start with the most likely choice focused so the menu works from the first key press.
document.querySelector('.menu-actions .primary:not([hidden])')?.focus();

function chooseStart(village) {
  selectedVillage = village;
  $("starting-group").hidden=!!village;
  $("fresh-land").setAttribute("aria-pressed", !village);
  $("established").setAttribute("aria-pressed", !!village);
  document.querySelector(".setup-layout").hidden = !!village;
  $("villages").hidden = !village;
  $("setup-start").textContent = village ? "Start in " + village.name : "Start village";
  if (!village) return updatePreview();
  $("village-photo").src = "./ecovillages/" + village.id + ".jpg";
  $("village-name").textContent = village.name;
  $("village-description").textContent = village.description;
  updatePreview();
}
function updateVillageTerms(){
  $("village-terms").textContent = "Five friends share a solar grid and a community kitchen. " +
    (pending === "sandbox" ? "Sandbox keeps unlimited supplies and money." :
     "Two work in town on weekdays, and cultivated fields supply the kitchen.") +
    ($("setup-coast").value === "ocean" ?
      " Ocean reach is limited to "+VILLAGE_MAX_REACH+"% to keep the waterfront dry. "+coastHint : "");
}
$("fresh-land").onclick = () => chooseStart(null);
$("established").onclick = () => chooseStart(selectedVillage || ECOVILLAGES[0]);
showStudy(query.get("menu"), ECOVILLAGES, chooseStart);
// Every button works from here on. Answer the one pressed while this file was still loading.
const early = window.earlyMenuPress;
if (early) {
  document.removeEventListener("click", early.note);
  if (early.button) {
    if ($("menu-status").textContent === "Opening…") $("menu-status").textContent = "";
    early.button.click();
  }
}
