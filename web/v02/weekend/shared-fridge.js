// A fridge anyone may eat from. The careful ones put their name on a portion for tomorrow; whoever
// eats it because nothing else was ready owes them a word. docs/village-life.md#community-fridge
import {countPortions} from './food-storage.js';
import {profileFor} from './resident-personality.js';
import {tookPlate} from './friction.js';
import {DAY} from './weather.js';

export const FRIDGE='shared-fridge';
export const LABEL_DAYS=2;
const CAREFUL=['Organized','Exacting','Precise','Private','Protective','Meticulous','Methodical'];
export const isFridge=def=>def?.kind===FRIDGE;
export const labelsPortions=r=>profileFor(r).traits.some(t=>CAREFUL.includes(t));
export const labelsOn=(s,p)=>(p.labels||[]).filter(l=>l.until>s.time&&s.people.some(r=>r.id===l.by)).slice(0,countPortions(p.stores||{}));
/** Portions this person can take without eating someone's labelled one. */
export const freePortions=(s,p,r)=>countPortions(p.stores||{})-labelsOn(s,p).filter(l=>l.by!==r.id).length;

/** Called just after someone ate from the fridge. */
export function ateFromFridge(s,p,r,say){
 if(s.mode==='sandbox'||p.key!==FRIDGE)return;
 const left=countPortions(p.stores||{}),labels=(p.labels||[]).filter(l=>l.until>s.time&&s.people.some(o=>o.id===l.by));
 const own=labels.findIndex(l=>l.by===r.id);
 if(own>=0)labels.splice(own,1);
 else if(labels.length>left){
  const [{by}]=labels.splice(0,1);
  tookPlate(s,r,s.people.find(o=>o.id===by),say);
 }
 if(labelsPortions(r)&&own<0&&left>labels.length)labels.push({by:r.id,until:s.time+LABEL_DAYS*DAY});
 p.labels=labels.slice(0,left);
}
export const validLabels=p=>p.labels===undefined||p.key===FRIDGE&&Array.isArray(p.labels)&&p.labels.length<=40&&
 p.labels.every(l=>typeof l?.by==='string'&&Number.isFinite(l.until)&&l.until>=0);
