// Replays the 34438f04 Story schedule on the current checkout. Legacy agreement-free start.
// Run from project root. Daily readings go to stdout, snapshots to artifacts/ecovila.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const charter=process.argv.includes('--charter');
const dir='artifacts/ecovila/'+(charter?'charter':'legacy');
await mkdir(dir,{recursive:true});
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const games = ['camp','no-shopping','recover','jobs','build','garden','rainfed','roda','paraty','paraty-buy','paraty-no-jobs'];
const [game = 'no-shopping', count = '7', pace = 'fast'] = process.argv.slice(2);
const days = Number(count);
if (!games.includes(game) || !['fast','paced','exact'].includes(pace) || !Number.isInteger(days) || days < 1 || days > 365) {
  throw Error('Choose one of '+games.join(', ')+', then 1 to 365 days and fast, paced or exact.');
}
const load = file => import(pathToFileURL(resolve('web/v02/weekend', file+'.js')).href);
const {save,restoreWithReason,createWeekend,prepareCamp,beginArrival,skipArrival,arrangeGear,
  enableFastNavigation,PROJECTS,plan,planField} = await load('simulation');
const {createEcovillage,ECOVILLAGES} = await load('ecovillages');
const {DEFAULT_SETTINGS,registerWorld,applySettings} = await load('world-settings');
const {foodPortions} = await load('food-storage');
const {ensureNaturalLand} = await load('natural-resources');
const {skipDays} = await load('time-skip');
const {found,authorize}=await load('commons');
const {setFoodPlan}=await load('community-actions');
const {setShift} = await load('shift-roster');
const {goalView} = await load('goals-ui');
const seed = 42, settings = {...DEFAULT_SETTINGS,coast:'ocean'};
const paraty = game.startsWith('paraty');
if (!paraty) registerWorld(seed, settings);
const created = paraty ? createEcovillage(ECOVILLAGES[0],'story') :
  beginArrival(applySettings(prepareCamp(createWeekend(seed)),settings));
const opening=save(created);
const shared=dir+'/paraty-opening.json';
if(game==='paraty')await writeFile(shared,opening);
const matching=paraty&&game!=='paraty'?await readFile(shared,'utf8'):opening;
const {state:s,reason}=restoreWithReason(matching);
if (!s) throw Error(reason);
enableFastNavigation(s);
ensureNaturalLand(s,PROJECTS);
if (!paraty) {
  skipArrival(s);
  if (!arrangeGear(s)) throw Error('Auto-layout failed.');
}
if (['no-shopping','recover'].includes(game)) s.emergencyFood = false;
if (game === 'paraty-buy') s.emergencyFood=true;
if (game === 'paraty-no-jobs') for (const r of s.people) setShift(s,r,0);
if (['jobs','build','garden','rainfed','roda'].includes(game)) {
  for (const id of ['bento','nina']) setShift(s,s.people.find(r=>r.id===id),8);
}
// Opening switches and the first roster are part of this scenario's initial conditions.
if(charter&&!found(s))throw Error('Could not found community');
function delegate(){
  for(const p of s.commons.queue)if(['field','remedy','foodPlan'].includes(p.type)&&!p.delegate&&!p.failure){
    const issue=authorize(s,p,false);
    if(issue)throw Error(issue);
  }
}
if (['build','garden','rainfed','roda'].includes(game)) {
  const blueprints = [['gathering',36,-14],['table-canopy',36,-17],['tarp-stores',33,-11],['camp-kitchen',37,-10],['rain-barrel',31,-8]];
  for (const [key,x,z] of blueprints) {
    const error = plan(s,key,x,z);
    if (error) throw Error(key+' '+error);
  }
  if (['garden','rainfed','roda'].includes(game)) {
    const error = planField(s,39,-13,[6,6],0,{crops:['radish','greens'],rotation:'alternate',...(charter&&game==='rainfed'?{irrigation:false}:{})});
    if(charter){
      if(!s.commons.queue.some(p=>p.type==='field'))throw Error('Missing disputed plot: '+error);
      delegate();
    }else if (error) throw Error(error);
  }
}
if (!charter&&game==='rainfed') {
  const {configureBed} = await load('simulation');
  const field = s.projects.find(p=>p.key==='field');
  for (const bed of field.cultivation.beds) {
    const error = configureBed(s,field.id,bed.id,{irrigation:false});
    if (error) throw Error(error);
  }
}
const {undecided,choose} = await load('roda-choices');
const replies = [];
const home = {seconds:0, under15:0, under15WhileFetchingOrEating:0, emptyPantrySeconds:0, minPortions:Infinity};
// Observe once per simulation second. Do not use Advance days' optional auto-stops.
const watch = {crossing() {
  const portions = foodPortions(s);
  home.minPortions = Math.min(home.minPortions,portions);
  if (portions===0) home.emptyPantrySeconds++;
  for (const r of s.people) {
    if (r.outsideWork?.phase==='away' || r.action==='town' || r.canoe) continue;
    home.seconds++;
    if (r.needs.hunger>=15) continue;
    home.under15++;
    if (r.needTask?.kind==='hunger') home.under15WhileFetchingOrEating++;
  }
  return [];
}};
function show(day) {
  const v = goalView(s);
  const j = s.fieldNotes, rows = j?.days||[];
  const sum = key => rows.reduce((a,b)=>a+Number(b[key]),0);
  const total = key => sum(key)+(j?.[key]||0);
  const beds = s.projects.flatMap(p=>p.cultivation?.beds||[]);
  const crops = {};
  for (const b of beds) crops[b.crop]=(crops[b.crop]||0)+1;
  console.log(JSON.stringify({game,pace,day,people:s.people.length,money:s.money,portions:foodPortions(s),
    charter,fields:s.projects.filter(p=>p.key==='field').map(p=>p.fieldSize),closedDay:j?.days?.at(-1),mealCount:total('meals'),imports:total('imports'),cropAndOrchardHarvest:total('harvest'),
    hungryDays:sum('hungry'),powerShortageDays:sum('unmet'),localShare:v.localShare,powerShare:v.powerShare,
    fourWeekMargin:v.margin,fullness:s.people.map(r=>r.needs.hunger),ill:s.people.filter(r=>r.wellbeing?.ill).map(r=>r.name),
    goalTimes:s.goals?.done,finance:s.finances?.categories,spoiled:s.foodStorage?.spoiled,meters:s.infrastructure?.account,
    croppedBeds:crops,home:day&&pace!=='exact'?home:undefined}));
}
await writeFile(dir+'/'+game+'-start.json',save(s));
show(0);
for (let d=1; d<=days; d++) {
  if (game==='recover' && d===11){
    if(charter){setFoodPlan(s,'emergencyFood',true);delegate();}
    else s.emergencyFood=true;
  }
  if (game==='roda') {
    for (const item of undecided(s).filter(i=>i.topic==='water')) {
      const error = choose(s,item,'haul',PROJECTS);
      if(error&&charter&&s.commons.queue.some(p=>p.type==='remedy'))delegate();
      else if (error) throw Error(error);
      replies.push(d-1);
    }
  }
  await skipDays(s,1,{fast:pace==='fast',exact:pace==='exact',yieldControl:()=>{},watch:pace==='exact'?undefined:watch});
  show(d);
  if(game==='recover'&&d===10)await writeFile(dir+'/recovery-crisis.json',save(s));
}
await writeFile(dir+'/'+game+'-end.json',save(s));
console.log(JSON.stringify({game,pace,replies,log:s.log,events:s.fieldNotes.entries.filter(e=>e.kind!=='arrival'),saveError:restoreWithReason(save(s)).reason}));
