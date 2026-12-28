import assert from 'node:assert/strict';
import {PROJECTS,plan,supplyRun,tick,save,restore,enableFastNavigation,requiredLoads} from '../web/v02/weekend/simulation.js';
import {dayShiftOffer,requestDayShift,cancelDayShift} from '../web/v02/weekend/outside-work.js';
import {attend,ensureCommunity,planEvent,planError,cancelEvent,eventSites,eventDays,communityVisitors,communityStep,clock as calendar,bookFavour,favourError,maxHelpers,maxGuests,weeklyLetters,validCommunity,COURSE_FEE,COURSE_FEE_NO_LUNCH,HELPER_PACE,RAIN_PACE,mutiraoShare} from '../web/v02/weekend/village-life.js';
import {FARMS,farmOf,daysOwed,daysOwedToVillage,busyWith,handsFor,farmsStep} from '../web/v02/weekend/neighbours.js';
import {DAY,HOUR} from '../web/v02/weekend/weather.js';
import {village,advance} from './fixtures.mjs';

// A sandbox village with a fire circle, a classroom and a house still to build.
let {s}=village({sandbox:true});
const place=(key)=>{let error='none';for(let z=30;z<60&&error;z++)for(let x=36;x<70&&error;x++)error=plan(s,key,x,z);assert.equal(error,'',key);return s.projects.at(-1);};
const fire=place('fire-circle'),classroom=place('outdoor-classroom');
s.instantBuild=false;const house=place('house');house.delivered=requiredLoads(house);
assert(fire.work>=PROJECTS['fire-circle'].work&&house.work<PROJECTS.house.work);
const c=ensureCommunity(s);assert.equal(c.goodwill,undefined,'no score');assert.equal(maxHelpers(s,5),9,'each farm lends every hand once');assert.equal(maxGuests(s),13);
const until=(day,hour)=>{while(calendar(s.time).absoluteDay<day||calendar(s.time).hour<hour)tick(s,1);};
const reload=()=>{assert(validCommunity(s,PROJECTS));const next=restore(save(s));assert(next,'village with community events saves and loads');s=next;enableFastNavigation(s);return s;};
const history=()=>s.community.history[0];

// Planning rules.
assert.deepEqual(eventDays(s,'mutirao',2),[5,6]);assert.equal(eventDays(s,'festa',1)[0],0,'a festa can still be called for this evening');
assert.deepEqual(eventSites(s,'mutirao',PROJECTS).map(p=>p.id),[house.id]);
assert.match(planError(s,'mutirao',{site:fire.id,day:5,guests:3},PROJECTS),/still being built/);
assert.match(planError(s,'mutirao',{site:house.id,day:3,guests:3},PROJECTS),/Saturday or Sunday/);
assert.match(planError(s,'mutirao',{site:house.id,day:5,guests:10},PROJECTS),/between 2 and 9/);
assert.match(planError(s,'mutirao',{site:house.id,day:5,farms:[]},PROJECTS),/which farms/);
assert.match(planError(s,'course',{site:fire.id,day:5,teacher:'nina'},PROJECTS),/classroom or community hall/);
assert.match(planError(s,'course',{site:classroom.id,day:5},PROJECTS),/who teaches/);
assert.match(planError(s,'festa',{site:classroom.id,day:2,guests:2},PROJECTS),/gathering place/);
assert.match(planError(s,'festa',{site:fire.id,day:2,guests:4},PROJECTS),/which farms/);
assert.equal(planEvent(s,'festa',{site:fire.id,day:2,farms:['acude']},PROJECTS),'');assert.deepEqual(s.community.events[0].farms,{acude:3});
assert.match(planError(s,'festa',{site:fire.id,day:2,guests:0},PROJECTS),/already planned/);
assert(cancelEvent(s,s.community.events[0].id,()=>{}));assert.equal(daysOwed(s),0,'calling off ahead of time costs nothing');

// Mutirão on Saturday: neighbours add work, stop short of finishing, and the village owes each a day.
assert.equal(planEvent(s,'mutirao',{site:house.id,day:5,farms:['boa-vista']},PROJECTS),'');
assert.deepEqual(s.community.events[0].farms,{'boa-vista':4});
assert.equal(maxHelpers(s,6),5,'people already asked for are not asked twice');
until(5,7.9);const before=s.projects.find(p=>p.id===house.id).work;assert.equal(communityVisitors(s).length,0);
{const coming=communityVisitors(s,PROJECTS);assert.equal(coming.length,4,'they are on the track before eight');assert(coming.every(v=>v.arrive>0&&v.farm==='boa-vista'));}
until(5,10);reload();
assert.equal(communityVisitors(s).length,4);assert(communityVisitors(s).every(v=>Number.isFinite(v.x)&&Number.isFinite(v.z)&&v.pose));
until(5,16.2);
const built=s.projects.find(p=>p.id===house.id);assert(built.work-before>=Math.min(PROJECTS.house.work*.97-before,6*HOUR*4*HELPER_PACE)-1,'neighbours added their hours');
assert.equal(farmOf(s,'boa-vista').owed,4,'a day for each person who came');assert.equal(daysOwed(s),4);assert.match(history().text,/Mutirão over: 4 neighbours/);assert.match(history().text,/owes Sítio Boa Vista 4 days/);
assert.match(handsFor(s,'boa-vista',6).why,/You owe them 4 days/);assert.match(farmOf(s,'boa-vista').log[0].text,/4 people worked at your mutirão/);assert.equal(communityVisitors(s).length,0);
assert(s.people.every(r=>r.mind?.memories.some(m=>/mutirão/.test(m.text))),'everyone remembers the mutirão');

// A friend returns the day: away for a working day, unpaid, and the debt is cleared.
const helper=s.people[1];assert.equal(favourError(s,helper,'boa-vista'),'');assert.match(favourError(s,helper,'nowhere'),/Choose a farm/);assert(bookFavour(s,helper,'boa-vista'));
assert.match(favourError(s,helper,'acude'),/already booked/);
let left=false,away=0;for(let i=0;i<2*DAY&&farmOf(s,'boa-vista').owed===4;i++){tick(s,1);const gone=s.people[1].outsideWork?.favour===true;left||=gone;away+=gone?1:0;if(away===1500)reload();}
assert(away>8*HOUR,'a full working day away');
assert(left,'the friend left for the neighbour’s land');assert.equal(farmOf(s,'boa-vista').owed,3);assert(farmOf(s,'boa-vista').known,'a returned day is remembered');
assert.equal(handsFor(s,'boa-vista',12).hands,4,'they lend twice over to people who return days');

// Sunday roda: the friends sit together and what they say is kept.
until(7,1);assert(s.community.history.some(h=>h.kind==='roda'),'a roda was held on Sunday');
assert(s.community.minutes&&s.community.minutes.day===6);

// Festa on a weekday evening: friends and neighbours gather, and the family is known afterwards.
assert.equal(planEvent(s,'festa',{site:fire.id,day:9,farms:['boa-vista']},PROJECTS),'');
until(9,19);assert.equal(communityVisitors(s).length,6);
const festa=s.community.events.find(e=>e.kind==='festa');assert(Object.keys(festa.present||{}).length>=3,'most friends came to the festa');
let gathered=false;for(let i=0;i<60&&!gathered;i++){tick(s,1);gathered=s.people.some(r=>r.needTask?.kind==='gather');}assert(gathered,'friends keep returning to the festa between breaks');reload();
until(9,21.2);assert.match(history().text,/festa is over: 6 neighbours came from Sítio Boa Vista/);assert.match(farmOf(s,'boa-vista').log[0].text,/ate at your table/);
assert.equal(weeklyLetters(s),4,'guests carry word of the village');

// Weekend course: the teacher stays with the class and the fees reach savings.
assert.equal(planEvent(s,'course',{site:classroom.id,day:12,teacher:'nina'},PROJECTS),'');
assert.match(planError(s,'course',{site:classroom.id,day:13,teacher:'luz'},PROJECTS),/within a fortnight/);
until(12,11);s.people.find(r=>r.id==='nina').energy=100; // A rested teacher: this is about the course, not her nap.
const course=s.community.events.find(e=>e.kind==='course');assert(course.here>=2&&course.here<=12);assert.equal(communityVisitors(s).length,course.here);
until(12,15.2);assert.match(history().text,/Course finished\. \d+ participants/);assert.equal(s.community.coursesHeld,1);assert.equal(weeklyLetters(s),5);
assert.match(planError(s,'course',{site:classroom.id,day:19,teacher:'luz'},PROJECTS),/one course a fortnight/);
console.log('PASS planning rules, mutirão work and debt, returned favour, weekly roda, festa and a taught course in a living village');

// Money and food are settled exactly, in a story village.
{const story={time:3*HOUR,stage:'playing',mode:'story',money:100,landSeed:7,materials:{meals:5},wood:5,people:[{id:'nina',name:'Nina',needs:{}}],projects:[{id:1,key:'outdoor-classroom',x:40,z:40,work:PROJECTS['outdoor-classroom'].work}],operations:[],log:[]};
 const lines=[],api={say:(_,t)=>lines.push(t),ready:()=>true};
 ensureCommunity(story).events.push({id:1,kind:'course',site:1,day:0,guests:0,teacher:'nina',phase:'planned'});story.community.nextId=2;story.community.coursesHeld=5;
 story.foodStorage={version:1,lots:{meals:[{n:5,expires:1e9}]},spoiled:{}};
 communityStep(story,1,PROJECTS,api);const e=story.community.events[0];assert.equal(e.phase,'running');assert(e.here>5);const here=e.here;
 e.taught=6*HOUR;story.time=e.until;communityStep(story,1,PROJECTS,api);
 assert.equal(story.materials.meals,0,'participants ate what there was');assert.equal(story.money,100+(here-5)*COURSE_FEE_NO_LUNCH+5*COURSE_FEE,'each participant pays for their own lunch');
 assert.equal(story.finances.categories.courses,(here-5)*COURSE_FEE_NO_LUNCH+5*COURSE_FEE);assert(COURSE_FEE>COURSE_FEE_NO_LUNCH);
 // A teacher who is not there loses the course, and nobody tells their friends about it.
 story.community.events.push({id:2,kind:'course',site:1,day:0,guests:0,teacher:'nina',phase:'running',until:story.time,centre:{x:40,z:40,radius:2},here:6,taught:HOUR});story.community.nextId=3;
 const money=story.money;communityStep(story,1,PROJECTS,api);assert.equal(story.money,money);assert.equal(story.community.coursesHeld,6);assert.match(lines.at(-1),/fell apart/);
 // A mutirão with lunch for only some: the rest go home, and it is remembered.
 story.projects.push({id:2,key:'house',x:50,z:50,work:0});story.materials.meals=2;story.foodStorage.lots.meals=[{n:2,expires:1e9}];
 story.community.events.push({id:3,kind:'mutirao',site:2,day:0,guests:5,farms:{'boa-vista':3,acude:2},phase:'running',until:story.time+HOUR,centre:{x:50,z:50,radius:2},here:5,worked:0});story.community.nextId=4;
 communityStep(story,1,PROJECTS,api);const m=story.community.events.find(e=>e.id===3);assert.equal(m.here,2);assert.equal(m.unfed,3);assert.equal(story.materials.meals,0);
 story.time=m.until;communityStep(story,1,PROJECTS,api);assert.equal(farmOf(story,'boa-vista').owed,3);assert.equal(farmOf(story,'acude').owed,2,'the day is owed to those sent home hungry too');
 assert(validCommunity(story,PROJECTS));farmOf(story,'acude').owed=.5;assert(!validCommunity(story,PROJECTS));}
// The farms' own year: a farm in its heavy weeks lends nobody and asks for hands. Days it is owed
// and does not get are held against the village; a favour asked and not given is not.
{const quiet={time:0,stage:'playing',mode:'story',landSeed:7,people:[{id:'nina',name:'Nina'}],projects:[],materials:{},log:[]},lines=[],say=(_,t)=>lines.push(t);
 const jan10=70,jan21=81;assert.equal(busyWith('acude',jan10-1),null);assert.equal(busyWith('acude',jan10).until,jan21);assert.equal(busyWith('acude',jan21+1),null);
 for(const id of Object.keys(FARMS))for(const [month,from,to] of FARMS[id].busy)assert(month>=0&&month<12&&from>=1&&to<=28&&to>from);
 ensureCommunity(quiet).roda=false;farmOf(quiet,'acude').owed=2;
 quiet.time=jan10*DAY;farmsStep(quiet,say);assert.deepEqual(farmOf(quiet,'acude').ask,{until:jan21,days:2,why:'pulling and threshing beans',owed:true});assert.match(lines.at(-1),/Açude.*asks for 2 days of the work you owe/);
 assert.equal(handsFor(quiet,'acude',jan10+1).hands,0);assert.match(handsFor(quiet,'acude',jan10+1).why,/threshing beans until Day 82/);
 assert.equal(favourError(quiet,quiet.people[0],'acude'),'');assert(validCommunity(quiet,PROJECTS));
 quiet.time=(jan21+1)*DAY;farmsStep(quiet,say);assert(farmOf(quiet,'acude').letDown);assert.match(lines.at(-1),/will not lend hands again/);
 assert.match(handsFor(quiet,'acude',jan21+5).why,/nobody came/);
 // Paying the debt off mends it.
 const {dayReturned}=await import('../web/v02/weekend/neighbours.js');dayReturned(quiet,'acude',quiet.people[0]);assert(farmOf(quiet,'acude').letDown);dayReturned(quiet,'acude',quiet.people[0]);assert(!farmOf(quiet,'acude').letDown);
 assert.equal(handsFor(quiet,'acude',jan21+5).hands,2);
 // A farm that is owed nothing asks for one day and owes it back.
 const feb5=96;quiet.time=feb5*DAY;farmsStep(quiet,say);assert.deepEqual(farmOf(quiet,'boa-vista').ask,{until:feb5+13,days:1,why:'cutting corn for silage',owed:false});
 dayReturned(quiet,'boa-vista',quiet.people[0]);assert.equal(farmOf(quiet,'boa-vista').owed,-1);assert.equal(daysOwedToVillage(quiet),1);assert(!farmOf(quiet,'boa-vista').ask);
 quiet.time=(feb5+14)*DAY;farmsStep(quiet,say);assert(!farmOf(quiet,'boa-vista').letDown);
 // They will not take more help than they can return.
 farmOf(quiet,'boa-vista').owed=-4;assert.match(favourError(quiet,quiet.people[0],'boa-vista'),/already owes you 4 days/);assert(validCommunity(quiet,PROJECTS));
 // What a farm can spare for a swap: more after its own harvest, and nobody comes during it.
 {const {farmsOn}=await import('../web/v02/weekend/neighbours.js');const spare=day=>farmsOn(day).find(f=>f.id==='acude');
  assert.deepEqual(spare(5).spare,{beans:4,cowpea:3});assert(spare(75).busy);assert.deepEqual(spare(85).spare,{beans:8,cowpea:3});assert.equal(spare(85).name,'Sítio do Açude');}
 // Days owed to the village come off the next mutirão.
 farmOf(quiet,'beija-flor').owed=-2;assert.equal(handsFor(quiet,'beija-flor',130).hands,3);}
// Rain: half the neighbours stay home from an open-air festa, none from one in the hall,
// and neighbours at a mutirão work at half pace. The form's estimate is the dry-day share.
{const api={say(){},ready:()=>true},village=(key)=>({time:8.5*HOUR,stage:'playing',mode:'story',rain:true,landSeed:3,wood:9,materials:{meals:40},foodStorage:{version:1,lots:{meals:[{n:40,expires:1e9}]},spoiled:{}},
  people:[{id:'luz',name:'Luz',needs:{hunger:20,bowels:65,bladder:73}}],projects:[{id:1,key,x:40,z:40,work:PROJECTS[key].work},{id:2,key:'house',x:50,z:50,work:0}],operations:[],log:[]});
 for(const [key,expected] of [['fire-circle',3],['community-hall',6]]){const s=village(key);ensureCommunity(s).events.push({id:1,kind:'festa',site:1,day:0,guests:6,farms:{'boa-vista':6},phase:'planned'});s.community.nextId=2;
  communityStep(s,1,PROJECTS,api);const e=s.community.events[0];assert.equal(e.here,expected,key);
  assert.equal(s.materials.meals,40,'a resident still on the way has not eaten');
  attend(s,s.people[0],1,1);assert.equal(s.materials.meals,39);assert.equal(s.people[0].needs.hunger,90);
  s.time=9.1*HOUR;communityStep(s,1,PROJECTS,api);assert.equal(s.materials.meals,39-expected,'only guests who came eat dinner');
  attend(s,s.people[0],1,1);assert.equal(s.materials.meals,39-expected,'return visits do not use a second meal');}
 const wet=village('fire-circle'),dry=village('fire-circle');dry.rain=false;
 for(const s of [wet,dry]){ensureCommunity(s).events.push({id:1,kind:'mutirao',site:2,day:0,guests:4,farms:{'boa-vista':4},phase:'running',until:s.time+HOUR,centre:{x:50,z:50,radius:2},here:4,worked:0});s.community.nextId=2;for(let i=0;i<100;i++){s.time+=1;communityStep(s,1,PROJECTS,api);}}
 assert(Math.abs(dry.projects[1].work-100*4*HELPER_PACE)<1e-6);assert(Math.abs(wet.projects[1].work-dry.projects[1].work*RAIN_PACE)<1e-6);
 const house={key:'house',work:0};assert(Math.abs(mutiraoShare(house,4,PROJECTS)-8*HOUR*4*HELPER_PACE/PROJECTS.house.work)<1e-9);
 assert.equal(mutiraoShare({key:'house',work:PROJECTS.house.work*.97},4,PROJECTS),0);}
console.log('PASS course fees with and without lunch, an absent teacher, neighbours sent home hungry, farms’ busy weeks and calls for days owed, and rain');

const at=(day,hour)=>day*DAY+(hour-9)*HOUR;
const eventApi={say(){},ready:()=>true};
for (const outcome of ['complete','missed','called off']) {
 const {s,sites:[,p]}=village({buildings:['square',{key:'house',built:false}]});
 const visit=(d,h)=>{s.time=at(d,h);communityStep(s,.1,PROJECTS,eventApi);};
 for(let day=6;day<84;day+=7) {visit(day,18.1);visit(day,20);}
 assert.equal(s.community.history.length,12);
 assert.equal(planEvent(s,'mutirao',{day:89,site:p.id,guests:2},PROJECTS),'');
 if(outcome==='called off')p.work=PROJECTS.house.work;
 assert(restore(save(s)));
 if(outcome!=='missed')visit(89,8.1);
 if(outcome!=='called off')visit(89,16.1);
 const logged=s.community.history;
 assert.equal(logged.length,12);
 assert.equal(logged[0].day,89);assert.equal(logged[11].day,13);
 assert.match(logged[0].text,outcome==='complete'?/Mutirão over/:new RegExp(outcome));
 assert(restore(save(s)),outcome+' event round-trips immediately');
}
{
 const {s,sites:[square]}=village({buildings:['square'],zero:true,food:{meals:10},emergencyFood:false});
 assert.equal(planEvent(s,'festa',{site:square.id,day:0,guests:0},PROJECTS),'');
 s.people.forEach(r=>assert(requestDayShift(s,r)));
 advance(s,{seconds:8*HOUR+.5});
 assert(s.people.every(r=>r.action==='outside' && r.needs.hunger<90));
 assert.equal(s.materials.meals,10,'no remote dining');
 assert(!s.community.events[0].fire,'nobody lit a fire while away');
}
{
 const {s,sites:[square]}=village({buildings:['square'],zero:true,wood:0,food:{meals:3},emergencyFood:false});
 assert.equal(planEvent(s,'festa',{site:square.id,day:0,farms:['acude']},PROJECTS),'');s.community.events[0].farms.acude=s.community.events[0].guests=2;
 s.time=at(0,17.1);communityStep(s,.1,PROJECTS,eventApi);
 attend(s,s.people[4],1,1);
 const after=restore(save(s));assert(after);
 attend(after,after.people[4],1,1);
 assert.equal(after.materials.meals,2,'reload keeps the first serving');
 after.time=at(0,18.1);communityStep(after,.1,PROJECTS,eventApi);
 assert.equal(after.materials.meals,0,'two guest meals');
 const late=after.people[1],hunger=late.needs.hunger;
 attend(after,late,1,1);assert.equal(late.needs.hunger,hunger,'no portion left for a late arrival');
 after.time=at(0,21.1);communityStep(after,.1,PROJECTS,eventApi);
 assert.match(farmOf(after,'acude').log[0].text,/went home hungry/,'one hungry attendee');assert(!farmOf(after,'acude').known);
}
{
 const {s,sites:[room]}=village({buildings:['outdoor-classroom'],time:at(5,7.5)});
 const r=s.people[0],options={teacher:r.id,site:room.id,day:5};
 assert(requestDayShift(s,r));
 assert.match(planError(s,'course',options,PROJECTS),/booked to work away/);
 assert(cancelDayShift(s,r));farmOf(s,'acude').owed=1;
 assert.equal(planEvent(s,'course',options,PROJECTS),'');
 assert.match(dayShiftOffer(s,r).reason,/teaching today/);
 assert(!requestDayShift(s,r));assert(!bookFavour(s,r,'acude'));
 advance(s,{seconds:7.6*HOUR,dt:1});
 assert.match(s.community.history[0].text,/Course finished/);
 assert(requestDayShift(s,r),'tomorrow is free');
}
{
 const {s,sites:[room]}=village({buildings:['community-hall'],time:at(5,7.5)});
 const teacher=s.people[0];teacher.energy=100;
 assert.equal(planEvent(s,'course',{teacher:teacher.id,site:room.id,day:5},PROJECTS),'');
 assert(supplyRun(s,'stone'));
 assert.notEqual(s.trip.person,teacher.id,'someone else handles the morning pickup');
}
{
 const {s,sites:[room]}=village({buildings:['community-hall'],time:at(4,10)});
 const r=s.people[0];
 assert(requestDayShift(s,r));
 assert.equal(planEvent(s,'course',{teacher:r.id,site:room.id,day:5},PROJECTS),'');
 // Friday's bus was missed. The waiting trip may only resume after the course.
 s.time=at(5,8.1);
 advance(s,{seconds:60,dt:1});
 assert(!r.outsideWork);assert(r.dayShiftBooked);
 assert.match(dayShiftOffer(s,r).reason,/teaching/);
 s.time=at(5,15.1);communityStep(s,1,PROJECTS,eventApi);
 s.time=at(6,8.1);advance(s,{seconds:20,dt:1});
 assert(r.outsideWork,'next free morning');
}
console.log('PASS capped community history, attendance-based dinners and non-overlapping commitments');
