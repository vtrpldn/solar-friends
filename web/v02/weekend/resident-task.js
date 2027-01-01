// What a resident is doing, why they chose it and what comes after, in their own words.
// Everything is read from the state as it is; nothing here is stored or changes a choice.
import {isBaby,isChild,needsHelp,platesADay} from './family.js';
import {mindedBy,neededAtHome} from './care.js';
import {counted} from './amounts.js';
import {campLoads} from './portable-camp.js';
import {calendar} from './weather.js';
import {foodPortions} from './food-storage.js';
import {profileFor} from './resident-personality.js';
import {aspirationStatus,workPreference} from './resident-mind.js';
import {nodeIndex,tendedProjects} from './wild-land.js';
import {daysToHarvest} from './cultivation.js';
import {explainOrder,rankOf,startable} from './build-order.js';
import {crewLimit,crewEfficiency} from './construction-logistics.js';
import {projectLabel,inSentence} from './project-names.js';
import {activeTrips} from './trip-state.js';
import {errandPlan} from './errands.js';
import {hoursLeft} from './track-works.js';
import {discipline,disciplines,level,routine,shiftForecast} from './resident-decisions.js';

const lower=text=>text[0].toLowerCase()+text.slice(1);
const hours=n=>n<1?'under an hour':'about '+Math.round(n)+(Math.round(n)===1?' hour':' hours');

// Why they stopped working, when it is the clock, the weather or their own limits that decided.
function offDutyReason(s,r){
  if(r.offDuty==='care'){
    const old=s.people.find(p=>p.help?.by===r.id&&!p.help.done);
    return old?`${old.name} needs a hand to get up and wash.`:`I’m looking after ${mindedBy(s,r).map(c=>c.name).join(' and ')||'the little ones'}.`;
  }
  if(r.offDuty==='leave')return needsHelp(s,r)?'My working days are behind me.':'I’m on leave for the baby.';
  if(r.offDuty==='light')return 'I keep to light work, and nothing light needs doing.';
  if(r.offDuty==='rest')return 'I’ve worked for days without much time to myself. Today is for me.';
  if(r.offDuty==='done')return 'I’ve put in a full day’s work.';
  if(r.offDuty==='rain')return 'It’s raining, so outdoor work waits.';
  return 'The working day is over.';
}
function needReason(r){
  const task=r.needTask,n=r.needs||{},at=key=>Math.round(n[key])+'%';
  if(task.gathering)return 'Everyone is getting together, and I want to be there.';
  if(task.conversation?.kind==='support')return 'One of us needs a listening ear.';
  return {
    hunger:'I’m hungry. Fullness is at '+at('hunger')+'.',
    hydration:'I’m thirsty. Hydration is at '+at('hydration')+'.',
    bladder:'I need the toilet.',bowels:'I need the toilet.',
    hygiene:'I need a wash. Hygiene is at '+at('hygiene')+'.',
    social:n.social<50?'I’ve been missing company. Social is at '+at('social')+'.':'A friend wanted to talk.',
    fun:n.fun<60?'I need a break to enjoy myself. Fun is at '+at('fun')+'.':'A friend invited me along.',
  }[task.kind]||task.label;
}
// The village's reason for a building, then this resident's own.
function buildingReason(s,r,row,rows,defs){
  if(!row)return 'I’m keeping my place on this job.';
  const own=[],p=row.p;
  const friend=s.people.find(o=>o!==r&&o.job===p.id&&(r.friendships?.[o.id]||0)>=24);
  if(rankOf(row)!==null&&rows.some(o=>o!==row&&startable(o.p)&&rankOf(o)===rankOf(row))){
    if(workPreference(r,p.key)>0)own.push('Of the jobs that matter as much, this is my kind of work.');
    else if(friend)own.push('Of the jobs that matter as much, I picked the one with '+friend.name+'.');
    else if(level(r,'building')>0)own.push('I have practice in construction.');
    else own.push('Of the jobs that matter as much, it suited me best from where I was.');
  }
  const ahead=rows.slice(0,rows.indexOf(row)).find(o=>rankOf(o)!==rankOf(row)||row.place>=0);
  if(ahead&&row.place!==0){
    const name='The '+(ahead.p.key==='road'?'village path':inSentence(projectLabel(ahead.p,defs,s)));
    own.push(!startable(ahead.p)?name+' comes first, but its materials aren’t here yet.':
      s.people.filter(o=>o.job===ahead.p.id).length>=crewLimit(defs[ahead.p.key])?name+' comes first and already has a full crew.':name+' comes first and has the hands it can use for now.');
  }
  return [row.reason,...own].join(' ');
}
function operationReason(s,op,recipe,forecast){
  if(op.water)return op.water.service?'The waste tank needs emptying.':'The tanks need filling.';
  if(forecast.lowFood&&recipe?.output?.meals)return 'We have less than two meals per person.';
  if(op.farm)return {harvest:'The crop is ripe and won’t wait.',plant:'The bed is ready for planting.',prepare:'The bed has to be ready before we can plant.',clear:'The bed needs clearing for the next crop.',amend:'The soil needs feeding.'}[op.farm.action]||'The field needs it.';
  if(op.craftReason)return op.craftReason+'.';
  return op.auto?'Our stock of what this makes is running low.':(recipe?.name?'Next on the work list: '+lower(recipe.name)+'.':'It was next on the work list.');
}
// The building this resident would go to if they were free now.
function nextBuilding(s,r,rows,defs){
  return rows.find(({p})=>startable(p)&&p.id!==r.job&&s.people.filter(o=>o!==r&&o.job===p.id).length<crewLimit(defs[p.key]));
}

export function residentPlan(s,r,defs,recipes,loadsFor){
  const sites=tendedProjects(s,defs);
  const op=s.operations?.find(o=>o.id===r.operation&&!o.done);
  const job=sites.find(p=>p.id===r.job);
  const forecast=shiftForecast(s);
  const portionCount=foodPortions(s);
  const water=s.infrastructure?nodeIndex(s.infrastructure).live.reduce((n,p)=>
    n+(p.enabled&&!['coop','goat_pasture','wetland'].includes(p.kind)?p.water[0]:0),0):0;
  const label=p=>p.key==='road'?'Village path':projectLabel(p,defs,s);
  const rows=explainOrder(s,defs,undefined,label);
  const hint=r.resumeWork;
  const previous=hint?.until>s.time && (hint.kind==='project'
    ?sites.find(p=>p.id===hint.id&&!p.removal&&p.work<defs[p.key].work)
    :s.operations?.find(o=>o.id===hint.id&&!o.done));
  const task=r.needTask;
  const field=op?discipline(op,recipes[op.recipe]):job?'building':null;
  const unpacking=r.unpack&&(r.action==='unpack'||r.action==='idle')&&!task&&!r.sleepUntil&&!r.tentPhase;
  const upcoming=nextBuilding(s,r,rows,defs);
  const later=previous?'Go back to '+(hint.kind==='project'?'the '+inSentence(label(previous)):lower(recipes[previous.recipe]?.name||'water service'))+'.':
    r.energy<35?'Rest.':forecast.lowFood?'Look for food work.':
    upcoming&&!r.offDuty?'Help build the '+inSentence(label(upcoming.p))+'.':r.offDuty?(calendar(s.time).hour>=16||r.offDuty==='rest'?'Work again tomorrow.':'Work again when it clears up.'):
    'See what else needs doing.';
  let why=!r.offDuty&&rows.some(o=>startable(o.p))?'I’m choosing what to do next.':'Nothing needs me right now.',next=later;
  if(r.away){
    why=r.away.why==='school'?'It’s a school day.':'The baby is on the way.';
    next=r.away.why==='school'?'Back on the bus at 12:10.':'Come home with the baby.';
  }else if(isBaby(s,r)){why='Too small to do anything alone.';next='Sleep, eat and be carried around.';}
  else if(isChild(s,r)&&!r.sleepUntil){why=task?needReason(r):'There is a whole village to play in.';next='Play some more.';}
  else if(task){
    why=needReason(r);
  }else if(r.outsideWork)why='I have a commitment in town.';
  else if(r.action==='town'){
    const trip=activeTrips(s).find(t=>t.person===r.id);
    why=trip?.saleOnly?'We have surplus to sell.':trip?.project||trip?.shipments?'A building is waiting for these materials.':'The village is short of something only the town sells.';
    next=trip?.phase==='unloading'?'Carry everything in. Then: '+later:'Drive home and unload.';
  }else if(r.tentPhase||r.sleepUntil||r.action==='rest'){
    why=r.sleepUntil?'It’s time to sleep.':'I’m worn out. Energy is at '+Math.round(r.energy)+'%.';
    if(r.sleepUntil)next='Wake at about '+String(Math.floor(calendar(r.sleepUntil).hour)).padStart(2,'0')+':00.';
  }else if(unpacking){
    const item=campLoads(s)[r.unpack?.load];
    const name=item?.name||'camp gear';
    why=r.unpack.phase==='carry'?'I’m carrying '+name+(item?.dismantle&&!item.destination?' to storage.':' to its spot.'):
      item?.dismantle?'I’m taking down '+name+'.':'I’m fetching '+name+(item?.stored?' from storage.':' from the cars.');
    next=r.unpack.phase==='fetch'?'Carry the gear.':'Set down the gear.';
  }else if(r.stockRun){
    why='I’m restocking a shelf so supplies are closer to where we use them.';
    next=r.stockRun.picked?'Put it on the shelf. Then: '+later:'Carry it over.';
  }else if(r.errand){
    ({why,next}=errandPlan(s,r));next+=' Then: '+later;
  }else if(job){
    const row=rows.find(o=>o.p===job),def=defs[job.key],loads=loadsFor?.(job)??0;
    why=buildingReason(s,r,row,rows,defs);
    const left=loads-(job.delivered||0),after=upcoming?' After that, the '+inSentence(label(upcoming.p))+'.':'';
    const crew=Math.max(1,s.people.filter(o=>o.job===job.id).length);
    if(job.digging>0)next='Finish levelling the ground, then carry the materials over.';
    else if(r.cargo)next=left>1?'Put this down and fetch another. '+left+' loads still to bring.':'Start building.';
    else if(left>0&&r.action==='collect')next='Carry a load over. '+(job.delivered||0)+' of '+loads+' are there.';
    else next='Keep building: '+hours((def.work-job.work)*.45/60/(crew*crewEfficiency(crew)))+' left.'+after;
  }else if(op){
    const recipe=recipes[op.recipe];
    why=operationReason(s,op,recipe,forecast);
    if(field&&level(r,field)>0)why+=' I have practice in '+disciplines[field].toLowerCase()+'.';
    next=r.cargo||op.phase==='return'?'Put this away. Then: '+later:op.phase==='pickup'?'Take the supplies over and get started.':'Finish this and put it away.';
  }else if(r.cargo){why='I’ll deliver what I’m carrying before changing jobs.';next='Unload first. Then: '+later;}
  else if(r.action==='roadwork'){
    const work=s.mainRoad.works?.find(j=>j.id===r.trackJob);
    why={carry:'The truck could not get in, so I’m bringing the load from the gate.',fill:'The ruts on the track are getting deep. I’m packing them level.',
      drain:'I’m digging ditches so rain runs off the track.',gravel:'I’m laying stone where the wheels run, so nothing sinks in.',
      widen:'I’m widening the track so wheels don’t all follow one line.',build:'I’m cutting the new track to where the cars will park.'}[work?.kind]||'I’m working on the farm track.';
    if(work)next='About '+hours(hoursLeft(s,work)).replace('about ','')+' of work left. Then: '+later;
  }
  else if(r.action==='service'||r.linkJob!=null)why='I’m keeping village equipment working.';
  else if(r.offDuty)why=offDutyReason(s,r);
  else if(r.downtime){
    const waiting=rows.find(o=>!startable(o.p));
    why=(rows.length?waiting&&!rows.some(o=>startable(o.p))?'The '+inSentence(label(waiting.p))+' is waiting for materials, so I have some time.':'Every job has the hands it can use.':'There is nothing to build or make right now.');
    if(routine(s,r)==='Lunch with friends')why+=' It’s about lunchtime.';
  }
  const suggestion=(text,screen)=>({why,next,suggestion:text,screen});
  if(portionCount<platesADay(s)){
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
  const hobby=profileFor(r).hobby.toLowerCase();
  return suggestion(wish.complete?(hobby.startsWith('time ')?'Let’s spend ':'Let’s make time for ')+hobby+'.':wish.reason,'directory');
}
