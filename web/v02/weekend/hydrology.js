import {sitesWhere} from './wild-land.js';
import {DAY,rainfallRate,calendar} from './weather.js';
import {CLIMATE_PROFILES} from './climate-profiles.js';
import {waterFactor} from './world-settings.js';
// An off-map recharge catchment represents the watershed beyond the playable land.
// All coefficients below are disclosed game assumptions, not aquifer measurements.
// Little of the rain on dry land reaches a stream or an aquifer: most of it
// evaporates first. The share that does scales with the biome's yearly rain,
// so Caatinga rivers run thin and its groundwater refills slowly.
export function watershedYield(s){
 const p=CLIMATE_PROFILES[s.worldSettings?.biome]||CLIMATE_PROFILES['mata-atlantica'];
 return Math.max(.25,Math.min(1,p.rainMm.reduce((a,b)=>a+b,0)/1500));
}
export const REFERENCE_FLOW = 8000;
const CATCHMENT_AREA = 4000;
// Monthly inflow estimate for the placement preview. Long-run rainfall
// contributes both surface runoff and water slowly returned by the aquifer.
export function monthlyRiverFlow(s, month) {
 const p=CLIMATE_PROFILES[s.worldSettings?.biome]||CLIMATE_PROFILES['mata-atlantica'];
 const scale=waterFactor(s.worldSettings?.water)*watershedYield(s);
 const season=p.rainMm[month]/Math.max(...p.rainMm);
 return {upstream:REFERENCE_FLOW*scale*(.15+.85*season),
   runoff:p.rainMm[month]*CATCHMENT_AREA*scale/(365/12)};
}
export function ensureHydrology(s){
 if(s.hydrology)return s.hydrology;
 const f=waterFactor(s.worldSettings?.water),p=CLIMATE_PROFILES[s.worldSettings?.biome]||CLIMATE_PROFILES['mata-atlantica'];
 const season=p.rainMm[calendar(s.time).month]/Math.max(...p.rainMm),capacity=120000*f;
 const land=watershedYield(s);
 const groundwater=capacity*(.35+.4*season)*(.5+.5*land),river=REFERENCE_FLOW*f*land*(.15+.85*season);
 return s.hydrology={version:1,capacity,groundwater,river,runoff:0,flowLitersPerDay:river,account:{initial:groundwater+river,rain:0,upstream:0,recharged:0,baseflow:0,groundwaterExtracted:0,riverExtracted:0,outflow:0,catchmentRain:0,captured:0,catchmentOverflow:0}};
}
export function hydrologyStep(s,dt){
 const h=ensureHydrology(s),f=waterFactor(s.worldSettings?.water),p=CLIMATE_PROFILES[s.worldSettings?.biome]||CLIMATE_PROFILES['mata-atlantica'];
 const season=p.rainMm[calendar(s.time).month]/Math.max(...p.rainMm),land=watershedYield(s);
 for(let left=dt;left>1e-8;){const step=Math.min(left,DAY/24),days=step/DAY;left-=step;
  const rain=rainfallRate(s)*24*days*CATCHMENT_AREA*land,upstream=REFERENCE_FLOW*f*land*(.15+.85*season)*days;
  h.account.rain+=rain;h.account.upstream+=upstream;h.runoff+=rain;
  const released=h.runoff*(1-Math.exp(-days/2));h.runoff-=released;
  const recharge=Math.min(h.capacity-h.groundwater,released*.6);h.groundwater+=recharge;h.account.recharged+=recharge;
  const base=h.groundwater*(1-Math.exp(-days/180));h.groundwater-=base;h.account.baseflow+=base;
  h.river+=released-recharge+base+upstream;
  const out=h.river*(1-Math.exp(-days));h.river-=out;h.account.outflow+=out;
  h.flowLitersPerDay=days?out/days:h.flowLitersPerDay;
 }
}
export function extractWater(s,source,liters){
 const h=ensureHydrology(s),n=Math.max(0,Math.min(liters,h[source]));h[source]-=n;
 h.account[source==='river'?'riverExtracted':'groundwaterExtracted']+=n;return n;
}
export function hydroFactor(s){return Math.min(1,ensureHydrology(s).flowLitersPerDay/REFERENCE_FLOW);}
// ASA's Cisterna Calçadão: a 200 m² apron fills 52 m³ in 300 mm of rain.
// https://asabrasil.org.br/projeto/p12/ · The local watering radius is game tuning.
export const CALCADAO = {area:200, capacity:52000, radius:12};
const apronYield = CALCADAO.capacity/(CALCADAO.area*300);
const roofKinds=['home','shed','warehouse','kitchen','workshop','seed-house'];
const hasRoof=def=>roofKinds.includes(def?.kind);
export function rainCatchments(s, defs, candidates = Object.values(s.infrastructure.nodes)){
 const result=new Map(),nodes=candidates.filter(n=>n.enabled&&['well','rain-barrel','calcadao'].includes(n.kind)).sort((a,b)=>a.id-b.id),claimed=new Set();
 if(!nodes.length)return result;
 const roofs=sitesWhere(s,defs,hasRoof).filter(p=>p.work>=defs[p.key].work&&hasRoof(defs[p.key]));
 for(const n of nodes){
  // An apron is a dedicated catchment. It never claims a neighbouring roof.
  if(n.kind==='calcadao'){result.set(n.id,CALCADAO.area);continue;}
  let area=n.kind==='well'?16:1;
  let roof,best=6;
  for(const p of roofs){
   if(claimed.has(p.id))continue;
   const distance=Math.hypot(p.x-n.x,p.z-n.z);
   if(distance<best||(distance===best&&(!roof||p.id<roof.id))){roof=p;best=distance;}
  }
  if(roof){claimed.add(roof.id);const size=defs[roof.key].size||[2,2];area+=size[0]*size[1]*4;}
  result.set(n.id,area);
 }
 return result;
}
export function captureRain(s,n,area,dt){
 const h=ensureHydrology(s),rain=area*rainfallRate(s)*dt/DAY*24;
 const apron=n.kind==='calcadao',slot=apron?1:0;
 const amount=Math.min(n.capacity[slot]-n.water[slot],rain*(apron?apronYield:.8)),overflow=rain-amount;
 n.water[slot]+=amount;h.runoff+=overflow;h.account.catchmentRain+=rain;h.account.captured+=amount;h.account.catchmentOverflow+=overflow;
 s.infrastructure.account.waterReceived+=amount;
}
export function hydrologyText(s){const h=ensureHydrology(s);const coast=s.worldSettings?.coast==='ocean'?`Sea pumps have produced ${Math.floor(s.infrastructure?.account.desalinated||0).toLocaleString()} L of fresh water. `:'';
 return coast+`Groundwater ${Math.round(h.groundwater).toLocaleString()} / ${Math.round(h.capacity).toLocaleString()} L · river reserve ${Math.round(h.river).toLocaleString()} L · flow ${Math.round(h.flowLitersPerDay).toLocaleString()} L/day. Wells share the aquifer; rainfall recharges it gradually.`;}
export function validHydrology(s){const h=s.hydrology;return h===undefined||h?.version===1&&['capacity','groundwater','river','runoff','flowLitersPerDay'].every(k=>Number.isFinite(h[k])&&h[k]>=0)&&h.capacity>0&&h.groundwater<=h.capacity+1e-6&&h.account&&['initial','rain','upstream','recharged','baseflow','groundwaterExtracted','riverExtracted','outflow','catchmentRain','captured','catchmentOverflow'].every(k=>Number.isFinite(h.account[k])&&h.account[k]>=0);}
