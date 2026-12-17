import { brl } from "./money.js";
import {foodReserve} from './food-storage.js';
import {batteryReserve, drinkingLitres} from './basic-needs.js';
import {ensureHydrology} from './hydrology.js';
import {nodeIndex} from './wild-land.js';
import {HOUR} from './weather.js';
// A fresh, paused village may not have simulated its first water step yet.
// Read the initial levels without adding any fields to the saved village.
export const watershedLevels = s => s.hydrology ?? ensureHydrology({time:s.time ?? 0, worldSettings:s.worldSettings});

export function resourceSnapshot(s) {
  const nodes = s.infrastructure?.nodes ? nodeIndex(s.infrastructure).live : [];
  const {groundwater, river} = watershedLevels(s);
  return {
    money:s.money, wood:s.wood, meals:foodReserve(s),
    power:batteryReserve(s,nodes).available,
    water:drinkingLitres(s,nodes), groundwater, river,
  };
}
// Observed stock change, not a forecast. Keep one sample before the window
// boundary so an irregular UI update can interpolate the baseline accurately.
export function createResourceTrends(){
 let samples=[];
 return (time,values)=>{
  if(samples.length&&time<samples.at(-1).time)samples=[];
  if(!samples.length||time>samples.at(-1).time)samples.push({time,values:{...values}});
  else if(samples.length>1)samples.at(-1).values={...values};
  const cutoff=time-HOUR;
  while(samples.length>2&&samples[1].time<=cutoff)samples.shift();
  const first=samples[0],second=samples[1];
  const start=Math.max(first.time,cutoff),elapsed=time-start;
  if(elapsed<HOUR/12)return null;
  const fraction=second&&first.time<start?(start-first.time)/(second.time-first.time):0;
  return Object.fromEntries(Object.entries(values).map(([key,value])=>{
   const baseline=first.values[key]+(second?(second.values[key]-first.values[key])*fraction:0);
   return [key,(value-baseline)*HOUR/elapsed];
  }));
 };
}
export function formatTrend(value,money=false,unit=""){
 if(value===null)return '— /h';
 const rounded=Math.round(value*10)/10;
 const sign=rounded>0?"+":rounded<0?"−":"";
 return money?`${sign}${brl(Math.abs(rounded))}/h`:`${sign}${Math.abs(rounded).toLocaleString("en-US",{maximumFractionDigits:1})}${unit}/h`;
}
