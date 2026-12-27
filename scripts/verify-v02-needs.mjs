import assert from 'node:assert/strict';
import {basicNeeds} from '../web/v02/weekend/basic-needs.js';
import {PROJECTS,tick,save,restore,plan,supplyRun,queueSanitation,offDuty} from '../web/v02/weekend/simulation.js';
import {village,addSite} from './fixtures.mjs';
import {syncInfrastructure} from '../web/v02/weekend/infrastructure.js';
import {NEED_KEYS} from '../web/v02/weekend/resident-needs.js';
const run=(s,seconds,done=()=>false)=>{for(let i=0;i<seconds*10;i++){tick(s,.1);if(done())return true;}return done();};
function fresh(){const {s}=village({seed:0,camp:'clearing',fast:false});s.people.forEach((r,i)=>{r.needs=Object.fromEntries(NEED_KEYS.map(k=>[k,100]));r.x=30+i;r.z=-10;r.energy=90;});return s;}
function built(s,key,x=40,z=39){const p=addSite(s,key,{x,z});syncInfrastructure(s,PROJECTS);return p;}
{
 const s=fresh(),r=s.people[0];r.needs.hunger=10;
 const food=()=>s.materials.meals+s.materials.food,meals=food();
 assert(run(s,200,()=>r.needTask?.elapsed>2),'resident reaches food');
 assert.equal(food(),meals,'walking and beginning a meal do not consume it twice');
 const loaded=restore(save(s));assert(loaded);assert.deepEqual(loaded.people[0].needs,r.needs);
 assert(run(loaded,200,()=>loaded.people[0].needHistory?.hunger),'saved meal resumes safely');
 assert.equal(loaded.materials.meals+loaded.materials.food,meals-1);assert(loaded.people[0].needs.hunger>80);
 console.log('PASS: physical eating, individual food consumption and interruption-safe saves');
}
for(const kind of ['bladder','bowels']) {
 const s=fresh(),p=built(s,'eco_toilet'),r=s.people[0];r.needs[kind]=5;
 let inside=false;
 assert(run(s,300,()=>{inside ||= r.needTask?.site===p.id && r.needTask.elapsed>0;return r.needHistory?.[kind];}),kind);
 assert(inside,'resident actually visits the toilet');assert(r.needs[kind]>90);
 assert.equal(s.infrastructure.nodes[p.id].water[3]>0,kind==='bowels','the vault takes faeces; urine soaks away');
}
{
 const s=fresh(),r=s.people[0];r.needs.bowels=5;
 assert(run(s,300,()=>r.needHistory?.bowels),'no-toilet fallback completes');
 const camp=s.infrastructure.nodes[0];
 assert.equal(camp.water[3],.2);assert.equal(camp.capacity[3],21);
 assert.match(basicNeeds(s).find(n=>n.id==='sanitation').detail,/Temporary camp latrine.*0\.2 \/ 21 L used/);
 assert.equal(restore(save(s)).infrastructure.nodes[0].water[3],.2);
}
{
 const s=fresh(),r=s.people[0],camp=syncInfrastructure(s,PROJECTS).nodes[0];
 camp.maintainFresh=false;camp.maintainSanitation=false;
 camp.water[3]=21;r.needs.bowels=5;
 assert(!run(s,75,()=>r.needHistory?.bowels),'no relief from a full tank');
 const sanitation=basicNeeds(s).find(n=>n.id==='sanitation');
 assert.equal(sanitation.status,'alert');assert.match(sanitation.detail,/Service the waste tanks at camp/);
 assert.equal(queueSanitation(s,0),'');
 assert(run(s,240,()=>r.needHistory?.bowels),'service restores the fallback');
 assert.equal(s.infrastructure.account.wasteRemoved,21);
 assert.equal(camp.water[3],.2);
}
{
 const s=fresh(),camp=syncInfrastructure(s,PROJECTS).nodes[0];
 s.time=11*60/.45;delete s.opening;
 assert.equal(offDuty(s),'evening');
 camp.maintainFresh=false;camp.water[3]=20.9;
 s.people[0].needs.bowels=5;
 assert(run(s,300,()=>s.people[0].needHistory?.bowels),'full tank gets priority at night');
 assert.equal(s.infrastructure.account.wasteRemoved,20.9);
 assert.equal(camp.water[3],.2);
}
for(const where of ['home','river']) {
 const s=fresh(),r=s.people[0];r.needs.hygiene=5;
 const sys=syncInfrastructure(s,PROJECTS);Object.values(sys.nodes).forEach(n=>n.water.fill(0));
 let home;if(where==='home'){home=built(s,'house');sys.nodes[home.id].water[0]=5;}
 let visited=false;
 assert(run(s,400,()=>{visited ||= where==='home' ? r.needTask?.site===home.id && r.needTask.elapsed>0 : r.needTask?.river && r.needTask.elapsed>0;return r.needHistory?.hygiene;}),`wash ${where}`);
 assert(visited);assert(r.needs.hygiene>70);
 if(home)assert(sys.nodes[home.id].water[2]>0,'home washing creates greywater');
}
console.log('PASS: separate pee/bowel needs, toilet waste, camp fallback, home and river washing');
{
 const s=fresh(),r=s.people[0];r.needs.social=5;
 let paired=false;
 assert(run(s,300,()=>{paired ||= s.people.filter(p=>p.needTask?.kind==='social').length===2;return r.needs.social>90;}),'conversation finishes');assert(paired);
 assert(s.people.every(p=>p.needTask?.kind!=='social'),'both partners released');
}
{
 const s=fresh(),r=s.people[0];r.needs.fun=5;built(s,'reading-room');
 let reading=false;
 assert(run(s,300,()=>{reading ||=r.needTask?.animation==='read';return r.needHistory?.fun;}));assert(reading);
}
{
 const s=fresh(),r=s.people[0];r.needs.hunger=5;s.materials.meals=0;s.materials.food=0;
 run(s,20);assert(!r.needTask,'no phantom meal when food is unavailable');assert.equal(s.materials.meals,0);
 r.cargo=true;r.needs.bladder=5;tick(s,.1);assert(!r.needTask,'never abandon carried supplies for a break');
}
{
 const s=fresh(),r=s.people[0];r.energy=10;
 let inside=false;assert(run(s,400,()=>{inside ||=r.tentPhase==='inside';return inside&&!r.tentPhase&&r.energy>=60;}),'low-energy resident sleeps and wakes');
}
{
 const s=fresh(),r=s.people[0];r.needs.hunger=5;assert.equal(plan(s,'gathering',29,35),'');
 assert(run(s,1500,()=>s.projects[0].work===PROJECTS.gathering.work),'construction resumes around personal breaks');
 assert(r.needHistory?.hunger);assert(restore(save(s)));
 const bad=JSON.parse(save(s));bad.people[0].needs.hunger=101;assert.equal(restore(JSON.stringify(bad)),null);
 const old=JSON.parse(save(s));old.people.forEach(p=>delete p.needs);assert(restore(JSON.stringify(old)),'older saves initialize needs');
}
console.log('PASS: paired conversation, recreation, unavailable supplies, cargo safety, energy recovery, work resumption and save validation');

{
 const s=fresh();s.materials.food=0;s.materials.meals=0;s.people.forEach(r=>r.needs.hunger=5);
 assert(supplyRun(s,"food"),"hungry residents can fetch food rather than deadlock");
 assert(run(s,400,()=>!s.trip),"food trip returns");assert(s.materials.food>0);
}
console.log("PASS: hungry residents can collect town food");

{
 const s=fresh();assert.equal(plan(s,'shelter',34,39),'');
 s.people.forEach(r=>r.needs.social=5);
 assert(run(s,180,()=>s.people.filter(r=>r.needs.social>80).length>=2),
   'lonely residents can socialize together while a large project is active');
 assert(s.projects[0].work<PROJECTS.shelter.work,'conversation happens before the project ends');
}
console.log('PASS: mutually lonely residents take social breaks during active projects');
