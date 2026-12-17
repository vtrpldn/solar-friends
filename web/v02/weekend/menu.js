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
import {elevationVertex} from './elevation.js';
import {riverCenter,riverWidth} from './river-layout.js';
import {shoreZ,reachMetres} from './coast-layout.js';
import {MAP_HALF} from './map-size.js';
import { freshLandSeed } from "./land-layout.js";
import { createWeekend, createSandbox, save, restore, beginArrival } from "./simulation.js";
import { saveKey } from "./modes.js";
import { ECOVILLAGES, createEcovillage, ecovillageSettings, VILLAGE_MAX_REACH, VILLAGE_ORIGIN } from "./ecovillages.js";
const $ = (id) => document.getElementById(id);
let pending = null, selectedVillage = null, pendingSave = null;
const reachSlider = $("setup-ocean-reach");
// Visiting a fixed village must not erase a deeper choice for fresh land.
let preferredReach = OCEAN_REACH.default;
reachSlider.min = OCEAN_REACH.min;
reachSlider.oninput = () => {
  preferredReach = reachSlider.valueAsNumber;
  updatePreview();
};
const menuSaves = saveSlots();
installSaveDialog($("saved-villages"), {slots: menuSaves});
function existing(mode) {
  try {
    return restore(localStorage.getItem(saveKey(mode)));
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
      : beginArrival(applySettings(mode === "sandbox"
          ? createSandbox(seed) : createWeekend(seed), settings));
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
      $("setup-error").textContent = "";
      $("setup-seed").value=freshLandSeed();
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
   $('setup-fields').insertBefore(field, $('setup-seed').parentElement);
 }
}
function readSettings(){
 const coast=$('setup-coast').value;
 if(selectedVillage)return ecovillageSettings(selectedVillage,coast,preferredReach);
 const settings=Object.fromEntries(Object.keys(OPTIONS).map(key=>[key,$('setup-'+key).value]));
 return {...settings,oceanReach:preferredReach};
}
const coastHint='Fish from a pier, collect shellfish at low tide or harness the current for power.';
function drawLandPreview(seed,settings){
 const canvas=$(selectedVillage?'village-preview':'land-preview'),ctx=canvas.getContext('2d'),size=canvas.width;
 const coastal=settings.coast==='ocean', scale=size/(2*MAP_HALF);
 canvas.setAttribute('aria-label',coastal?
   (selectedVillage?.name || 'Terrain')+' and river with '+settings.oceanReach+'% ocean reach':'Inland terrain and river');
 $('land-caption').textContent=coastal?coastHint:'Top-down land preview · darker ground is higher';
 // Work in world metres, like the terrain and the river geometry.
 ctx.save();
 ctx.translate(size/2,size/2);
 ctx.scale(scale,scale);
 ctx.fillStyle=BIOMES[settings.biome].colors[0];
 ctx.fillRect(-MAP_HALF,-MAP_HALF,2*MAP_HALF,2*MAP_HALF);
 const step=4/scale, pads=[];
 for(let x=-MAP_HALF;x<MAP_HALF;x+=step)for(let z=-MAP_HALF;z<MAP_HALF;z+=step){
   ctx.fillStyle=`rgba(40,60,20,${Math.min(.55,elevationVertex(x,z,seed,pads)/20)})`;
   ctx.fillRect(x,z,step,step);
 }
 // Draw beach before river and water after it so the mouth opens onto the sea.
 const band=(offset,color)=>{
   ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(-MAP_HALF,MAP_HALF);
   for(let x=-MAP_HALF;x<=MAP_HALF;x+=2)ctx.lineTo(x,shoreZ(x,seed)+offset);
   ctx.lineTo(MAP_HALF,MAP_HALF);ctx.fill();
 };
 if(coastal)band(-8,'#eed298');
 ctx.fillStyle='#45999d';ctx.beginPath();
 for(let z=-MAP_HALF;z<=MAP_HALF;z++)ctx.lineTo(riverCenter(z,seed)-riverWidth(z,seed),z);
 for(let z=MAP_HALF;z>=-MAP_HALF;z--)ctx.lineTo(riverCenter(z,seed)+riverWidth(z,seed),z);
 ctx.fill();
 if(coastal){
   band(0,'#e0f5da');
   band(1.5,'#79cec1');
   band(7,'#46abae');
   band(18,'#297e97');
 }
 ctx.restore();
 const center=selectedVillage?VILLAGE_ORIGIN:{x:32,z:32};
 ctx.fillStyle='#fff4d7';ctx.strokeStyle='#3e5734';ctx.lineWidth=1.5;
 ctx.beginPath();ctx.arc(size/2+(center.x-32)*2*scale,size/2+(center.z-32)*2*scale,5,0,Math.PI*2);
 ctx.fill();ctx.stroke();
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
 const land = `${names[settings.biome]} · ${names[settings.landscape]} terrain · ${names[settings.water]} water · ${names[settings.resources]} resources`;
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
  const preset = key === 'balanced' ? DEFAULT_SETTINGS : PRESETS[key];
  for (const [field,value] of Object.entries(preset)) {
    // Map type and ocean reach belong to both kinds of start.
    if (field !== 'coast' && field !== 'oceanReach') $('setup-' + field).value = value;
  }
  updatePreview();
};
$('setup-seed').oninput=updatePreview;
$('reroll-land').onclick=()=>{$('setup-seed').value=freshLandSeed();updatePreview();};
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
  $("fresh-land").setAttribute("aria-pressed", !village);
  $("established").setAttribute("aria-pressed", !!village);
  document.querySelector(".setup-layout").hidden = !!village;
  $("villages").hidden = !village;
  $("setup-start").textContent = village ? "Start in " + village.name : "Start village";
  if (!village) return updatePreview();
  for (const button of $("village-list").children) {
    button.setAttribute("aria-pressed", button.dataset.village === village.id);
  }
  $("village-photo").src = "./ecovillages/" + village.id + ".jpg";
  $("village-name").textContent = village.name;
  $("village-description").textContent = village.description;
  updatePreview();
}
function updateVillageTerms(){
  $("village-terms").textContent = "Five residents • Solar power • River irrigation • Wastewater treatment • Community kitchens. " +
    (pending === "sandbox" ? "Sandbox keeps unlimited supplies and money." :
     "Two friends work in town on weekdays to cover village costs.") +
    ($("setup-coast").value === "ocean" ?
      " Ocean reach is limited to "+VILLAGE_MAX_REACH+"% to keep the fields dry. "+coastHint : "");
}
$("fresh-land").onclick = () => chooseStart(null);
$("established").onclick = () => chooseStart(selectedVillage || ECOVILLAGES[0]);
for (const village of ECOVILLAGES) {
  const button = document.createElement("button");
  button.dataset.village = village.id;
  button.textContent = village.name;
  const biome = document.createElement("small");
  biome.textContent = BIOMES[village.biome].name;
  button.append(biome);
  button.onclick = () => chooseStart(village);
  $("village-list").append(button);
}

showStudy(query.get("menu"), ECOVILLAGES, chooseStart);
