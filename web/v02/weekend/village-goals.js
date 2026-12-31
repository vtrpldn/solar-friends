// What to aim for next, from the first evening to a village that feeds itself. Goals are outcomes
// read from the village as it stands: nothing is locked behind them, any order works, and a village
// saved before they existed starts with whatever it has already achieved ticked off.
import {openingProgress} from './opening.js';
import {tendedProjects} from './wild-land.js';
import {calendar} from './weather.js';
import {rosterWages} from './shift-roster.js';
import {brl} from './money.js';
import {everyday,recentDays as recentMoney} from './finances.js';

const today=s=>calendar(s.time).absoluteDay;
const count=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
const WEEK=7;
const FOOD_KINDS=['coop','goat_pasture','orchard','quintal','fishing-pier','apiary','greenhouse'];
const TANK_KINDS=['well','water-storage','rain-barrel','groundwater-well'];

// Complete recorded days, newest last. A break in the record ends the run.
function recentDays(s,n){
  const days=s.fieldNotes?.days||[], run=[];
  if(s.fieldNotes?.day!==undefined&&days.at(-1)?.day!==s.fieldNotes.day-1)return run;
  for(let i=days.length-1;i>=0&&run.length<n;i--){
    if(run.length&&days[i].day!==run[0].day-1)break;
    run.unshift(days[i]);
  }
  return run;
}
const steps=(have,of,text)=>({have:Math.max(0,Math.min(have,of)),of,text});

// `v` is the view built by look(). Each goal: is it reached, how far along, and where to act.
// act: {build:key} starts placing, {screen,options} opens an Almanac page, {roster:true} opens shifts.
export const CHAPTERS=[
  {id:'settle',title:'Settle in',goals:[
    {id:'seats',title:'Somewhere to sit together',why:'A table where everyone can eat and plan.',done:v=>v.opening.gathering,act:{build:'gathering',label:'Place a gathering place'}},
    {id:'roof',title:'A dry place for the rain',why:'A canopy or shelter keeps everyone going when the weather turns.',done:v=>v.opening.shelter,act:{build:'table-canopy',label:'Place a table canopy'}},
    {id:'stores',title:'Cover the supplies',why:'Crates off the ground and out of the rain, right beside camp.',done:v=>v.opening.supplies,act:{build:'tarp-stores',label:'Place tarp-covered supplies'}},
    {id:'stove',title:'A stove for your own food',why:'Meals come from your supplies for now. Once you harvest, a stove turns crops into meals for far less than groceries.',done:v=>v.has(['kitchen','camp-kitchen']),act:{build:'camp-kitchen',label:'Place a camp kitchen'}},
    {id:'income',title:'Decide who earns in town',why:'Without wages, groceries come out of savings every day.',done:v=>v.wages>0||v.sales>=v.groceries,
      progress:v=>steps(v.wages,v.groceries,brl(v.wages)+' of about '+brl(v.groceries)+' a week in groceries'),act:{roster:true,label:'Plan town shifts'}},
  ]},
  {id:'feed',title:'Feed ourselves',goals:[
    {id:'sow',title:'Sow a first field',why:'Radishes are ready in about four weeks, greens in six or seven.',done:v=>v.sown||v.harvested,act:{build:'field',label:'Draw a field'}},
    {id:'water',title:'Keep water at camp',why:'A tank or rain barrel saves the walk to the river, for people and crops.',done:v=>v.has(TANK_KINDS),act:{build:'rain-barrel',label:'Place a rain barrel'}},
    {id:'second',title:'A second source of food',why:'Hens, fruit trees or a canoe bring in food between harvests.',done:v=>v.has(FOOD_KINDS),act:{build:'coop',label:'Place a chicken coop'}},
    {id:'steady',title:'A week without a hungry day',why:'Seven full days in a row with food in reach of everyone.',done:v=>v.fedDays>=WEEK,
      progress:v=>steps(v.fedDays,WEEK,v.fedDays+' of '+WEEK+' days'),act:{screen:'food',label:'Review food'}},
    {id:'harvest',title:'Bring in a first harvest',why:'Vegetables from your own soil, cooked on your own stove.',done:v=>v.harvested,
      progress:v=>v.ripeness==null?null:steps(v.ripeness,1,'Ripest bed '+Math.floor(v.ripeness*100)+'% grown'),act:{screen:'food',label:'See the fields'}},
  ]},
  {id:'room',title:'Make room for more',goals:[
    {id:'saving',title:'Save for a first home',why:'Keep a week of groceries aside and pay for the rest.',done:v=>v.homes>0||v.homeCost>0&&v.money>=v.homeCost+v.groceries,
      progress:v=>v.homeCost>0?steps(v.money,v.homeCost+v.groceries,brl(v.money)+' of '+brl(v.homeCost+v.groceries)+paceText(v)):null,act:{screen:'finances',label:'See finances'}},
    {id:'home',title:'Raise the first home',why:'Real walls, a real bed. The cheapest plan sleeps one; making materials here lowers the bill.',done:v=>v.homes>0,act:{category:'Homes & shelter',label:'Compare homes'}},
    {id:'neighbours',title:'Bring the neighbours over',why:'A mutirão, a course or a festa. Days of work are lent and returned between farms.',done:v=>v.met,act:{screen:'neighbours',label:'Open Neighbours'}},
    {id:'newcomer',title:'Welcome someone new',why:'A spare bed in a home lets you answer a letter.',done:v=>v.joined||v.people>v.founders,act:{screen:'neighbours',label:'Read the letters'}},
  ]},
  {id:'stand',title:'Stand on our own feet',goals:[
    {id:'local',title:'Grow half of what we eat',why:'Over seven days, serve village crops in at least half the portions eaten.',done:v=>v.localShare>=.5,
      progress:v=>v.localShare==null?null:steps(v.localShare,.5,Math.round(v.localShare*100)+'% grown here in the last seven days'),act:{screen:'food',label:'Review food'}},
    {id:'power',title:'Make our own power',why:'Over seven days, supply all electricity consumed from local sources.',done:v=>v.powerShare>=1,
      progress:v=>v.powerShare==null?null:steps(v.powerShare,1,Math.round(v.powerShare*100)+'% supplied locally'),act:{screen:'power',label:'Review power'}},
    {id:'beds',title:'A bed for everyone',why:'The tents were only ever for now.',done:v=>v.housed>=v.people,
      progress:v=>steps(v.housed,v.people,v.housed+' of '+count(v.people,'resident')+' housed'),act:{category:'Homes & shelter',label:'Compare homes'}},
    {id:'black',title:'Four weeks in the black',why:'Earn more than everyday life costs over 28 days. Building does not count.',done:v=>v.margin!=null&&v.margin>0,
      progress:v=>v.margin==null?steps(v.ledgerDays,28,v.ledgerDays+' of 28 days recorded'):steps(v.margin>0?1:0,1,brl(v.margin)+' over 28 days'),act:{screen:'finances',label:'See finances'}},
  ]},
];
const ALL=CHAPTERS.flatMap(c=>c.goals);

// Only a promise the current week supports: savings growing at today's wages and grocery bill.
// The pace is what a full week really left over, the same average Finances shows. Until there is
// one, it is the roster's wages against buying every meal.
function paceText(v){
  const missing=v.homeCost+v.groceries-v.money, weekly=v.weekly??v.wages-v.groceries;
  if(missing<=0)return '';
  if(weekly<=0)return ' · savings are not growing yet';
  const weeks=Math.ceil(missing/weekly);
  return ' · about '+count(weeks,'week')+' at this pace';
}

// Everything the goals ask about, read once. `prices` = {homeCost, dailyGroceries, money}.
export function look(s,defs,prices){
  const tended=tendedProjects(s,defs), sites=tended.filter(p=>!p.removal&&p.work>=defs[p.key].work);
  const kinds=new Set(sites.map(p=>defs[p.key].kind));
  const beds=sites.flatMap(p=>p.cultivation?.beds||[]);
  const j=s.fieldNotes, week=recentDays(s,WEEK), full=week.length===WEEK;
  let fedDays=0;
  for(let i=week.length-1;i>=0&&week[i].complete&&!week[i].hungry&&!week[i].dining?.missed;i--)fedDays++;
  const portions=week.reduce((n,d)=>n+Object.values(d.diet||{}).reduce((a,b)=>a+b,0),0);
  const grown=week.reduce((n,d)=>n+(d.diet?.grown||0),0);
  const measured=full&&week.every(d=>d.complete&&d.diet&&!d.diet.unknown);
  const interval=recentDays(s,WEEK+1);
  const used=interval.length===8?interval.at(-1).used-interval[0].used:0;
  const imported=interval.length===8?interval.at(-1).grid-interval[0].grid:0;
  const ledger=s.finances, start=today(s)-28;
  const since=ledger?calendar(ledger.dailySince??ledger.since??0).absoluteDay+1:today(s);
  const cash=(from,keep)=>(ledger?.daily||[]).filter(d=>d.day>=from&&d.day<today(s))
    .reduce((n,d)=>n+Object.entries(d.categories).reduce((m,[k,c])=>keep(k)?m+c:m,0),0)/100;
  const money=ledger?recentMoney(s,WEEK):{days:0};
  const growing=beds.filter(b=>['growing','harvestable'].includes(b.stage));
  return {
    opening:openingProgress(s,defs,tended),
    has:list=>list.some(k=>kinds.has(k)),
    // Someone may have left, so a head count alone would miss a newcomer.
    people:s.people.length,founders:s.foundingCount??5,joined:s.people.some(r=>r.joinedWeek!==undefined),
    homes:sites.filter(p=>defs[p.key].kind==='home').length,
    housed:s.people.filter(r=>r.home!=null).length,
    wages:Math.max(rosterWages(s),cash(today(s)-WEEK,k=>k==='contributions')),sales:cash(today(s)-WEEK,k=>k==='sales'),
    groceries:prices.dailyGroceries*WEEK,weekly:money.days===WEEK?money.mean*WEEK:null,homeCost:prices.homeCost,money:prices.money,
    sown:growing.length>0,ripeness:growing.length?Math.max(...growing.map(b=>b.stage==='harvestable'?1:b.growth)):null,
    harvested:!!j&&(j.harvest>0||j.days.some(d=>d.harvest>0)),
    fedDays,met:s.community?.guestsHosted>0,
    localShare:measured&&portions?grown/portions:null,
    powerShare:used>0&&imported>=0&&interval.slice(1).every(d=>d.complete)?Math.max(0,Math.min(1,1-imported/used)):null,
    ledgerDays:Math.max(0,Math.min(28,today(s)-since)),
    margin:since<=start?cash(start,everyday):null,
  };
}

const active=s=>s.mode!=='sandbox'&&s.stage==='playing';
export const reached=(s,id)=>s.goals?.done[id]!==undefined;
// Reached goals stay reached. Returns the ones that are new; the first look at an older village
// records what it has already done without announcing any of it.
export function noteGoals(s,view){
  if(!active(s))return [];
  const quiet=!s.goals&&today(s)>0;
  const goals=s.goals??={version:1,done:{}}, fresh=[];
  goals.evidence=1;
  for(const g of ALL)if(goals.done[g.id]===undefined&&g.done(view)){goals.done[g.id]=s.time;fresh.push(g);}
  return quiet||s.commons?[]:fresh;
}
// The chapter to show: the first with anything left to do, or null once every goal is met.
export function currentChapter(s,view){
  if(!active(s))return null;
  for(const [index,chapter] of CHAPTERS.entries()){
    const goals=chapter.goals.map(g=>({...g,reached:reached(s,g.id)||g.done(view),at:view&&g.progress?.(view)}));
    if(goals.some(g=>!g.reached))return {...chapter,index,of:CHAPTERS.length,goals,left:goals.filter(g=>!g.reached).length};
  }
  return null;
}
export function chapterFinished(s,goal){
  const chapter=CHAPTERS.find(c=>c.goals.some(g=>g.id===goal.id));
  return chapter.goals.every(g=>reached(s,g.id))?{chapter,next:CHAPTERS.find(c=>c.goals.some(g=>!reached(s,g.id)))}:null;
}
export function validGoals(s){
  const g=s.goals;
  if(g===undefined)return true;
  return !!g&&g.version===1&&(g.evidence===undefined||g.evidence===1)&&
    (g.archived===undefined||g.archived&&typeof g.archived==='object'&&!Array.isArray(g.archived)&&Object.entries(g.archived).every(([id,t])=>ALL.some(x=>x.id===id)&&Number.isFinite(t)&&t>=0&&t<=s.time))&&!!g.done&&typeof g.done==='object'&&!Array.isArray(g.done)&&(g.hidden===undefined||typeof g.hidden==='boolean')&&
    Object.entries(g.done).every(([id,t])=>ALL.some(x=>x.id===id)&&Number.isFinite(t)&&t>=0&&t<=s.time);
}
