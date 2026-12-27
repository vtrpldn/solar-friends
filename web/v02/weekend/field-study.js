import {fauna,speciesFor} from './fauna.js';
import {calendar} from './weather.js';
import {settingsFor} from './world-settings.js';

// The hourly surveys find signs of animals. A page of the Naturalist's Journal is only finished by
// the player: watch the animal while it is here, then answer its field question. Finished pages
// earn native seedlings from the seed network and, with enough of them, paying visitors.
export const PAGES_PER_GIFT=3, GIFT=2, WALK_PAGES=5, WALK_DAYS=7;
const WALK_FEE=12, WALK_LIMIT=240;
const study=s=>s.fieldStudy??={version:1,watched:{},answers:{},gifts:0,walk:-1};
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
export const walkIncome=s=>Math.round(Math.min(WALK_LIMIT,WALK_FEE*pagesDone(s)*(.5+.5*(s.nature?.quality??1))));
export function studyText(s){
  const done=pagesDone(s),next=PAGES_PER_GIFT-done%PAGES_PER_GIFT;
  const world=settingsFor(s.landSeed),total=speciesFor(world.biome,world.coast).length;
  if(s.mode==='sandbox')return `${done} of ${total} pages finished.`;
  return `${done} of ${total} pages finished. ${done>=total?'':`${next} more bring ${GIFT} native tree seedlings from the seed network. `}`+
    (done>=WALK_PAGES?`Weekly nature walks bring in about R$${walkIncome(s)}. A cleaner river and more pages raise it.`:
      `At ${WALK_PAGES} pages, visitors start paying for a weekly nature walk.`);
}
// Once per survey. api: {give(id, amount), earn(amount, text), say(text)}
export function studyStep(s,api){
  const f=s.fieldStudy;
  if(!f||s.mode==='sandbox')return;
  const done=pagesDone(s),due=Math.floor(done/PAGES_PER_GIFT);
  if(due>f.gifts){
    api.give('tree_starts',GIFT*(due-f.gifts));
    f.gifts=due;
    api.say(`The seed network thanked you for your field notes with ${GIFT} native tree seedlings. Plant them where trees were cleared.`);
  }
  if(done<WALK_PAGES||s.rain)return;
  const {absoluteDay:day,hour}=calendar(s.time);
  if(hour<9||hour>=16||f.walk>=0&&day-f.walk<WALK_DAYS)return;
  f.walk=day;
  const income=walkIncome(s);
  api.earn(income,'Guided nature walk');
  api.say(`Visitors joined a nature walk and paid R$${income}, guided by your field notes.`);
}
export function validStudy(s){
  const f=s.fieldStudy;if(f===undefined)return true;
  const map=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  return map(f)&&f.version===1&&map(f.watched)&&map(f.answers)&&Number.isSafeInteger(f.gifts)&&f.gifts>=0&&Number.isSafeInteger(f.walk)&&f.walk>=-1&&
    Object.entries(f.watched).every(([id,slot])=>Object.hasOwn(fauna,id)&&Number.isSafeInteger(slot)&&slot>=0)&&
    Object.entries(f.answers).every(([id,right])=>Object.hasOwn(fauna,id)&&typeof right==='boolean');
}
