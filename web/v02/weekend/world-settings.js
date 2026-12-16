import {tripEstimate,STARTING_CAPITAL} from "./economy-reference.js";
// Percentage of the plot's north-south extent, measured from its southern edge.
export const OCEAN_REACH={min:8,max:40,default:15};
export const DEFAULT_SETTINGS={biome:'mata-atlantica',landscape:'rolling',water:'seasonal',resources:'balanced',savings:'modest',supplies:'camp',town:'drive',coast:'inland',oceanReach:OCEAN_REACH.default};
export const OPTIONS={biome:['mata-atlantica','cerrado','caatinga'],landscape:['gentle','rolling','rugged'],water:['dry','seasonal','abundant'],resources:['sparse','balanced','rich'],savings:['tight','modest','comfortable'],supplies:['essentials','camp','prepared'],town:['nearby','drive','remote'],coast:['ocean','inland']};
export const PRESETS={gentle:{landscape:'gentle',water:'abundant',resources:'rich',savings:'comfortable',supplies:'prepared',town:'nearby'},scratch:{landscape:'rolling',water:'seasonal',resources:'balanced',savings:'tight',supplies:'essentials',town:'drive'},remote:{landscape:'rugged',water:'dry',resources:'balanced',savings:'modest',supplies:'camp',town:'remote'}};
const worlds=new Map();
export const settingsFor=seed=>worlds.get(seed)||DEFAULT_SETTINGS;
// Pre-coast plots stay inland. Earlier ocean saves retain the original 38 m
// shore without having to rewrite either kind of save.
export function validSettings(value){
 if(!value)return false;
 if(Object.hasOwn(value,'oceanReach') && (!Number.isInteger(value.oceanReach) ||
    value.oceanReach<OCEAN_REACH.min || value.oceanReach>OCEAN_REACH.max))return false;
 return Object.entries(OPTIONS).every(([key,choices])=>
   (key==='coast' && !Object.hasOwn(value,key)) || choices.includes(value[key]));
}
export function registerWorld(seed,value){
 if(!validSettings(value))throw Error('Invalid world settings');
 worlds.set(seed,{...DEFAULT_SETTINGS,...value});
}
export const townDuration=setting=>tripEstimate(setting).minutes/.45;
export const richnessFactor=setting=>({sparse:.6,balanced:1,rich:1.6}[setting]||1);
export const waterFactor=setting=>({dry:.55,seasonal:1,abundant:1.5}[setting]||1);
export const BIOMES={
 'mata-atlantica':{name:'Mata Atlântica',colors:['#72a65c','#b5c464','#42865d'],trees:['jequitiba','pau_brasil','jucara','embauba'],flowering:['quaresmeira','ipe_rosa','ipe_amarelo']},
 cerrado:{name:'Cerrado',colors:['#98aa58','#d1c266','#678d50'],trees:['pequi','barbatimao','bunchgrass','campo'],flowering:['ipe_amarelo','ipe_rosa']},
 caatinga:{name:'Caatinga',colors:['#afa76a','#d7bc7c','#858a55'],trees:['umbuzeiro','jurema','mandacaru','macambira'],flowering:['catingueira','ipe_amarelo']},
};
export function applySettings(s,settings){
 s.worldSettings={...DEFAULT_SETTINGS,...settings};registerWorld(s.landSeed,s.worldSettings);
 if(s.mode==='sandbox')return s;
 s.money=STARTING_CAPITAL[settings.savings];
 const factor={essentials:.6,camp:1,prepared:1.7}[settings.supplies];
 s.wood=Math.round(s.wood*factor);
 for(const key of Object.keys(s.materials))s.materials[key]=Math.ceil(s.materials[key]*factor);
 return s;
}
