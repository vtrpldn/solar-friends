import {fauna,speciesFor} from './fauna.js';
import {settingsFor} from './world-settings.js';

// The hourly surveys find signs of animals. A page of the Naturalist's Journal is only finished by
// the player: watch the animal while it is here, then answer its field question. It records what
// the player has learned and nothing more. No goods, money or bonuses come from it.
const study=s=>s.fieldStudy??={version:1,watched:{},answers:{}};
export const watched=(s,id)=>s.fieldStudy?.watched[id]!==undefined;
export const answer=(s,id)=>s.fieldStudy?.answers[id];
export const pageDone=(s,id)=>watched(s,id)&&answer(s,id)===true;
export const pagesDone=s=>Object.keys(s.fieldStudy?.watched||{}).filter(id=>pageDone(s,id)).length;

// Only an animal on the land this hour can be watched. Returns true the first time.
export function confirmSighting(s,id){
  if(!s.nature?.visits.some(v=>v.id===id)||watched(s,id))return false;
  study(s).watched[id]=s.nature.slot;
  return true;
}
// A right answer stays. A wrong one is kept too, and can be thought over again.
export function recordAnswer(s,id,right){
  if(!Object.hasOwn(fauna,id)||answer(s,id)===true)return false;
  study(s).answers[id]=!!right;
  return true;
}
export function studyText(s){
  const world=settingsFor(s.landSeed),total=speciesFor(world.biome,world.coast).length;
  return `${pagesDone(s)} of ${total} pages finished. Watch an animal while it is here and answer its field question to finish its page.`;
}
export function validStudy(s){
  const f=s.fieldStudy;if(f===undefined)return true;
  const map=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  return map(f)&&f.version===1&&map(f.watched)&&map(f.answers)&&
    Object.entries(f.watched).every(([id,slot])=>Object.hasOwn(fauna,id)&&Number.isSafeInteger(slot)&&slot>=0)&&
    Object.entries(f.answers).every(([id,right])=>Object.hasOwn(fauna,id)&&typeof right==='boolean');
}
