import {shell} from '../library/physical-calibration.js';
import {calendar,HOUR} from './weather.js';

// How a home's walls, roof, openings and lining change the air indoors, and
// what that does for the people sleeping there. Every figure compares one
// design with the original house in the same weather, so an original house
// always rests at the normal rate. Coefficients are game estimates; the wall
// masses come from the physical calibration.
export const COMFORT={low:19,high:25,perDegree:.12,worst:-.15,best:.3,furniture:.12};
// A good night carries into the next day's work.
export const RESTED_SHARE=.25,RESTED_HOURS=15;
// So does a cool house for the midday break, per degree below the original.
const COOL_BREAK=.01,COOL_BREAK_MOST=.05;

const wallKg=bill=>{
  const wall=Object.keys(shell.walls).find(id=>bill[id]);
  if(wall)return shell.walls[wall][0]*shell.walls[wall][1];
  return bill.lattice?98:shell.standardWallKg;
};
// Share of the daily swing that the walls absorb, from 0 to 1.
export const thermalMass=bill=>{const kg=wallKg(bill);return kg/(kg+250);};
const roofGain=bill=>(bill.thatch?1.2:bill.roofing?4.5:3)*(bill.mats?.75:1);

export function indoorTemperature(outside,hour,bill={}){
  // weather.js swings four degrees either side of the day's mean.
  const swing=4*Math.sin((hour-9)*Math.PI/12),mean=outside-swing;
  const mass=thermalMass(bill),sun=Math.max(0,Math.sin((hour-6)*Math.PI/12));
  // Sun on the roof by day, some of it given back at night, plus people.
  let inside=mean+swing*(1-mass)+roofGain(bill)*(.3+.7*sun*(1-.6*mass))+1.5;
  // In hot weather heavy walls shed heat to the ground, and to the night air
  // when there are openings to let it through.
  if(mean>22)inside-=mass*(bill.joinery?5.5:3.5)*Math.min(1,(mean-22)/3);
  if(bill.joinery&&inside>outside&&inside>23)inside-=.25*(inside-outside);
  if(inside<COMFORT.low)
    inside=Math.min(COMFORT.low,inside+(bill.joinery?1.2:0)+(bill.mats?1:0)+(bill.plaster?.6:0)+(bill.thatch?1:0));
  return inside;
}
const discomfort=t=>Math.max(0,t-COMFORT.high,COMFORT.low-t);
export function climateBonus(outside,hour,bill){
  const gain=discomfort(indoorTemperature(outside,hour))-discomfort(indoorTemperature(outside,hour,bill));
  return Math.max(COMFORT.worst,Math.min(COMFORT.best,gain*COMFORT.perDegree));
}
const furnished=(bill,beds)=>Math.min(1,(bill.furniture||0)/(beds||1));

// Rest rate for this home now. Worn homes lose the benefit in proportion.
export function homeRest(s,house,def){
  if(!house?.localDesign)return 1;
  const bill=house.billOfMaterials;
  const climate=climateBonus(s.weather?.temperatureC??20,calendar(s.time).hour,bill);
  return 1+(COMFORT.furniture*furnished(bill,def?.beds)+climate)*(house.condition??100)/100;
}
export function restFactor(s,r,defs){
  const house=r.restSite&&s.projects.find(p=>p.id===r.restSite);
  return house?homeRest(s,house,defs?.[house.key]):1;
}
export function wakeRested(s,r,defs){
  const house=r.restSite&&s.projects.find(p=>p.id===r.restSite);
  delete r.rested;
  if(!house?.localDesign)return;
  const outside=s.weather?.temperatureC??20;
  const mean=outside-4*Math.sin((calendar(s.time).hour-9)*Math.PI/12);
  const bonus=workBonus(homeRest(s,house,defs[house.key])-1,mean,house.billOfMaterials,(house.condition??100)/100);
  if(bonus>=.005)r.rested={until:s.time+RESTED_HOURS*HOUR,bonus};
}
function workBonus(rest,mean,bill,condition=1){
  const cooler=mean+4>26?indoorTemperature(mean+4,15)-indoorTemperature(mean+4,15,bill):0;
  const midday=Math.max(0,Math.min(COOL_BREAK_MOST,cooler*COOL_BREAK))*condition;
  return Math.round((Math.max(0,rest)*RESTED_SHARE+midday)*1000)/1000;
}
export const restedPace=(s,r)=>r.rested&&r.rested.until>s.time?1+r.rested.bonus:1;
export const validRested=(r,time)=>r.rested===undefined||!!r.rested&&Number.isFinite(r.rested.until)&&
  r.rested.until<=time+RESTED_HOURS*HOUR+.001&&Number.isFinite(r.rested.bonus)&&r.rested.bonus>=0&&
  r.rested.bonus<=(COMFORT.best+COMFORT.furniture)*RESTED_SHARE+COOL_BREAK_MOST+.001;

// How fast the outside of a home wears, against 1 for the original house.
export function weathering(bill,raining){
  if(!bill)return 1;
  const earth=bill.adobe_bricks||bill.lattice||bill.rammed;
  let rate=(earth||bill.thatch)&&raining?(bill.plaster?1.15:2):1;
  if(earth&&raining&&bill.aggregate)rate*=.9; // Drained footings keep splash off the walls.
  if(bill.beams)rate*=.85;
  if(bill.cane_frame)rate*=1.1;
  return rate;
}

// Hottest afternoon and coldest night of the reference year for a biome.
export function yearComfort(monthly,bill){
  const hot=Math.max(...monthly),cold=Math.min(...monthly);
  const night=(mean,hour=2)=>mean+4*Math.sin((hour-9)*Math.PI/12);
  const average=list=>list.reduce((a,b)=>a+b,0)/list.length;
  const at=(outside,hour)=>({outside,inside:indoorTemperature(outside,hour,bill),original:indoorTemperature(outside,hour)});
  const sleep=average(monthly.map(mean=>average([22,0,2,4].map(hour=>climateBonus(night(mean,hour),hour,bill)))));
  return {afternoon:at(hot+4,15),night:at(night(cold),2),sleep};
}
const percent=n=>(n<0?'−':'+')+Math.abs(Math.round(n*100))+'%';
const degrees=n=>Math.round(n)+' °C';
export function designEffects(bill,beds,monthly){
  const {afternoon,night,sleep}=yearComfort(monthly,bill);
  const rest=sleep+COMFORT.furniture*furnished(bill,beds);
  const work=monthly.map(mean=>workBonus(rest,mean,bill)).reduce((a,b)=>a+b,0)/monthly.length;
  return [
    'Hottest afternoons: '+degrees(afternoon.inside)+' indoors, '+degrees(afternoon.original)+' in the original house.',
    'Coldest nights: '+degrees(night.inside)+' indoors, '+degrees(night.original)+' in the original house.',
    'Average rest: '+percent(rest)+'. Work after a good night: '+percent(work)+'.',
    'Wear: '+percent(weathering(bill,false)-1)+' in dry weather, '+percent(weathering(bill,true)-1)+' in rain.',
  ];
}
export function comfortText(s,house,def){
  if(def.kind!=='home'||house.work<def.work)return '';
  const {hour}=calendar(s.time),outside=s.weather?.temperatureC??20;
  if(!house.localDesign)return 'Indoors now: '+degrees(indoorTemperature(outside,hour))+'. Fit doors, windows or beds to help residents rest.';
  const rest=homeRest(s,house,def)-1;
  return 'Indoors now: '+degrees(indoorTemperature(outside,hour,house.billOfMaterials))+', '+
    degrees(indoorTemperature(outside,hour))+' in an original house. Rest here: '+percent(rest)+'.';
}

// Improvements residents can fit to a finished home, one job at a time.
export const HOME_REFITS={
  refit_openings:{name:'Fit doors and windows',kind:'home',input:{joinery:1},output:{},work:4*60/.45,installation:true,adds:'joinery'},
  refit_furniture:{name:'Add a bed and table set',kind:'home',input:{furniture:1},output:{},work:1.5*60/.45,installation:true,adds:'furniture'},
};
export function refitBlocker(recipe,house,def){
  const refit=HOME_REFITS[recipe];
  if(!refit)return '';
  const have=house.billOfMaterials?.[refit.adds]||0;
  if(refit.adds==='joinery'&&have)return 'Doors and windows are already fitted.';
  if(refit.adds==='furniture'&&have>=(def.beds||1))return 'Every bed here already has a set.';
  return '';
}
export function finishRefit(recipe,house){
  const {adds}=HOME_REFITS[recipe];
  house.billOfMaterials={...house.billOfMaterials,[adds]:(house.billOfMaterials?.[adds]||0)+1};
  house.localDesign=true;
}
