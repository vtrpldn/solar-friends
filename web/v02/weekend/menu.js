import { brl, brlWhole } from "./money.js";
import "./keyboard-focus.js";
import {renderDevTools} from './dev-tools.js';
import { disabledReason, installDisabledInfo } from './disabled-info.js';
import {saveSlots} from "./save-slots.js";
import {installSaveDialog} from "./save-dialog.js";
import {DEFAULT_SETTINGS,OPTIONS,PRESETS,BIOMES,applySettings,registerWorld,townDuration} from './world-settings.js';
import {STARTING_CAPITAL} from "./economy-reference.js";
import {elevationVertex} from './elevation.js';
import {riverCenter,riverWidth} from './river-layout.js';
import { freshLandSeed } from "./land-layout.js";
import { createWeekend, createSandbox, save, restore, beginArrival } from "./simulation.js";
import { saveKey } from "./modes.js";
import { ECOVILLAGES, createEcovillage } from "./ecovillages.js";
const $ = (id) => document.getElementById(id);
let pending = null;
installSaveDialog($("saved-villages"));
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
function start(mode) {
  try {
    const seed = Number($("setup-seed").value);
    const state = selectedVillage
      ? createEcovillage(selectedVillage, mode)
      : beginArrival(applySettings(mode === "sandbox"
          ? createSandbox(seed) : createWeekend(seed), readSettings()));
    const data = save(state);
    saveSlots(localStorage).detach(mode);
    localStorage.setItem(saveKey(mode), data);
    enter(mode);
  } catch {
    $("replace-save").close();
    $("setup-error").textContent =
      "This browser could not save your village. Allow local storage and try again.";
  }
}
document.querySelectorAll("[data-start]").forEach(
  (b) =>
    (b.onclick = () => {
      pending = b.dataset.start;
      $("setup-error").textContent = "";
      chooseStart(null);
      for(const key of ["savings","supplies"]) { $("setup-"+key).disabled=pending==="sandbox";disabledReason($("setup-"+key),"Sandbox provides unlimited savings and supplies, so this starting amount does not apply."); }
      $("setup-seed").value=freshLandSeed();
      $("world-setup").showModal();updatePreview();
    }),
);
$("cancel-new").onclick = () => $("replace-save").close();
$("confirm-new").onclick = () => start(pending);

const labels={biome:'Brazilian biome',landscape:'Landscape',water:'Water availability',resources:'Land resources',savings:'Starting savings',supplies:'Starting supplies',town:'Town access'};
const names={'mata-atlantica':'Mata Atlântica',cerrado:'Cerrado',caatinga:'Caatinga',gentle:'Gentle',rolling:'Rolling',rugged:'Rugged',dry:'Dry',seasonal:'Seasonal',abundant:'Abundant',sparse:'Sparse',balanced:'Balanced',rich:'Rich',tight:'Tight',modest:'Modest',comfortable:'Comfortable',essentials:'Bare essentials · 60%',camp:'Weekend camp · 100%',prepared:'Well prepared · 170%',nearby:'Nearby · 4 km',drive:'A drive away · 6 km',remote:'Remote · 18 km'};
for (const [tier, amount] of Object.entries(STARTING_CAPITAL)) {
  names[tier] += ' · ' + brlWhole(amount);
}
for(const [key,values] of Object.entries(OPTIONS)){
 const field=document.createElement('div'),label=document.createElement('label');label.textContent=labels[key];label.htmlFor='setup-'+key;const select=document.createElement('select');select.id='setup-'+key;
 for(const value of values){const option=document.createElement('option');option.value=value;option.textContent=names[value];select.append(option);}
 select.value=DEFAULT_SETTINGS[key];select.onchange=()=>{$('setup-preset').value='custom';updatePreview();};field.append(label,select);$('setup-fields').append(field);
}
function readSettings(){return Object.fromEntries(Object.keys(OPTIONS).map(key=>[key,$('setup-'+key).value]));}
function updatePreview(){
 const seed=Number($('setup-seed').value),settings=readSettings();if(!Number.isInteger(seed)||seed<1||seed>4294967295)return;
 registerWorld(seed,settings);const canvas=$('land-preview'),ctx=canvas.getContext('2d'),palette=BIOMES[settings.biome].colors;
 for(let px=0;px<400;px+=4)for(let py=0;py<400;py+=4){const x=px/400*256-128,z=py/400*256-128,h=elevationVertex(x,z,seed);
 ctx.fillStyle=palette[0];ctx.fillRect(px,py,4,4);ctx.fillStyle=`rgba(40,60,20,${Math.min(.55,h/20)})`;ctx.fillRect(px,py,4,4);
 if(Math.abs(x-riverCenter(z,seed))<riverWidth(z,seed)+2){ctx.fillStyle='#69aaa0';ctx.fillRect(px,py,4,4);}}
 ctx.fillStyle='#fff4d7';ctx.beginPath();ctx.arc(200,200,5,0,Math.PI*2);ctx.fill();
 $('setup-summary').textContent=pending==='sandbox'?'Sandbox keeps unlimited supplies and money. Landscape, biome, water and resources still shape the plot.':`${names[settings.savings]} · ${names[settings.supplies]} · ${Math.round(townDuration(settings.town)*.45)} game-minute town trip, plus loading and walking.`;
}
$('setup-preset').onchange=()=>{const preset=PRESETS[$('setup-preset').value];if(preset)for(const [key,value] of Object.entries(preset))$('setup-'+key).value=value;updatePreview();};
$('setup-seed').oninput=updatePreview;
$('reroll-land').onclick=()=>{$('setup-seed').value=freshLandSeed();updatePreview();};
$('setup-back').onclick=()=>$('world-setup').close();
$('setup-start').onclick=()=>{
 if(!selectedVillage&&!$('setup-seed').checkValidity()){ $('setup-seed').reportValidity();return; }
 if(existing(pending)){$('replace-copy').textContent=`This replaces your current ${pending} autosave. Named villages and the other mode are kept.`;$('replace-save').showModal();}
 else start(pending);
};

if(new URLSearchParams(location.search).has('load-error')) $('menu-status').textContent='Your village could not be loaded. Its save has been preserved. Open Load village to export it or try the previous save; no fresh village has overwritten it.';

installDisabledInfo();
renderDevTools(document.getElementById('dev-tools'));
// Start with the most likely choice focused so the menu works from the first key press.
document.querySelector('.menu-actions .primary:not([hidden])')?.focus();

let selectedVillage = null;
function chooseStart(village) {
  selectedVillage = village;
  $("fresh-land").setAttribute("aria-pressed", !village);
  $("established").setAttribute("aria-pressed", !!village);
  document.querySelector(".setup-layout").hidden = !!village;
  $("villages").hidden = !village;
  $("setup-start").textContent = village ? "Start in " + village.name : "Start village";
  if (!village) return;
  for (const button of $("village-list").children) {
    button.setAttribute("aria-pressed", button.dataset.village === village.id);
  }
  $("village-photo").src = "./ecovillages/" + village.id + ".jpg";
  $("village-name").textContent = village.name;
  $("village-description").textContent = village.description;
  $("village-terms").textContent = "Five residents • Solar power • River irrigation • Wastewater treatment • Community kitchens. " +
    (pending === "sandbox" ? "Sandbox keeps unlimited supplies and money." :
     "Two friends work in town on weekdays to cover village costs.");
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
