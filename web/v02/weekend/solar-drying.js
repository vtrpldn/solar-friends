import {DAY,HOUR,rainfallRate,solarFactor,weatherAt} from './weather.js';

// A covered passive dryer. Sliced fruit takes about 8 hours of strong sun (banana) to 11 (mango),
// so a load needs around two bright days. Recipe sizes are gameplay estimates. Sources: docs/economy-biology.md. The village measures dried food in provision portions.
export const DRYING = {
  dry_produce: {name:'Dry ingredients', input:{food:6}, sunHours:10},
  dry_corn: {name:'Dry sweet corn', input:{corn:6}, sunHours:10},
};
export const DRYER_RECIPES = Object.fromEntries(Object.entries(DRYING).map(([id,{name,input}])=>
  [id,{kind:'solar-dryer',name,input,output:{meals:4,scraps:1},work:45,preservedDays:{meals:10}}]));
export const DRYER_CYCLES = Object.fromEntries(Object.entries(DRYING).map(([id,{sunHours}])=>
  [id,{days:sunHours/24,window:Infinity,seasonal:false}]));

export function dryingRate(s) {
  if(rainfallRate(s)>.05)return 0;
  const hour=(s.time/HOUR+9)%24;
  if(hour<=6 || hour>=18)return 0;
  return Math.sin((hour-6)*Math.PI/12)*solarFactor(s);
}
export function dryingConditions(s) {
  const rate=dryingRate(s);
  if(rate>0)return `Drying at ${Math.max(1,Math.round(rate*100))}% of peak sun`;
  return rainfallRate(s)>.05?'Paused for rain':'Waiting for daylight';
}
export function dryingStatus(s,op) {
  return `${dryingConditions(s)} · ${(op.growthRemaining/HOUR).toFixed(1)} sun hours left`;
}
// The time-skip planner samples the same deterministic hourly weather. It
// must not promise overnight completion or predict use after ingredients spoil.
export function dryingEta(s,op) {
  let left=op.growthRemaining;
  const expiry=Math.min(...Object.values(op.foodInput||{}).flat().map(l=>l.expires),s.time+3*DAY);
  for(let time=s.time;time<expiry;){
    const dt=Math.min(HOUR/4,expiry-time);
    const mid=time+dt/2;
    const rate=dryingRate({time:mid,weather:weatherAt(s,mid)});
    if(rate && left<=dt*rate)return time+left/rate;
    left-=dt*rate;
    time+=dt;
  }
  return Infinity;
}
