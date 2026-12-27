// Slopes, paid earthworks, replanting and the field study: the parts of the land the player works on.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {PROJECTS,save,restore,restoreWithReason,route,footprint,plan,placementError,cancelProject,moveProject,siteGrading,queueProduction,tick} from '../web/v02/weekend/simulation.js';
import {gradeAt,slopeFactor,slopeBand,STEEPEST} from '../web/v02/weekend/slope.js';
import {shapeLand,undoShaping,strokeQuote,validGrading,DIG_HOURS,HAND_LIMIT,EARTH_RATE} from '../web/v02/weekend/earthworks.js';
import {calendar} from '../web/v02/weekend/weather.js';
import {exposure} from '../web/v02/weekend/storms.js';
import {elevationAt} from '../web/v02/weekend/elevation.js';
import {YOUNG,REPLANT,REPLANT_SAPLING,SAPLING_DAYS,daysToFull,heightShare,paceOf,replantSites,replantError,seedlingAt,timberFrom,treeGrowth} from '../web/v02/weekend/replanting.js';
import {survey} from '../web/v02/weekend/ecology.js';
import {confirmSighting,recordAnswer,pageDone,pagesDone} from '../web/v02/weekend/field-study.js';
import {bedBonus,fishRecovery} from '../web/v02/weekend/nature-benefits.js';

{ // Walking cost follows the ground, stays within bounds and keeps up with edits.
  assert.equal(slopeBand(0),1);assert.equal(slopeBand(2),STEEPEST);
  const {s}=village({seed:42,grid:false,money:100000});
  s.projects=[];s.elevationSeed=0;s.terrainPads=[];tick(s,.1);
  s.projects=[];
  for(const id of Object.keys(s.infrastructure.nodes))if(id>0)delete s.infrastructure.nodes[id];
  s.operations=[];
  let spot;
  for(let x=10;x<56&&!spot;x+=2)for(let z=10;z<56&&!spot;z+=2)if(strokeQuote(s,(x-32)*2,(z-32)*2,'raise',8)?.volume>18&&
    route(s,{x:x-8,z},{x:x+8,z})?.every(p=>Math.abs(p.z-z)<.5))spot={x,z};
  assert(spot,'open ground to shape');
  assert.equal(slopeFactor(s,spot.x+2,spot.z),1);
  const flat=route(s,{x:spot.x-8,z:spot.z},{x:spot.x+8,z:spot.z});
  const world=[(spot.x-32)*2,(spot.z-32)*2],money=s.money,history=[];
  let paid=0;
  for(let i=0;i<8;i++){
    const quote=strokeQuote(s,...world,'raise',8),done=shapeLand(s,...world,'raise',8);
    assert.equal(done.cost,quote.cost);assert.equal(done.cost,Math.ceil(done.volume*EARTH_RATE));
    history.push(done.undo);paid+=done.cost;
  }
  assert(Math.abs(money-s.money-paid)<.01&&paid>500,'earth moved is paid for');
  assert.equal(s.finances.entries.filter(e=>/backhoe/.test(e.description)).length,1,'one receipt for one session');
  assert(gradeAt(s,spot.x+2,spot.z)>.25);
  assert.equal(slopeFactor(s,spot.x+2,spot.z),STEEPEST);
  // A ridge beside the way: its flank is what the straight path would cross.
  s.money=1e6;for(const dx of [-10,-5,0,5,10])for(let i=0;i<8;i++)shapeLand(s,world[0]+dx,world[1]+5,'raise',8);
  // The path now bends around the ridge instead of crossing its steep side.
  const around=route(s,{x:spot.x-8,z:spot.z},{x:spot.x+8,z:spot.z});
  const off=path=>Math.max(...path.map(p=>Math.abs(p.z-spot.z)));
  assert(flat&&around);assert(off(around)>off(flat)+.9,`${off(flat)} → ${off(around)}`);
  // Undo returns the money while the village has been paused, and only the shape later on.
  const last=history.at(-1).cost;s.terrainPads=s.terrainPads.map(p=>p);
  const before=s.money;
  assert.deepEqual(undoShaping(s,history),{result:'complete',refund:last});
  assert(Math.abs(s.money-before-last)<.01);
  s.time+=10;
  assert.equal(undoShaping(s,history).refund,0);
  {const r=restoreWithReason(save(s));assert(r.state||r.s,JSON.stringify(r).slice(0,200));}
  s.money=0;assert.match(shapeLand(s,...world,'raise',8).error,/backhoe/);
}
{ // Sandbox land is shaped for nothing.
  const {s}=village({seed:42,sandbox:true});
  let q;for(let x=-60;x<60&&!q;x+=8)q=strokeQuote(s,x,-40,'raise',8);
  assert.equal(q.cost,0);
}
{ // Tables, tarps and garden beds go up on the slope as it is.
  const {s}=village({seed:42});
  s.elevationSeed=7;
  for(const key of ['gathering','tarp-stores','garden','shed']){
    let most=0;
    for(let x=6;x<58;x+=2)for(let z=6;z<58;z+=2)if(!placementError(s,key,x,z)){const q=siteGrading(s,key,x,z);most=Math.max(most,q.hours+q.cost);}
    assert.equal(most>0,key==='shed',key);
  }
}
{ // Small sites are dug level by hand before building starts; big ones hire the machine if it can be paid.
  const {s}=village({seed:42,money:50000,materials:{food:300},wood:0});
  tick(s,.1);
  for(const id in s.materials)s.materials[id]=2000;
  s.elevationSeed=7;
  const sites=[];
  for(let x=6;x<58;x++)for(let z=6;z<58;z++)if(!placementError(s,'shed',x,z))sites.push({x,z,...siteGrading(s,'shed',x,z)});
  const small=sites.find(q=>q.hours>4&&q.hours<20&&route(s,s.stock,{x:q.x-1,z:q.z},true)),big=sites.find(q=>q.cost);
  assert(small&&big);
  assert.equal(small.cost,0);assert(Math.abs(small.hours-small.dug*DIG_HOURS)<1e-9);assert.equal(big.hours,0);
  const poor=siteGrading({...s,money:0},'shed',big.x,big.z);
  assert.equal(poor.cost,0);assert(poor.hours>HAND_LIMIT*DIG_HOURS,'without money the village digs it all');
  const charged=()=>(s.finances?.entries||[]).filter(e=>/^Levelling/.test(e.description)).reduce((n,e)=>n-e.amount,0);
  assert.equal(plan(s,'shed',big.x,big.z),'');
  assert.equal(charged(),big.cost);assert(validGrading(s));
  const hired=s.projects.at(-1);assert.equal(hired.digging,undefined);
  for(const id in s.materials)s.materials[id]=0; // room for what a cancelled plan returns
  const money=s.money;hired.billOfMaterials={wood:1};
  assert.equal(cancelProject(s,hired.id),'');
  assert(s.money>=money+big.cost,'a cancelled plan returns the levelling');
  assert.equal(siteGrading(s,'shed',big.x,big.z).cost,big.cost,'and the ground');
}
{
  const {s}=village({seed:42,materials:{food:300,hardware:4,tiles:20},wood:20});
  tick(s,.1);
  let small,again;
  for(let x=s.stock.x-14;x<s.stock.x+14&&!small;x++)for(let z=s.stock.z-14;z<s.stock.z+14&&!small;z++){
    if(placementError(s,'shed',x,z)||!route(s,s.stock,{x:x-1,z},true))continue;
    again=siteGrading(s,'shed',x,z);if(again.hours>4&&again.hours<20)small={x,z};
  }
  assert(small);
  assert.equal(plan(s,'shed',small.x,small.z),'');
  const shed=s.projects.at(-1);
  assert(Math.abs(shed.digging-again.hours*HOUR)<1e-6);assert(validGrading(s));
  {const r=restoreWithReason(save(s));assert(r.state,r.reason);}
  shed.prioritized=true;
  const start=s.time;
  advanceUntil(s,()=>{assert(!shed.digging||!shed.work);return !shed.digging;},{seconds:6*DAY,message:'residents level the ground'});
  assert(s.time-start>again.hours*HOUR/s.people.length/1.5,'digging takes real time');
  advanceUntil(s,()=>shed.work>0,{seconds:4*DAY,message:'then they build'});
}
{ // Moving a building levels the new ground too.
  const {s}=village({seed:42,buildings:['shed']}),shed=s.projects.at(-1);
  tick(s,.1);
  let to;
  for(let x=6;x<58&&!to;x++)for(let z=6;z<58&&!to;z++)if(!placementError(s,'shed',x,z,shed.id)&&siteGrading(s,'shed',x,z).hours>4)to={x,z};
  assert(to);assert.equal(moveProject(s,shed.id,to.x,to.z,0),'');
  assert(shed.removal.digging>0,'the new ground needs levelling too');
}
{ // A resident replants a stump; the young tree gives cover, then stands and can be felled again.
  const {s}=village({seed:42,materials:{food:300,tree_starts:3},wood:20});
  advance(s,{seconds:.2});
  const trees=s.projects.filter(p=>PROJECTS[p.key].kind==='wild-tree').sort((a,b)=>Math.hypot(a.x-s.stock.x,a.z-s.stock.z)-Math.hypot(b.x-s.stock.x,b.z-s.stock.z));
  const site=trees.find(p=>{p.felled=true;const ok=!replantError(s,p,PROJECTS,footprint);delete p.felled;return ok&&route(s,s.stock,{x:p.x+1,z:p.z},true);});
  assert.notEqual(queueProduction(s,site.id,REPLANT),'','a standing tree needs no replanting');
  site.felled=true;site.felledAt=s.time;
  assert.equal(replantSites(s,PROJECTS,footprint)[0]?.id,site.id);
  const held=s.materials.tree_starts;
  assert.equal(queueProduction(s,site.id,REPLANT),'');
  assert.equal(s.materials.tree_starts,held-1);
  assert.equal(replantSites(s,PROJECTS,footprint).length,0);
  assert(restore(save(s)),'a queued replanting survives a save');
  advanceUntil(s,()=>seedlingAt(s,site.id),{seconds:DAY,message:'a resident plants the seedling'});
  assert.notEqual(queueProduction(s,site.id,REPLANT),'');
  const loaded=restore(save(s));assert(loaded&&seedlingAt(loaded,site.id).planted);
  const look=()=>{s.time+=HOUR;advance(s,{seconds:.2});};
  for(const r of s.people){r.x=s.stock.x;r.z=s.stock.z;}
  const k=seedlingAt(s,site.id),full=daysToFull(k,site),planted=s.time;
  assert(full>=6*365,'a tree takes years');
  s.time=planted+365*DAY;look();
  assert(site.felled,'a year on it is still a sapling');
  s.time=planted+(full*YOUNG+1)*DAY;look();
  assert(!site.felled&&site.felledAt===undefined&&!seedlingAt(s,site.id)&&site.young,'a young tree stands');
  const day=()=>calendar(s.time).absoluteDay,small=heightShare(treeGrowth(site,day()));
  assert(small>.38&&small<.45,'about 5 of 12 metres');
  assert.equal(timberFrom(s,site,12),1);
  {const r=restoreWithReason(save(s));assert(r.state,r.reason);assert.deepEqual(r.state.projects.find(p=>p.id===site.id).young,site.young);}
  const shelter=exposure(s,{x:site.x+1,z:site.z},PROJECTS,1),young=site.young;
  delete site.young;assert(exposure(s,{x:site.x+1,z:site.z},PROJECTS,1)<=shelter,'a grown tree shelters at least as well');site.young=young;
  s.time=planted+full*.7*DAY;look();
  const wood=timberFrom(s,site,12);assert(wood>1&&wood<12);
  assert.equal(queueProduction(s,site.id,'fell_tree'),'');
  const op=s.operations.at(-1);
  advanceUntil(s,()=>site.felled,{seconds:3*DAY,message:'a resident fells the young tree'});
  assert.deepEqual(op.harvestOutput,{logs:wood});assert.equal(site.young,undefined);
  {const r=restoreWithReason(save(s));assert(r.state,r.reason);}
}
{ // A nursery sapling is six months ahead, and full growth ends the tracking.
  const {s}=village({seed:42,materials:{food:300,saplings:1}});advance(s,{seconds:.2});
  const site=s.projects.find(p=>PROJECTS[p.key].kind==='wild-tree'&&Math.hypot(p.x-s.stock.x,p.z-s.stock.z)>12);
  site.felled=true;site.felledAt=0;
  assert.equal(queueProduction(s,site.id,REPLANT_SAPLING),'');s.operations.length=0;
  s.nature.seeds=[{site:site.id,day:0,planted:true,start:SAPLING_DAYS}];
  const full=paceOf(site).years*365;
  s.time=(full*YOUNG-SAPLING_DAYS+2)*DAY;advance(s,{seconds:.2});assert(!site.felled);
  s.time=(full-SAPLING_DAYS+2)*DAY;advance(s,{seconds:.2});assert.equal(site.young,undefined);
  assert.equal(timberFrom(s,site,12),12);
  const forged=JSON.parse(save(s));forged.projects.find(p=>p.id===site.id).young={day:0,planted:true,start:999};
  assert.equal(restore(JSON.stringify(forged)),null);
}
{ // Building beside a young tree keeps it from growing into the wall.
  const {s}=village({seed:42});advance(s,{seconds:.2});
  const site=s.projects.find(p=>PROJECTS[p.key].kind==='wild-tree'&&Math.hypot(p.x-s.stock.x,p.z-s.stock.z)>12);
  site.felled=true;site.felledAt=0;
  s.nature.seeds=[{site:site.id,day:0,planted:true}];
  addSite(s,'shed',{x:site.x+2,z:site.z});
  s.time=9*365*DAY;advance(s,{seconds:.2});
  assert(site.felled);
}
{ // Pages need both a watched animal and a right answer.
  const {s}=village({seed:7});advance(s,{seconds:.2});
  const seen=s.nature.visits[0].id,absent=['gull','boto','caiman'].find(id=>!s.nature.visits.some(v=>v.id===id));
  assert(!confirmSighting(s,absent));assert(confirmSighting(s,seen));assert(!confirmSighting(s,seen));
  recordAnswer(s,seen,false);assert(!pageDone(s,seen));
  recordAnswer(s,seen,true);assert(pageDone(s,seen));
  assert(!recordAnswer(s,seen,false),'a right answer stays');
  // Learning is its own reward: finishing pages leaves the stores and savings alone.
  const held=JSON.stringify([s.materials,s.wood,s.money]);
  for(let h=1;pagesDone(s)<6&&h<400;h++){s.time=h*HOUR+.05;survey(s,PROJECTS,footprint,null);for(const v of s.nature.visits){confirmSighting(s,v.id);recordAnswer(s,v.id,true);}}
  assert(pagesDone(s)>=6);
  assert.equal(JSON.stringify([s.materials,s.wood,s.money]),held);
  const {s:plain}=village({seed:7}),{s:learned}=village({seed:7});
  advance(plain,{seconds:.2});advance(learned,{seconds:.2});
  learned.fieldStudy=structuredClone(s.fieldStudy);
  for(const v of [plain,learned])advance(v,{seconds:2*DAY,dt:.5});
  delete learned.fieldStudy;
  assert.equal(save(learned),save(plain),'a finished journal changes nothing in the village');
  {const r=restoreWithReason(save(s));assert(r.state||r.s,JSON.stringify(r).slice(0,200));}
  const data=JSON.parse(save(s));data.fieldStudy.answers.dragon=true;assert.equal(restore(JSON.stringify(data)),null);
  delete data.fieldStudy;delete data.storms;delete data.nature.guard;delete data.nature.bank;
  assert(restore(JSON.stringify(data)),'a save from before the field study loads');
}
{
  assert.equal(bedBonus({},'pumpkin'),0);
  assert(bedBonus({nature:{pollen:1,guard:1}},'pumpkin')>.4);
  assert.equal(bedBonus({nature:{pollen:1,guard:0}},'corn'),0);
  assert.equal(fishRecovery({}),1);
  assert.equal(fishRecovery({nature:{quality:0,bank:0}}),.5);
}
console.log('PASS slopes, earthworks, replanting, regrowth, field study and nature benefits');
