// Four small beds that belong to whoever takes one. Nobody is sent here: residents dig, sow, water
// and weed in their free time, choose what to grow, and carry the harvest to the shared stores.
// docs/village-life.md#own-plots
import {CROPS,seedId} from './crops.js';
import {cropStress,validCropStress} from './crop-stress.js';
import {growthRate} from './biological-production.js';
import {freshLots} from './food-storage.js';
import {profileFor} from './resident-personality.js';
import {dietOf} from './diet.js';
import {draw} from './everyday-goods.js';
import {carryHome} from './errand-goods.js';
import {calendar,DAY,rainfallRate} from './weather.js';

export const PLOTS='own-plots';
export const BEDS=4,AREA=4.5;          // beds of 1.5 × 3 m
export const SEEDS_NEEDED=2,KEEP_SEEDS=4;
const SOIL=20;                         // litres a square metre holds for the roots
const WEEDS_PER_DAY=.05,SKILL=.7;      // spare-time gardeners get part of what a tended field gives
export const FLOWERS={name:'Flowers',days:70,window:45,water:2.5};
const grown=crop=>crop==='flowers'?FLOWERS:CROPS[crop];
// Seconds of the day each job takes; 133 seconds are one hour.
export const PLOT_JOBS={
 harvest:{seconds:68,animation:'tend',label:'Picking what they grew'},
 water:{seconds:20,animation:'water',label:'Watering their own plot'},
 weed:{seconds:33,animation:'tend',label:'Weeding their own plot'},
 sow:{seconds:135,animation:'tend',label:'Digging and planting their own plot'},
 enjoy:{seconds:24,animation:'look',label:'Looking at the flowers they planted'},
};
export const isPlots=def=>def?.kind===PLOTS;
const interested=r=>profileFor(r).interests.some(i=>i==='growing'||i==='nature'||i==='food');
export const plotsOf=p=>p.plots??=[];
export const plotOf=(p,r)=>p.plots?.find(b=>b.owner===r.id);
const demand=b=>b.crop&&b.stage!=='empty'?grown(b.crop).water:1;

export function plotsStep(s,sites,dt){
 if(s.mode==='sandbox')return;
 const days=dt/DAY,rain=rainfallRate(s)*days*24,season=growthRate(s,'vegetables');
 for(const p of sites)for(const b of p.plots||[]){
  b.moisture=Math.max(0,Math.min(1,b.moisture+(rain-demand(b)*days)/SOIL));
  if(b.stage==='empty')continue;
  b.weeds=Math.min(1,b.weeds+WEEDS_PER_DAY*days);
  const crop=grown(b.crop);
  if(b.stage==='growing'){
   if(cropStress(b,b.moisture,dt,crop.dry&&{graceDays:crop.dry[0],lossDays:crop.dry[1]})==='failed'){clearBed(b);b.lost=(b.lost||0)+1;continue;}
   b.growth=Math.min(1,b.growth+days/crop.days*Math.min(1,b.moisture/.4)*(1-.5*b.weeds)*Math.max(crop.season||0,season));
   if(b.growth>=1){b.stage='ready';b.ripeAt=s.time;}
  }else if(s.time-b.ripeAt>crop.window*2*DAY)clearBed(b);
 }
}
function clearBed(b){
 b.stage='empty';b.growth=0;b.weeds=0;b.spent={};
 delete b.crop;delete b.ripeAt;delete b.drySeconds;delete b.droughtDamage;
}
// What someone would like to grow, from the seed the village can spare; otherwise flowers.
export function choosePlant(s,r,b){
 const profile=profileFor(r),day=calendar(s.time).absoluteDay,seat=draw(r.id.charCodeAt(0),r.id.length,b.sown||0,day>>5);
 const staples=['beans','cowpea','sweet_potato','cassava'],unusual=['radish','pumpkin','corn','greens'];
 if(!profile.interests.includes('food')&&seat<.35)return 'flowers';
 const first=profile.traits.some(t=>['Curious','Experimental','Playful'].includes(t))?unusual:staples;
 const missing=dietOf(r).missing;
 const list=[...first,...(first===staples?unusual:staples)].filter(id=>(s.materials[seedId(id)]||0)>=KEEP_SEEDS)
  .sort((a,b)=>missing.includes(CROPS[b].group)-missing.includes(CROPS[a].group)); // what they have been missing first
 return list.length?list[Math.floor(seat*Math.min(3,list.length))]:'flowers';
}
function jobFor(s,b,tank){
 if(b.stage==='ready'&&b.crop!=='flowers')return 'harvest';
 if(b.stage==='empty')return 'sow';
 if(b.moisture<.35&&tank)return 'water';
 if(b.weeds>.4)return 'weed';
 return b.stage==='ready'?'enjoy':'';
}
const urge={harvest:12,water:10,weed:7.5,sow:7,enjoy:5};
/** A free-time choice for resident-downtime.js, or nothing. */
export function plotVisit(s,r,api){
 if(s.mode==='sandbox'||s.rain||r.energy<45||r.cargo)return;
 const {hour}=calendar(s.time);
 if(hour<6||hour>=18||s.weather?.temperatureC>=33)return;
 for(const p of api.sites||[]){
  if(p.key!==PLOTS||p.removal||p.work<api.catalog[p.key].work)continue;
  const mine=plotOf(p,r);
  if(!mine&&(!interested(r)||plotsOf(p).length>=BEDS||(api.sites||[]).some(o=>o.key===PLOTS&&plotOf(o,r))))continue;
  const job=mine?jobFor(s,mine,api.tank?.(p)):'sow';
  if(!job)continue;
  return {kind:'plot',key:'plot',site:p.id,building:p,job,duration:Math.max(4,PLOT_JOBS[job].seconds-(mine?.spent?.[job]||0)),
   animation:PLOT_JOBS[job].animation,label:PLOT_JOBS[job].label,score:urge[job]};
 }
}
/** Work on the plot, dt at a time. A break never undoes what was already dug. */
export function plotWork(s,r,activity,dt,api){
 const p=api.sites.find(o=>o.id===activity.site),job=activity.job;
 if(!p)return;
 let b=plotOf(p,r);
 if(!b){
  if(plotsOf(p).length>=BEDS){activity.duration=0;return;}
  p.plots.push(b={owner:r.id,stage:'empty',growth:0,moisture:p.soilMoisture??.6,weeds:0,spent:{},picked:0,sown:0});
  api.say?.(s,`${r.name} took a plot of their own at ${api.label(p)}.`);
 }
 b.spent??={};
 b.spent[job]=(b.spent[job]||0)+dt;
 r.energy=Math.max(0,r.energy-dt*(job==='enjoy'?0:.02));
 if(b.spent[job]<PLOT_JOBS[job].seconds)return;
 delete b.spent[job];activity.duration=0;
 if(job==='sow'&&b.stage==='empty'){
  const crop=choosePlant(s,r,b);
  if(crop!=='flowers')api.change(seedId(crop),-SEEDS_NEEDED,undefined,'own plot');
  Object.assign(b,{stage:'growing',crop,growth:0,weeds:0,sown:(b.sown||0)+1});
 }else if(job==='water'){
  const wanted=Math.ceil((.8-b.moisture)*SOIL*AREA/10)*10,got=api.pour?.(p,wanted)||0;
  b.moisture=Math.min(1,b.moisture+got/(SOIL*AREA));
 }else if(job==='weed')b.weeds=0;
 else if(job==='harvest'&&b.stage==='ready'&&CROPS[b.crop]){
  const crop=CROPS[b.crop],late=Math.max(0,(s.time-b.ripeAt)/DAY-crop.window)/crop.window;
  const n=Math.floor(crop.yieldKg*AREA*SKILL*(1-(b.droughtDamage||0))*Math.max(0,1-late));
  if(n>0){
   b.picked+=n;b.lastCrop=b.crop;
   r.errand={kind:'plot',site:p.id,crop:b.crop,goods:[{id:b.crop,n,lots:freshLots(s,b.crop,n,undefined,{grown:1})}]};
   r.cargo=true;
  }
  clearBed(b);
 }
 r.needs.fun=Math.min(100,r.needs.fun+6);
}
export const plotErrand={
 find(){},
 step:(s,r,job,dt,api)=>carryHome(s,r,job,dt,api),
 plan:(s,job)=>({why:`These ${CROPS[job.crop].name.toLowerCase()} come from their own plot.`,next:'Put them in the shared stores for everyone to eat.'}),
 label:()=>'Bring in what they grew',
};
/** A plot becomes free when its owner moves away. */
export function freePlots(s,sites){
 for(const p of sites)if(p.plots?.some(b=>!s.people.some(r=>r.id===b.owner)))p.plots=p.plots.filter(b=>s.people.some(r=>r.id===b.owner));
}
export function plotText(s,b){
 if(b.stage==='empty')return 'Bare ground, to be dug and planted';
 const crop=grown(b.crop);
 if(b.stage==='ready')return b.crop==='flowers'?'Flowers in bloom':`${crop.name}, ready to pick`;
 return `${crop.name}, ${Math.round(b.growth*100)}% grown${b.moisture<.2?', dry':b.weeds>.6?', full of weeds':''}`;
}
export function validPlots(p){
 if(p.plots===undefined)return true;
 const share=n=>Number.isFinite(n)&&n>=0&&n<=1;
 return p.key===PLOTS&&Array.isArray(p.plots)&&p.plots.length<=BEDS&&new Set(p.plots.map(b=>b?.owner)).size===p.plots.length&&
  p.plots.every(b=>typeof b?.owner==='string'&&['empty','growing','ready'].includes(b.stage)&&[b.growth,b.moisture,b.weeds].every(share)&&
   validCropStress(b)&&Number.isInteger(b.picked)&&b.picked>=0&&(b.stage==='empty'||b.crop==='flowers'||Object.hasOwn(CROPS,b.crop))&&
   (b.stage!=='ready'||Number.isFinite(b.ripeAt))&&(b.spent===undefined||Object.entries(b.spent).every(([k,n])=>PLOT_JOBS[k]&&Number.isFinite(n)&&n>=0)));
}
