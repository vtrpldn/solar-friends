import {counted} from './amounts.js';
import {campLoads} from './portable-camp.js';
import {calendar,HOUR,weatherAt} from './weather.js';
import {foodPortions} from './food-storage.js';
import {profileFor,FULL_EXPERIENCE} from './resident-personality.js';
import {atOdds} from './friction.js';
import {workPreference,aspirationStatus} from './resident-mind.js';
import {nodeIndex,tendedProjects} from './wild-land.js';
import {daysToHarvest} from './cultivation.js';
import {restedPace} from './house-comfort.js';

export const disciplines={
  farming:'Farming', cooking:'Cooking', preservation:'Food preservation', building:'Construction',
  carpentry:'Carpentry', animals:'Animal care', utilities:'Utilities', trading:'Trading'
};
export function discipline(op,recipe){
  if(op.water)return 'utilities';
  if(op.farm)return 'farming';
  if(recipe?.preservedDays?.meals)return 'preservation';
  if(['coop','goat_pasture','apiary'].includes(recipe?.kind))return 'animals';
  if(recipe?.output?.meals)return 'cooking';
  if(['workshop','supply-5'].includes(recipe?.kind))return 'carpentry';
  if(['garden','orchard','greenhouse','grove','quintal','coffee','seed-house'].includes(recipe?.kind))return 'farming';
}
// Hands-on time behind each level, in sim seconds. The basics take 20 hours and a
// trade course 160. Level 5 is a full apprenticeship. Sources: docs/people-times.md.
export const SKILL_HOURS=[0,20,160,1000,4000,8000];
const LEVELS=SKILL_HOURS.map(h=>h*HOUR), MASTERY=LEVELS.at(-1);
export const level=(r,field)=>{
  const time=r.practice?.[field]||0;
  let rank=0;while(rank<5&&time>=LEVELS[rank+1])rank++;
  return rank;
};
// How far along the present level someone is, 0 to 1.
export function levelProgress(r,field){
  const rank=level(r,field);
  return rank===5?1:((r.practice?.[field]||0)-LEVELS[rank])/(LEVELS[rank+1]-LEVELS[rank]);
}
// Older saves counted a level every 300 seconds, and a full work bonus after
// 1,500. Keep what each resident had reached on the new scale.
export function migratePractice(r){
  for(const [field,n] of Object.entries(r.practice||{})){
    const rank=Math.min(5,Math.floor(n/300));
    r.practice[field]=rank===5?MASTERY:LEVELS[rank]+(n/300-rank)*(LEVELS[rank+1]-LEVELS[rank]);
  }
  r.work=Math.max(r.work,Math.min(1,r.work/1500)*FULL_EXPERIENCE);
}
// Five levels. A more experienced friend working alongside a learner
// accelerates learning, never the consumption or creation of materials.
export function practise(s,r,field,dt){
  if(!field)return 1;
  const rank=level(r,field);
  if(rank<5){
    const teacher=s.people.find(p=>p!==r && level(p,field)>rank &&
      p.action===r.action && !p.walk.length && Math.hypot(p.x-r.x,p.z-r.z)<=4 &&
      (p.job!=null && p.job===r.job || p.operation!=null && p.operation===r.operation));
    r.practice??={};
    r.practice[field]=Math.min(MASTERY,(r.practice[field]||0)+dt*(teacher?1.5:1));
  }
  return (1+rank*.02)*restedPace(s,r);
}
export function rememberAssignment(s,r){
  if(r.operation!=null || r.job!=null)
    r.resumeWork={kind:r.operation!=null?'operation':'project',id:r.operation??r.job,until:s.time+2*HOUR};
}
export function validDecisions(r,time){
  const p=r.practice,h=r.resumeWork;
  return (p===undefined || !!p && typeof p==='object' && !Array.isArray(p) &&
    Object.entries(p).every(([field,n])=>Object.hasOwn(disciplines,field)&&Number.isFinite(n)&&n>=0&&n<=MASTERY)) &&
    (h===undefined || !!h && ['operation','project'].includes(h.kind) &&
     Number.isSafeInteger(h.id) && h.id>=0 && Number.isFinite(h.until) && h.until>=0 && h.until<=time+2*HOUR+.001);
}

export function shiftForecast(s){
  const {hour}=calendar(s.time);
  return {dusk:hour>=18 && hour<19,rain:!s.rain && weatherAt(s,s.time+HOUR).rainMmPerHour>.05,
    lowFood:foodPortions(s)<s.people.length*2};
}
// Compare only within the existing priority band. Access, reservations,
// player priorities and cargo ownership are decided by the scheduler.
export function assignmentScore(s,r,site,op,recipe,forecast){
  if(!site)return -Infinity;
  const field=op?discipline(op,recipe):'building';
  const duration=recipe?.work||0;
  const distance=Math.hypot(site.x-r.x,site.z-r.z);
  const tired=r.energy<45;
  const resume=r.resumeWork;
  const familiar=resume?.kind===(op?'operation':'project') && resume.id===(op?.id??site.id) && resume.until>s.time;
  const crew=op?null:s.people.find(p=>p!==r&&p.job===site.id);
  const pressing=op?.farm?.action==='harvest';
  const indoor=['kitchen','camp-kitchen','workshop','greenhouse'].includes(recipe?.kind);
  const progress=duration?Math.min(1,(op.work||0)/duration):0;
  return (familiar?18:0)+workPreference(r,site.key)*3+level(r,field)+progress*5
    +(crew?(crew.energy<40?5:1)+(atOdds(s,r,crew)?-9:(r.friendships?.[crew.id]||0)/16):0)
    +(pressing?(forecast.lowFood?16:6):0)
    +(forecast.lowFood&&recipe?.output?.meals?10:0)
    +(indoor&&forecast.rain?3:0)
    -(forecast.dusk||tired?Math.min(6,duration*(1-progress)/40):0)
    -distance/(tired?4:10);
}

export function routine(s,r){
  const {hour,absoluteDay}=calendar(s.time);
  if(absoluteDay%7>=5 && hour>=9 && hour<18)return 'Weekend hobby';
  if(hour>=5 && hour<9)return 'Morning stretch';
  if(hour>=11.5 && hour<14)return 'Lunch with friends';
  if(hour>=17 && hour<profileFor(r).temperament.bedtime)return 'Evening wind-down';
  return 'Free time';
}
export function routineBonus(period,kind,favorite){
  if(period==='Morning stretch')return kind==='stretching'?4:0;
  if(period==='Lunch with friends')return ['table','fire'].includes(kind)?5:0;
  if(period==='Weekend hobby')return favorite?5:0;
  if(period==='Evening wind-down')return ['fire','reading','breather'].includes(kind)?3:0;
  return 0;
}

export function residentPlan(s,r,defs,recipes){
  const sites=tendedProjects(s,defs);
  const op=s.operations?.find(o=>o.id===r.operation&&!o.done);
  const job=sites.find(p=>p.id===r.job);
  const forecast=shiftForecast(s);
  const portionCount=foodPortions(s);
  const water=s.infrastructure?nodeIndex(s.infrastructure).live.reduce((n,p)=>
    n+(p.enabled&&!['coop','goat_pasture','wetland'].includes(p.kind)?p.water[0]:0),0):0;
  const hint=r.resumeWork;
  const previous=hint?.until>s.time && (hint.kind==='project'
    ?sites.find(p=>p.id===hint.id&&!p.removal&&p.work<defs[p.key].work)
    :s.operations?.find(o=>o.id===hint.id&&!o.done));
  const task=r.needTask;
  const period=routine(s,r);
  const field=op?discipline(op,recipes[op.recipe]):job?'building':null;
  const unpacking=r.unpack&&(r.action==='unpack'||r.action==='idle')&&!task&&!r.sleepUntil&&!r.tentPhase;
  let why='I’m free to help when a job opens up.';
  if(task)why=task.conversation?.kind==='support'?'One of us needs a listening ear.':task.label;
  else if(r.outsideWork||r.action==='town')why='I have a commitment in town.';
  else if(r.tentPhase||r.sleepUntil||r.action==='rest')why='I’m recovering my energy.';
  else if(unpacking){
    const item=campLoads(s)[r.unpack?.load];
    const name=item?.name||'camp gear';
    why=r.unpack.phase==='carry'?'I’m carrying '+name+(item?.dismantle&&!item.destination?' to storage.':' to its spot.'):
      item?.dismantle?'I’m taking down '+name+'.':'I’m fetching '+name+(item?.stored?' from storage.':' from the cars.');
  }
  else if(r.stockRun)why='I’m restocking a shelf so supplies are closer to where we use them.';
  else if(r.cargo)why='I’ll deliver what I’m carrying before changing jobs.';
  else if(op||job){
    const name=op?(recipes[op.recipe]?.name||'Water service'):defs[job.key].name;
    const reason=op?.water?'The village needs water service.':
      forecast.lowFood&&recipes[op?.recipe]?.output?.meals?'We have less than two meals per person.':
      op?.farm?.action==='harvest'?'The crop is ready.':
      job?.prioritized?'This project has priority.':
      field&&level(r,field)>0?'I have practice in '+disciplines[field].toLowerCase()+'.':
      'I’m keeping my place on this job.';
    why=name+' · '+reason;
  }else if(r.action==='service'||r.linkJob!=null)why='I’m keeping village equipment working.';
  else if(r.downtime)why=period+' · '+(r.downtime.label||profileFor(r).hobby);
  const next=unpacking?(r.unpack.phase==='fetch'?'Carry the gear':'Set down the gear'):r.cargo?'Unload first':r.energy<35?'Rest when free':
    previous?'Try to resume '+(hint.kind==='project'?defs[previous.key].name:recipes[previous.recipe]?.name||'water service'):
    forecast.lowFood?'Look for food work':forecast.dusk?'Finish up before dark':
    forecast.rain?'Look for sheltered work':profileFor(r).hobby;
  const suggestion=(text,screen)=>({why:why||'Taking a break',next,suggestion:text,screen});
  if(portionCount<s.people.length*3){
    let days=Infinity;
    for(const p of sites)if(!p.removal&&s.infrastructure?.nodes[p.id]?.enabled!==false)
      for(const b of p.cultivation?.beds||[])if(b.stage==='growing')days=Math.min(days,daysToHarvest(s,p,b));
    return suggestion('We have '+counted(portionCount,'portion')+'.'+(Number.isFinite(days)?' The next growing crop may take '+counted(days,'day')+'.':'')+' Check the kitchen and food reserve.','food');
  }
  if(water<s.people.length*2.5)return suggestion('We have about '+Math.floor(water)+' L of clean water. Let’s check the tanks.','water');
  const worn=sites.find(p=>!p.removal&&p.condition>=70&&p.condition<73);
  if(worn)return suggestion(defs[worn.key].name+' is at '+Math.floor(worn.condition)+'% condition. Let’s check our repair supplies.','resources');
  if(s.upkeep?.jobs.some(j=>!j.done))return suggestion('Check the maintenance queue for supplies before repairs fall behind.','finances');
  const lonely=s.people.find(p=>p!==r&&p.needs?.social<30);
  if(lonely)return suggestion(lonely.name+' could use company. Let’s invite friends for a break.','directory');
  if(forecast.rain)return suggestion('Rain is forecast. Let’s plan some indoor work.','directory');
  const wish=aspirationStatus(s,r,defs);
  return suggestion(wish.complete?'Let’s make time for '+profileFor(r).hobby.toLowerCase()+'.':wish.reason,'directory');
}
