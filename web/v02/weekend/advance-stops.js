// Reads the village's own alerts for Advance days, so a skip stops for the
// same problems the bell reports. Presentation only: it never changes the save.
import {farmIssues} from './farm-alerts.js';
import {villageAlerts} from './village-alerts.js';
import {HOUR} from './weather.js';

const VILLAGE={sanitation:a=>a.severity==='urgent',storage:a=>a.severity==='urgent',cars:()=>true};
// Tanks fill and get emptied every day or two, the slowest within about four
// hours. Only a blockage residents aren't clearing is worth stopping for.
const PATIENCE={sanitation:8*HOUR};
// One entry per affected site for the farm, so a second field drying out
// still stops an advance that began with the first one already dry.
export function readTroubles(s,wanted){
  const found={};
  if(wanted.has('crops')||wanted.has('animals')){
    const {dry,hungry}=farmIssues(s);
    found.crops=dry.filter(i=>i.urgent).map(i=>({id:i.p.id,detail:i.detail}));
    found.animals=hungry.map(i=>({id:i.p.id,detail:i.detail,delay:i.arriving?4*HOUR:0}));
  }
  if(Object.keys(VILLAGE).some(key=>wanted.has(key)))for(const a of villageAlerts(s))
    if(VILLAGE[a.id]?.(a))(found[a.id]??=[]).push({id:a.id,detail:a.detail,delay:Math.max(a.delay||0,PATIENCE[a.id]||0)});
  return found;
}
// What the recap lists as unfinished business. Someone waiting a moment for a
// free latrine, or animals that have only just arrived, are not worth a line; a full tank is.
export const recapAlerts=s=>villageAlerts(s).filter(a=>!a.brief)
  .sort((a,b)=>Number(b.severity==='urgent')-Number(a.severity==='urgent'));
