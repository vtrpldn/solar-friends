import {HOUR,calendar,weatherAt} from './weather.js';
import {tendedProjects} from './wild-land.js';
import {INTERVALS} from './asset-upkeep.js';
import {bankGap} from './ecology.js';
import {heightShare,treeGrowth} from './replanting.js';

// Windstorms. A storm is a wet day that also brings strong wind; the rain
// itself is the ordinary rain in weather.js, so forecasts, tanks and rivers need nothing new. Which
// days are stormy follows from the land seed alone: no dice are rolled during play and the same
// save always meets the same weather. The first days of a village stay calm.
//
// While a storm is on its way or blowing, s.storms.active is
// {day, start, end, severity, choice}: start and end in s.time seconds, severity up to 1, and
// choice 'secure' (buildings tied down), 'crops' (beds covered) or null (not prepared; older saves
// also hold 'none'). The village prepares by its standing order alone, s.storms.standing, which the
// player sets under the weather forecast. Nothing interrupts play to ask.
export const FIRST_STORM_DAY=7; // absoluteDay, so the eighth day of a village
// Most heavy rain comes without damaging wind. This share of days leaves a handful to a dozen or so
// windstorms a year by biome, most of them mild and about one of them severe. Stations count far more
// thunder than damage, and gusts of 25 m/s are rare at any one place; docs/simulation-climate.md.
const GUSTY=.1;
const WARNING=24*HOUR;
const clamp=(n,low=0,high=1)=>Math.max(low,Math.min(high,n));
function hash(seed,index,salt){let x=(seed|0)^Math.imul(index|0,0x45d9f3b)^salt;x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967296;}
const hourStart=(day,hour)=>(day*24+hour-9)*HOUR;
function rainOn(s,day){
  let mm=0,first=-1,last=-1;
  for(let h=0;h<24;h++){
    const rate=weatherAt(s,hourStart(day,h)+HOUR/2).rainMmPerHour;
    if(rate>.05){mm+=rate;if(first<0)first=h;last=h;}
  }
  return {mm,first,last};
}
// The storm on this calendar day, or null. The draw must be the lowest of its neighbours, which
// keeps storms at least two days apart.
export function stormOn(s,day){
  if(day<FIRST_STORM_DAY||s.mode==='sandbox')return null;
  const seed=s.landSeed||0,draw=hash(seed,day,0x5a11);
  if(draw>GUSTY||hash(seed,day-1,0x5a11)<=draw||hash(seed,day+1,0x5a11)<draw)return null;
  const {mm,first,last}=rainOn(s,day);
  if(mm<10)return null;
  return {day,start:hourStart(day,first),end:hourStart(day,last+1),severity:clamp(.25+mm/90+.5*hash(seed,day,0x71d3)**3,.3,1)};
}
export function stormNow(s){
  const a=s.storms?.active;
  return a&&s.time>=a.start&&s.time<a.end?{severity:a.severity,secured:a.choice==='secure'}:null;
}
export const strength=severity=>severity<.55?'Strong winds':severity<.8?'A storm':'A severe storm';

const ready=(p,defs)=>!p.removal&&p.work>=defs[p.key].work;
const buildings=(s,defs)=>tendedProjects(s,defs).filter(p=>ready(p,defs)&&INTERVALS[defs[p.key].kind]);
const fields=(s,defs)=>tendedProjects(s,defs).filter(p=>p.cultivation&&p.key!=='greenhouse');
const standing=b=>b.stage==='growing'||b.stage==='harvestable';
const isTree=(p,defs)=>defs[p.key].kind==='wild-tree';

// Share of the wind that reaches a site. A shelterbelt can halve it; an open bank without trees to
// hold it also takes the flood.
export function exposure(s,p,defs,severity){
  // A young tree shelters in proportion to its height.
  let trees=0;const day=calendar(s.time).absoluteDay;
  for(const q of s.projects)if(!q.felled&&isTree(q,defs)&&(q.x-p.x)**2+(q.z-p.z)**2<=64&&
    (trees=Math.min(8,trees+(q.young?heightShare(treeGrowth(q,day)):1)))===8)break;
  const flood=s.landSeed&&bankGap(p,s.landSeed)<14?.35*(1-(s.nature?.bank??0)):0;
  return severity*(1-.5*trees/8+flood);
}
export const prepared=a=>a?.choice==='secure'||a?.choice==='crops';
// What the village can do about a coming storm, with what each choice costs.
export function stormOptions(s,defs){
  const houses=buildings(s,defs).length;
  const beds=fields(s,defs).reduce((n,p)=>n+p.cultivation.beds.filter(standing).length,0);
  return {
    secure:{sites:houses,wood:houses?clamp(Math.ceil(houses/2),2,12):0},
    crops:{sites:beds,wood:beds?clamp(Math.ceil(beds/6),1,8):0},
  };
}
export function setStandingOrder(s,choice){
  if(!s.storms||choice&&!['secure','crops'].includes(choice))return;
  if(choice)s.storms.standing=choice;else delete s.storms.standing;
}
// api: {count(id), change(id, amount, reason)} from the caller's stores.
export function prepareForStorm(s,choice,defs,api){
  const a=s.storms?.active;
  if(!a||s.time>=a.start)return 'No storm is on its way.';
  if(prepared(a))return 'The village is already prepared.';
  const option=stormOptions(s,defs)[choice];
  if(!option?.sites)return 'There is nothing to protect that way.';
  if(api.count('wood')<option.wood)return `This needs ${option.wood} timber.`;
  api.change('wood',-option.wood,'storm preparation');
  a.choice=choice;
  return '';
}

function strike(s,a,defs,label){
  const secured=a.choice==='secure',covered=a.choice==='crops',told=[];
  let hurt=0,flattened=0;
  for(const p of buildings(s,defs)){
    const before=p.condition??100;
    p.condition=Math.max(Math.min(before,10),before-30*exposure(s,p,defs,a.severity)*(secured?.3:1));
    if(before-p.condition>=5)hurt++;
  }
  for(const p of fields(s,defs)){
    const loss=.35*exposure(s,p,defs,a.severity)*(covered?.25:1);
    for(const b of p.cultivation.beds)if(standing(b)){
      b.stormDamage=Math.min(.6,(b.stormDamage||0)+loss);
      if(loss>=.05)flattened++;
    }
  }
  // Trees standing alone take the full wind. A fallen one opens a gap and leaves branches to gather.
  if(a.severity>.6){
    const trees=s.projects.filter(p=>isTree(p,defs)&&!p.felled);
    const busy=new Set((s.operations||[]).filter(o=>!o.done).map(o=>o.site));
    const alone=trees.filter(p=>!busy.has(p.id)&&trees.filter(q=>Math.abs(q.x-p.x)<=3&&Math.abs(q.z-p.z)<=3).length<=2);
    if(alone.length){
      const tree=alone[Math.floor(hash(s.landSeed,a.day,0x3b9)*alone.length)];
      tree.felled=true;tree.felledAt=s.time;delete tree.young;
      const name=defs[tree.key].name.toLowerCase();told.push(`the wind brought down ${/^[aeiou]/.test(name)?'an':'a'} ${name}`);
    }
    const branches=s.projects.find(p=>p.key==='fallen-wood'&&p.extracted>0);
    if(branches){branches.extracted=Math.max(0,branches.extracted-3);told.push('fresh branches are down in the woods');}
  }
  if(flattened)told.unshift(`${flattened} crop bed${flattened===1?' was':'s were'} battered`);
  if(hurt)told.unshift(`${hurt} building${hurt===1?' needs':'s need'} a look`);
  s.storms.history.unshift({day:a.day,severity:a.severity,choice:a.choice||'none',buildings:hurt,beds:flattened});
  s.storms.history.length=Math.min(12,s.storms.history.length);
  const care=secured?' The tied-down roofs held.':covered?' The covered beds came through.':'';
  return `The storm has passed.${care}${told.length?' After it, '+told.join(', ')+'.':' It did no harm.'}`;
}
// Safe to call at any interval up to an hour. `api` as above, plus say(text) and landChanged(),
// called when a fallen tree has opened ground that was blocked.
export function stormStep(s,defs,api){
  if(s.mode==='sandbox'||!s.landSeed)return;
  const w=s.storms??={version:1,active:null,last:-1,history:[]};
  const a=w.active;
  if(a){
    if(s.time>=a.end){const text=strike(s,a,defs);w.active=null;api.landChanged();api.say(text);}
    // A village short of timber, or with nothing built yet, tries again each hour until the wind comes.
    else if(s.time<a.start){
      const hour=Math.floor(s.time/HOUR);
      if(w.standing&&!prepared(a)&&w.hour!==hour){w.hour=hour;prepareForStorm(s,w.standing,defs,api);}
    }
    else if(!a.blowing){a.blowing=true;api.say(`${strength(a.severity)} ${a.severity<.55?'have':'has'} reached the village.`);}
    return;
  }
  // One look at the sky each game hour is enough.
  const hour=Math.floor(s.time/HOUR);
  if(w.hour===hour)return;
  w.hour=hour;
  const today=calendar(s.time).absoluteDay;
  for(const day of [today,today+1]){
    if(day<=w.last)continue;
    const storm=stormOn(s,day);
    if(!storm||storm.start<=s.time||storm.start-s.time>WARNING)continue;
    const first=w.last<0;
    w.last=day;w.active={...storm,choice:null};
    // The first warning says where the standing order is; later ones stay short.
    api.say(`${strength(storm.severity)} ${storm.severity<.55?'are':'is'} forecast within a day.${first&&!w.standing?' Open the weather forecast to choose how the village prepares.':''}`);
    if(w.standing)prepareForStorm(s,w.standing,defs,api);
    return;
  }
}
// Dry spells once asked for a decision too. Saves from then may still hold one.
export function retireDrySpells(s){
  if(s.storms)for(const key of ['dry','looked','lastDry'])delete s.storms[key];
}
export function validStorms(s){
  const w=s.storms;if(w===undefined)return true;
  const day=n=>Number.isSafeInteger(n)&&n>=0,time=n=>Number.isFinite(n)&&n>=0;
  if(!w||w.version!==1||!Number.isSafeInteger(w.last)||!Array.isArray(w.history)||w.history.length>12)return false;
  if(w.hour!==undefined&&!day(w.hour))return false;
  if(w.standing!==undefined&&!['secure','crops'].includes(w.standing))return false;
  const a=w.active;
  if(a!==null&&(!a||!day(a.day)||!time(a.start)||!time(a.end)||a.end<=a.start||!(a.severity>0&&a.severity<=1)||
    ![null,'none','secure','crops'].includes(a.choice)||a.blowing!==undefined&&a.blowing!==true))return false;
  return w.history.every(h=>h&&day(h.day)&&h.severity>0&&h.severity<=1&&['none','secure','crops'].includes(h.choice)&&day(h.buildings)&&day(h.beds));
}
