import {fishingLane} from './sea-lane.js';
import {outOf} from './amounts.js';
// The inlet is shared by every pier. Store only the last catch, then
// integrate recovery on demand so pause, fast-forward and reload agree.
import {DAY,HOUR} from './weather.js';
import {seaIntake, shoreZ, isCoastal, tideAt, TIDE_PERIOD} from './coast-layout.js';
import {riverBankAt} from './river-layout.js';
import {settingsFor} from './world-settings.js';
import {fishRecovery} from './nature-benefits.js';

export function isTidalGenerator(s,p){
  return (p.kind==='hydro'||p.key==='hydro') && seaIntake(p.x+1,p.z+1,s.landSeed) &&
    !riverBankAt(p.x+1,p.z+1,8,s.landSeed);
}
export function tidalPower(time) {
  // Current peaks halfway between high and low water, then reverses.
  const level=tideAt(time).level;
  return 1.2*4*level*(1-level);
}

export function pierRow(x,seed){
  return Math.floor(32+shoreZ((x+1-32)*2,seed)/2)-2;
}
export function pierSiteError(s,x,z,rotation){
  if(!isCoastal(s.landSeed))return 'Fishing piers need an ocean coast.';
  if(rotation || z!==pierRow(x,s.landSeed))return 'Place the pier along the waterline, facing the ocean.';
  if(riverBankAt(x+1,z+2.5,8,s.landSeed))return 'Leave the river mouth clear. Move along the beach.';
  if(s.projects.some(p=>p.key==='wild-shellfish' && Math.abs(p.x+.5-x-1)<3))
    return 'Leave room for the shellfish bed and its shore access.';
  if(!fishingLane(s,{x,z}))return 'Leave enough open water to launch the canoe. Move along the beach.';
  return '';
}
export function onPier(s,x,z,defs,sites=s.projects) {
  return sites.some(p=>p.key==='fishing-pier' && p.work>=defs[p.key].work &&
    Math.abs(x-p.x-1)<.5 && z>=p.z && z<=p.z+4);
}

// Catches and hours follow small canoes on Brazil's northeast coast: a few kilos an
// hour, nets down for up to two hours. Whole fish keep a day without ice.
export const FISHING={
  line_fish:{name:'Line fishing',kind:'fishing-pier',input:{},output:{food:2},keepDays:{food:1},work:220},
  tide_net:{name:'High-tide net',kind:'fishing-pier',input:{},output:{food:5},keepDays:{food:1},work:240},
};
// The opening and closing times are the crossings of the same sinusoidal
// water level used for the beach, including partial windows after a reload.
const netLevel=.76;
const netStart=Math.acos(1-2*netLevel)*TIDE_PERIOD/(2*Math.PI);
const netEnd=TIDE_PERIOD-netStart;
// At the exact crossings, modulo and the water-level cosine can round
// in opposite directions. Use the same inclusive phase for work and text.
function netPhase(time){
  const t=time%TIDE_PERIOD, tolerance=4*Number.EPSILON*Math.max(time,TIDE_PERIOD);
  if(Math.abs(t-netStart)<=tolerance)return netStart;
  if(Math.abs(t-netEnd)<=tolerance)return netEnd;
  return t;
}
const insideNetWindow=t=>t>=netStart && t<=netEnd;
export const netOpen=time=>insideNetWindow(netPhase(time));
// Seconds until the next high tide a net can work, or 0 during one.
export function netOpensIn(time){
  const t=netPhase(time);
  return insideNetWindow(t)?0:t<netStart?netStart-t:netStart+TIDE_PERIOD-t;
}
export function netWindow(time){
  const t=netPhase(time), open=insideNetWindow(t);
  const end=open?netEnd:t<netStart?netStart:netStart+TIDE_PERIOD;
  const minutes=Math.ceil((end-t)*60/HOUR);
  return 'Net fishing '+(open?'closes':'opens')+' in '+Math.floor(minutes/60)+'h '+minutes%60+'m';
}
export const fishingAction=(id,time)=>id==='tide_net'
  ? netOpen(time)?'Haul net · 5 kg':'Queue for high tide' : 'Line fish · 2 kg';
export const isFishing=id=>Object.hasOwn(FISHING,id);
// Coastal fisheries sustain about 5.8 t per km² a year: some 1.5 kg a day from the
// 250 m of sea around a pier. A fished-out inlet takes over three weeks to refill.
const STOCK_DAYS=24;
export function fishStock(s){
  const reach=settingsFor(s.landSeed).oceanReach;
  const capacity=10+Math.floor(reach*.8), daily=capacity/STOCK_DAYS*fishRecovery(s);
  const stock=s.fishery ? Math.min(capacity,s.fishery.kg+daily*(s.time-s.fishery.at)/DAY) : capacity;
  let reserved=0;
  for(const op of s.operations||[])if(!op.done && op.phase!=='return' && isFishing(op.recipe))
    reserved+=FISHING[op.recipe].output.food;
  return {capacity,daily,stock,reserved,available:Math.max(0,stock-reserved)};
}
// The recovery rate follows the river. Bank what has grown at the old rate before it changes.
export function settleFishery(s,rate){
  if(!s.fishery||fishRecovery(s)===rate)return;
  const {capacity}=fishStock(s);
  s.fishery={kg:Math.min(capacity,s.fishery.kg+capacity/STOCK_DAYS*rate*(s.time-s.fishery.at)/DAY),at:s.time};
}
export function fishBlocker(s,id){
  const {available,daily}=fishStock(s);
  const missing=FISHING[id].output.food-available;
  return missing>0 ? 'Let the fish recover for '+Math.ceil(missing/daily*24)+' game hours before this catch.' : '';
}
export function fishSummary(s,{stock,capacity,daily,reserved}=fishStock(s)){
  return `${outOf(stock,capacity,'kg')}${reserved?' · '+reserved+' kg reserved':''} · ${stock<capacity?`+${daily.toFixed(1)} kg/day`:'fully recovered'}`;
}
export function landCatch(s,id){
  const {stock}=fishStock(s);
  s.fishery={kg:Math.max(0,stock-FISHING[id].output.food),at:s.time};
}
export function validFishery(s){
  const f=s.fishery;
  return f===undefined || !!f && isCoastal(s.landSeed) && Number.isFinite(f.at) && f.at>=0 && f.at<=s.time &&
    Number.isFinite(f.kg) && f.kg>=0 && f.kg<=fishStock(s).capacity;
}
