import {isAway} from './away.js';
import {pathRoutes,pathId} from './path-work.js';
import {outOf} from './amounts.js';
import {METRES_PER_CELL} from '../library/scale.js';
import {LEISURE_KINDS as leisure} from '../library/community-defs.js';
import {GATHERING,gatheringStatus} from './gathering.js';
import { PROJECTS, PROCESSES, footprint, requiredLoads, materialCount } from './simulation.js';
import { hasPowerService, liquidIndex } from './infrastructure.js';
import { constructionStatus } from './construction-logistics.js';
import {projectLabel} from './project-names.js';
import {needMeters} from './resident-needs.js';
import {formatPower} from './basic-needs.js';
import {riverCenter} from './river-layout.js';
import {reach,treatmentFactor} from './river-reaches.js';
import {CROPS,seedId} from './crops.js';
import {stumpText} from './replanting.js';
import {CULTIVATION_KEYS} from './cultivation.js';
import {FOOD_DAYS} from './food-storage.js';
import {quantityText} from './material-measures.js';
import {receivingStock} from './stores.js';
import { depositCapacity } from './land-layout.js';
import {measuredWalks,walkMetres} from './walk-views.js';

// Walks longer than this are worth shortening. The first is one way with a load; the second is
// from a home's door, several times a day.
export const FAR_SUPPLIES=50, FAR_FROM_HOME=100;
// The straight line is worth mentioning when the way round is this much longer.
const DETOUR=1.4;

export const LENSES = [
  ['power','Power','Supply, demand and installed connections.'],
  ['water','Water','Stored water and installed pipes, by liquid.'],
  ['construction','Construction','Deliveries and assembly still needed.'],
  ['resources','Resources','Local trees and finite deposits.'],
  ['residents','Residents','Current activities and needs below 30.'],
  ['access','Access & hauling','How far residents walk from the shared supplies to each building. Point at one to see the way.'],
  ['food','Food','Food on shelves, at receiving and in transit, plus production sites.'],
  ['sanitation','Sanitation','Waste storage and installed wastewater pipes.'],
  ['work','Work','Construction, production and service jobs. Idle workplaces are optional.'],
  ['land','Land & slope','Ground elevation and local slope; building rules still apply.'],
  ['comfort','Comfort','How far residents walk from each home for daily life. Point at a home to see the ways.'],
  ['ecology','Ecology','Standing trees, queued felling, cleared trees, cultivated land, gathering sites and natural deposits.'],
  ['chains','Production chains','Potential producers and consumers of a material; lines show shared-stock relationships, not delivery routes.'],
].map(([id,name,description])=>({id,name,description}));
export const COLORS={good:'#70d6ad',warn:'#ffc76a',bad:'#ff827a',info:'#80c9ed',muted:'#c7b9a4'};
const foodIds=new Set([...Object.keys(FOOD_DAYS),'honey']);
const recipesByKind=new Map();
for(const recipe of Object.values(PROCESSES)){
  if(!recipesByKind.has(recipe.kind))recipesByKind.set(recipe.kind,[]);
  recipesByKind.get(recipe.kind).push(recipe);
}

// Bed actions list the limits for every possible input and output together.
// Planting uses one crop's seed. Amending with compost is a separate, optional job.
const bedChains=Object.keys(CROPS).map(crop=>({
  input:{[seedId(crop)]:true},output:{[crop]:true,scraps:true}
}));
bedChains.push({input:{compost:true},output:{}});
const chainRecipes=[...Object.values(PROCESSES).filter(r=>!r.bedAction),...bedChains];

const pretty=s=>String(s).replaceAll('_',' ').replaceAll('-',' ');
const stockText=items=>Object.entries(items||{})
  .filter(([id,n])=>n>0&&foodIds.has(id))
  .map(([id,n])=>`${pretty(id)} ${quantityText(id,n)}`).join(', ');

// An unattended queue, crop growth or an ordinary supply run is not a failure.
// The simulation records obstruction reasons on the job, including after the
// resident has put down a load and moved on to other work.
const obstruction=/^(?:Building switched off|Waiting for (?:power|usable water|animal drinking water|an accessible|shared carpentry|a qualified|savings)|Greywater tank is full|Storage full|Destination full|River reserve is low|Output exceeds|No reachable|No accessible|Needs |Required hand tools|Make storage space)/;
const toneFor={blocked:'bad',active:'good',queued:'info',idle:'muted'};
export function siteJobs(s,ops=(s.operations||[]).filter(o=>!o.done)){
  const sites=new Map();
  function add(site,name,job,assigned,blocked=false){
    const crew=assigned.filter(r=>!r.needTask&&!r.tentPhase&&!r.sleepUntil&&!r.outsideWork&&r.action!=='town');
    blocked ||= crew.some(r=>r.action==='blocked') || obstruction.test(job.status) || job.status?.includes('Auto-buy is off');
    const state=blocked?'blocked':crew.length||job.phase==='growing'?'active':'queued';
    const detail=[name,job.status,crew.map(r=>r.name).join(', ')].filter(Boolean).join(' · ');
    if(!sites.has(site))sites.set(site,[]);
    sites.get(site).push({state,detail});
  }
  for(const op of ops){
    const name=op.water?(op.water.service?'Waste service':'Water delivery'):PROCESSES[op.recipe]?.name||'Production';
    const off=s.infrastructure?.nodes[op.site]?.enabled===false&&!op.water&&op.phase!=='return';
    add(op.site,name,off?{status:'Building switched off'}:op,s.people.filter(r=>r.operation===op.id),off);
  }
  for(const job of s.upkeep?.jobs||[]){
    if(job.done||job.target==null)continue;
    add(job.target,job.care?'Animal care':'Upkeep',job,s.people.filter(r=>r.id===job.person&&['collect','service'].includes(r.action)));
  }
  const paths = pathRoutes(s.projects,PROJECTS.road.work);
  for(const site of s.projects){
    if(site.key==='road'&&!site.removal&&paths.get(pathId(site)).head!==site)continue;
    const def=PROJECTS[site.key];
    if(site.removal){
      add(site.id,site.removal.mode==='move'?'Moving':'Dismantling',site.removal,s.people.filter(r=>r.removalJob===site.id),site.removal.work>=site.removal.required);
    }else if(def&&site.work<def.work&&!def.natural){
      const status=constructionStatus(s,site,def,requiredLoads(site));
      add(site.id,site.key==='road'?'Laying path':'Construction',{status},s.people.filter(r=>r.job===site.id));
    }
  }
  return sites;
}
const jobDetail=jobs=>jobs.map(j=>`${j.state[0].toUpperCase()+j.state.slice(1)} · ${j.detail}`).join(' / ');
const jobTone=jobs=>toneFor[['blocked','active','queued','idle'].find(state=>jobs.some(j=>j.state===state))];

export function lensData(s,id,{liquid='fresh',material='wood',work='jobs',food='all',walks=['access','comfort'].includes(id)?measuredWalks(s,id):null}={}) {
  const marks=[],lines=[],sys=s.infrastructure||{nodes:{},links:[]};
  const projects=s.projects||[],people=s.people||[],ops=(s.operations||[]).filter(o=>!o.done);
  const upstream=new Set([material]);
  if(id==='chains'){
    // Walk recipe inputs with a visited set: recycling chains may contain cycles.
    for(const resource of upstream)for(const recipe of chainRecipes)if(recipe.output[resource])for(const input of Object.keys(recipe.input))upstream.add(input);
  }
  const mark=(p,label,detail,tone='info',size=1,routes)=>marks.push({routes,x:p.x,z:p.z,label,detail,tone,size,projectId:p.projectId,key:p.projectId!=null?`site-${p.projectId}`:p.id!=null?`actor-${p.id}`:label});
  const projectMark=(p,detail,tone='info',routes)=>{const size=footprint(p);mark({x:p.x+(size[0]-1)/2,z:p.z+(size[1]-1)/2,projectId:p.id},projectLabel(p,PROJECTS,s),detail,tone,Math.max(...size),routes);};
  if(id==='ecology'){
    for(const [key,pit] of Object.entries(s.disposal||{})){
      const free=Math.floor(pit.capacity-pit.litres);
      mark(pit,'Covered pit '+key,free+' L free · sealed waste · loads settle after 90 days',free<=0?'bad':'info');
    }
    const pumps=Object.values(sys.nodes).filter(p=>p.kind==='water-pump');
    for(const [key,r] of Object.entries(s.nature?.reaches||{})){
      const z=Number(key)*8+4,x=riverCenter((z-32)*2,s.landSeed)/2+32;
      const intakes=pumps.filter(p=>reach(p.z)===Number(key));
      if(!intakes.length&&!r.load&&r.clean>=.99)continue;
      const detail=[Math.round(r.buffer*100)+'% bank cover',Math.round(r.clean*100)+'% clean',
        r.load?'Manure runoff · retain nearby trees':r.incoming?'Manure washing in from upstream':'Recovering or protected',
        Math.round(r.quality*100)+'% aquatic health',Math.round(treatmentFactor(s,z)*100)+'% intake rate after treatment'];
      if(r.clean<.8)detail.push('After runoff stops, about '+Math.ceil(Math.log(.2/(1-r.clean))/Math.log(.952))+' h to full intake rate');
      if(r.quality<.99)detail.push('Habitat responds over months');
      if(intakes.length)detail.push('Pumps '+intakes.map(n=>'#'+n.id).join(', '));
      mark({x,z},'River rows '+(z-4)+'–'+(z+3),detail.join(' · '),r.clean<.8?'bad':r.load?'warn':'info',2);
    }
  }
  const jobs=['work','food'].includes(id)?siteJobs(s,ops):null;
  const workCounts={active:0,queued:0,blocked:0,idle:0};
  function workMark(p,available){
    const tasks=jobs.get(p.id)||(available?[{state:'idle',detail:sys.nodes[p.id]?.enabled===false?'Switched off':'No job queued'}]:[]);
    for(const task of tasks)workCounts[task.state]++;
    const shown=tasks.filter(t=>work==='jobs'?t.state!=='idle':t.state===work);
    if(!shown.length)return;
    if(p.id===0)mark(p,'Camp',jobDetail(shown),jobTone(shown));
    else projectMark(p,jobDetail(shown),jobTone(shown));
  }
  const operationText=p=>ops.filter(o=>o.site===p.id).map(o=>o.status|| (o.water?'Water service queued':`${PROCESSES[o.recipe]?.name||'Production'} queued`)).join(' · ')||p.productionStatus||'No job queued';
  if(['power','water','sanitation'].includes(id)) {
    const kinds=id==='power'?['power']:id==='sanitation'?['greywater','sewage']:[liquid];
    for(const n of Object.values(sys.nodes)) {
      const indices=kinds.map(liquidIndex).filter(i=>i>=0);
      if(id==='power'?!hasPowerService(sys,n):!indices.some(i=>n.capacity[i]>0))continue;
      let tone='good',detail;
      if(!n.enabled)tone='muted';
      if(id==='power') {
        if(n.enabled&&n.demand>0&&n.power<.99)tone='bad';
        const storage = n.battery?` · battery ${outOf(n.charge,n.battery,'kWh')}`:'';
        // A paused switch changes immediately, before the next network dispatch.
        detail = !n.enabled ? 'Switched off'+storage :
          `Enabled · demand ${formatPower(n.demand||0)} · ${n.demand>0?`${Math.round(n.power*100)}% supplied`:'no current demand'}${storage}${n.generation?` · generating ${formatPower(n.generation)}`:''}`;
      }else {
        const waste=id==='sanitation'||['greywater','sewage'].includes(liquid);
        const full=indices.some(i=>n.capacity[i]>0&&n.water[i]>=n.capacity[i]-.1);
        const filling=indices.some(i=>n.capacity[i]>0&&n.water[i]>=n.capacity[i]*.9);
        const empty=indices.every(i=>!n.water[i]);
        tone=!n.enabled?'muted':waste?(full?'bad':filling?'warn':'good'):(empty?'warn':'good');
        detail=indices.filter(i=>n.capacity[i]).map(i=>`${pretty(['fresh',,'greywater','sewage'][i])}: ${outOf(n.water[i],n.capacity[i],'L')}`).join(' · ');
        if(!n.enabled)detail+=' · Switched off';
        else if(!waste&&['coop','goat_pasture'].includes(n.kind))detail+=' · Livestock only';
      }
      const site=n.id>0&&projects.find(p=>p.id===n.id);
      const label=site?projectLabel(site,PROJECTS,s):n.id===0?'Camp':n.id===-1?'River':pretty(n.kind);
      mark({...n,projectId:site?site.id:undefined},label,detail,tone,2);
    }
    for(const l of (sys.lines||[]).filter(l=>l.work<l.required&&(l.kind==='power'?id==='power':id!=='power')))lines.push({points:[l.a,l.b],tone:'warn'});
    for(const l of sys.links.filter(l=>kinds.includes(l.kind))) {
      const a=sys.nodes[l.from],b=sys.nodes[l.to];if(!a||!b)continue;
      lines.push({points:[a,b],tone:!l.enabled?'muted':l.work<l.required?'warn':'good'});
    }
  }
  const paths = id==='construction' && pathRoutes(projects,PROJECTS.road.work);
  for(const p of projects) {
    if(paths && p.key==='road' && paths.get(pathId(p))?.head!==p)continue;
    const d=PROJECTS[p.key];if(!d)continue;
    const kind=d.kind||p.key,done=p.work>=d.work;
    const recipes=recipesByKind.get(kind)||[];
    if(p.felled){if(id==='ecology')projectMark(p,stumpText(s,p),'muted');continue;}
    if(id==='construction'&&!done)projectMark(p,constructionStatus(s,p,d,requiredLoads(p)),p.delivered<requiredLoads(p)?'warn':'good');
    if(id==='resources'&&d.natural){const recipe=recipes.find(r=>r.deposit);projectMark(p,GATHERING[p.key]?gatheringStatus(s,p):recipe?`${Math.max(0,depositCapacity(s.landSeed,p,recipe)-(p.extracted||0))} units remain`:ops.some(o=>o.site===p.id)?'Felling queued · yields raw wood':'Standing tree · yields raw wood',recipe&&(p.extracted||0)>=depositCapacity(s.landSeed,p,recipe)?'muted':'good');}
    if(id==='ecology'&&(d.natural||['garden','grove','coffee','orchard','quintal','greenhouse'].includes(kind)))projectMark(p,kind==='wild-tree'?(ops.some(o=>o.site===p.id)?'Marked for felling':'Standing tree'):GATHERING[p.key]?gatheringStatus(s,p):d.natural?'Natural deposit':'Cultivated land',ops.some(o=>o.site===p.id)&&kind==='wild-tree'?'warn':'good');
    if(id==='work')workMark(p,!d.natural&&done&&kind!=='home'&&recipes.some(r=>!r.installation&&Object.keys(r.output).length));
    if(id==='food'){
      const stock=food==='production'?'':stockText(p.stores);
      const producer=food!=='stock'&&recipes.some(r=>Object.keys(r.output).some(k=>foodIds.has(k)));
      if(stock||producer){
        const tasks=producer?jobs.get(p.id):null;
        const production=tasks?jobDetail(tasks):!producer?'':!done?'Under construction':sys.nodes[p.id]?.enabled===false?'Switched off':'No current batch';
        const detail=[stock?`On shelves · ${stock}`:'',production].filter(Boolean).join(' / ');
        projectMark(p,detail,tasks?jobTone(tasks):stock?'info':'muted');
      }
    }
    if(id==='access'&&!d.natural&&!['road','bridge'].includes(kind)){
      const walk=walks.of(p);
      if(walk===undefined)projectMark(p,'Measuring the way…','muted');
      else if(!walk)projectMark(p,'No way through on foot from the shared supplies','bad');
      else{
        const metres=walkMetres(walk),straight=Math.round(Math.hypot(walk.points.at(-1).x-walk.points[0].x,walk.points.at(-1).z-walk.points[0].z)*METRES_PER_CELL);
        projectMark(p,`${metres} m on foot from the shared supplies${metres>20&&metres>straight*DETOUR?` · ${straight} m in a straight line`:''}`,metres>FAR_SUPPLIES?'warn':'info',[{points:walk.points,label:`${metres} m`}]);
      }
    }
    if(id==='comfort'&&['home','kitchen','eco_toilet','wash-station',...leisure].includes(kind)) {
      const daily=kind==='home'&&done&&!p.removal,found=daily&&walks.of(p);
      if(daily&&!found)projectMark(p,'Measuring the ways…','muted');
      else if(daily){
        const far=w=>w.walk&&walkMetres(w.walk)>FAR_FROM_HOME;
        const place=w=>{
          // Until the ways are measured again, one may still lead to a building that was just removed.
          const site=projects.find(q=>q.id===w.site),name=w.site===0?'camp':site?projectLabel(site,PROJECTS,s):w.name;
          return name?` (${name})`:'';
        };
        const detail=found.map(w=>`${w.kind} ${w.home?'at home':w.walk?`${walkMetres(w.walk)} m${place(w)}`:w.blocked?'no way there on foot':'none available'}`);
        projectMark(p,'On foot · '+detail.join(' · '),found.some(w=>!w.walk&&w.kind!=='leisure')?'bad':found.some(w=>!w.walk||far(w))?'warn':'good',
          found.filter(w=>w.walk&&!w.home).map(w=>({points:w.walk.points,label:`${w.kind} ${walkMetres(w.walk)} m`})));
      }else projectMark(p,`${pretty(kind)} · ${!done?'Under construction':sys.nodes[p.id]?.enabled===false?'Switched off':'Built'} · inspect for service details`,done?'good':'warn');
    }
    if(id==='chains') {
      const chains=CULTIVATION_KEYS.includes(p.key)?bedChains:recipes;
      const produces=chains.some(r=>r.output[material]),consumes=chains.some(r=>r.input[material])||(!done&&d.materials?.[material]);
      const inputs=chains.flatMap(r=>Object.keys(r.output)).filter(k=>k!==material&&upstream.has(k));
      if(produces||consumes||inputs.length){
        const role=[produces?'Potential producer':'',consumes?'Consumer':'',inputs.length?`Upstream source: ${[...new Set(inputs)].map(pretty).join(', ')}`:''].filter(Boolean).join(' / ');
        const tone=produces?'good':consumes?'warn':'info';
        projectMark(p,`${role} · ${done?operationText(p):'Under construction'}`,tone);
        // Upstream trees remain marked without drawing a fan of unrelated-material links.
        if(produces||consumes)lines.push({points:[s.stock,p],tone});
      }
    }
  }
  if(['residents','comfort','access'].includes(id))for(const r of people) {
    if (isAway(r)) continue;
    // needMeters initializes missing needs, so pass a presentation copy.
    const needs=needMeters({...r,needs:{...r.needs}}).filter(([,v])=>v<30);
    mark(r,r.name,`${pretty(r.action||'idle')}${r.needBlocked?` · ${r.needBlocked}`:''}${needs.length?' · '+needs.map(([k,v])=>`${pretty(k)} ${Math.round(v)}%`).join(', '):' · no needs below 30'}`,needs.length?'bad':'good');
    if(id==='access'&&r.walk?.length)lines.push({points:[r,...r.walk.map(p=>Array.isArray(p)?{x:p[0],z:p[1]}:p)],tone:r.cargo?'warn':'info'});
  }
  if(id==='chains')mark(s.stock,'Shared supplies',`${pretty(material)}: ${materialCount(s,material)}`,'info',3);
  if(id==='food'&&food!=='production'){
    const dock=stockText(receivingStock(s,PROJECTS));
    if(dock)mark(s.stock,'Receiving',dock,'info',3);
    for(const r of people){
      const run=r.stockRun;
      if(run?.picked&&foodIds.has(run.id))mark(r,r.name,`In transit · ${stockText({[run.id]:run.n})}`,'info');
    }
  }
  if(id==='work'){
    if(sys.nodes[0])workMark(sys.nodes[0],false);
    marks.sort((a,b)=>['bad','good','info','muted'].indexOf(a.tone)-['bad','good','info','muted'].indexOf(b.tone));
    return {marks,lines,workCounts};
  }
  return {marks,lines};
}
