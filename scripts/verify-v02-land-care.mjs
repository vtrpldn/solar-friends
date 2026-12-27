// Slopes, paid earthworks, replanting and the field study: the parts of the land the player works on.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {PROJECTS,save,restore,restoreWithReason,route,footprint,plan,placementError,cancelProject,siteGrading,queueProduction,tick} from '../web/v02/weekend/simulation.js';
import {gradeAt,slopeFactor,slopeBand,STEEPEST} from '../web/v02/weekend/slope.js';
import {shapeLand,undoShaping,strokeQuote,validGrading,EARTH_RATE} from '../web/v02/weekend/earthworks.js';
import {elevationAt} from '../web/v02/weekend/elevation.js';
import {REGROWTH,REPLANT,replantSites,replantError,seedlingAt} from '../web/v02/weekend/replanting.js';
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
{ // Level sites stay free; steep ones are charged once and quoted beforehand.
  const {s}=village({seed:42,money:50000,materials:{earth:500,stone:500,tiles:500,hardware:500,plumbing:100,electrical:100,panels:20,batteries:20,sand:200,lime:200,tools:50},wood:500});
  tick(s,.1);
  for(const id in s.materials)s.materials[id]=2000;
  s.elevationSeed=7;
  let steep,level;
  for(let x=6;x<58;x++)for(let z=6;z<58;z++){
    if(steep&&level||placementError(s,'kitchen',x,z))continue;
    const cost=siteGrading(s,'kitchen',x,z).cost;
    if(cost)steep??={x,z,cost};else level??={x,z};
  }
  assert(level,'some ground is level enough to build on for free');
  if(steep){
    const count=s.finances?.entries.length||0;
    assert.equal(plan(s,'kitchen',steep.x,steep.z),'');
    assert.equal(s.finances.entries.filter(e=>/^Levelling/.test(e.description)).reduce((n,e)=>n-e.amount,0),steep.cost);
    assert.equal(siteGrading(s,'kitchen',steep.x,steep.z).cost,0);
    assert(validGrading(s));
    for(const id in s.materials)s.materials[id]=0; // room for what a cancelled plan returns
    const money=s.money;
    s.wood=0;s.projects.at(-1).billOfMaterials={wood:1};
    assert.equal(cancelProject(s,s.projects.at(-1).id),'');
    assert(s.money>=money+steep.cost,'a cancelled plan returns the levelling');
    assert.equal(siteGrading(s,'kitchen',steep.x,steep.z).cost,steep.cost,'and the ground');
  }else assert.fail('no steep site in reach');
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
  const cover=s.nature.cover,look=()=>{s.time+=HOUR;advance(s,{seconds:.2});};
  for(const r of s.people){r.x=s.stock.x;r.z=s.stock.z;}
  seedlingAt(s,site.id).day-=0;
  s.time+=REGROWTH.planted.cover*DAY;look();
  assert.equal(s.nature.cover>=cover,true);assert(site.felled);
  s.time+=(REGROWTH.planted.tree-REGROWTH.planted.cover)*DAY;look();
  assert(!site.felled&&site.felledAt===undefined&&!seedlingAt(s,site.id),'the tree stands again');
  {const r=restoreWithReason(save(s));assert(r.state||r.s,JSON.stringify(r).slice(0,200));}
  assert.equal(queueProduction(s,site.id,'fell_tree'),'');
}
{ // Building beside a young tree keeps it from growing into the wall.
  const {s}=village({seed:42});advance(s,{seconds:.2});
  const site=s.projects.find(p=>PROJECTS[p.key].kind==='wild-tree'&&Math.hypot(p.x-s.stock.x,p.z-s.stock.z)>12);
  site.felled=true;site.felledAt=0;
  s.nature.seeds=[{site:site.id,day:0,planted:true}];
  addSite(s,'shed',{x:site.x+2,z:site.z});
  s.time=400*DAY;advance(s,{seconds:.2});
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
