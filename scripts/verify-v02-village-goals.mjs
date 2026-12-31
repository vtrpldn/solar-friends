// Goals follow the village: reached once, kept, saved, and silent about an older village's past.
import assert from 'node:assert/strict';
import {village,DAY,advance,addSite} from './fixtures.mjs';
import {CHAPTERS,look,noteGoals,currentChapter,validGoals,reached} from '../web/v02/weekend/village-goals.js';
import {ensureFinances} from '../web/v02/weekend/finances.js';
import {goalPrices} from '../web/v02/weekend/goal-prices.js';
import {isBuildOption} from '../web/v02/weekend/build-categories.js';
import {BUILD_CATEGORIES} from '../web/v02/weekend/build-categories.js';
import {setShift,shiftHours,shiftNet,suggestRoster,applyRoster,weeklyWages} from '../web/v02/weekend/shift-roster.js';
import {PROJECTS,MATERIALS,blueprintQuote,save,restoreWithReason} from '../web/v02/weekend/simulation.js';

const view=s=>look(s,PROJECTS,goalPrices(s,PROJECTS,MATERIALS,blueprintQuote));
const goals=CHAPTERS.flatMap(c=>c.goals);
assert.equal(new Set(goals.map(g=>g.id)).size,goals.length,'goal ids are unique');
for(const g of goals){
  if(g.act.build)assert(isBuildOption(g.act.build,PROJECTS[g.act.build]),g.id+' points at a building the menu offers');
  if(g.act.category)assert(BUILD_CATEGORIES.includes(g.act.category),g.id+' points at a build category');
}
{
  const {s}=village({story:true});
  noteGoals(s,view(s));
  assert.equal(currentChapter(s,view(s)).id,'settle');
  addSite(s,'camp-kitchen',{x:40,z:40});
  assert(noteGoals(s,view(s)).some(g=>g.id==='stove'),'a finished stove is announced');
  assert(!noteGoals(s,view(s)).length,'once');
  s.projects=s.projects.filter(p=>p.key!=='camp-kitchen');
  assert(reached(s,'stove'),'a reached goal stays reached');
  const back=restoreWithReason(save(s));
  assert((back.state??back.s??back).goals.done.stove!==undefined,'goals survive a save');
}
{
  const {s}=village({story:true,buildings:['camp-kitchen'],time:5*DAY});
  delete s.goals;
  assert.equal(noteGoals(s,view(s)).length,0,'an older village is not congratulated for its past');
  assert(reached(s,'stove'));
}
assert(validGoals({time:5}));
for(const bad of [null,{version:2,done:{}},{version:1,done:{nope:1}},{version:1,done:{stove:9}},{version:1,done:{},hidden:3}])
  assert(!validGoals({time:5,goals:bad}),JSON.stringify(bad));
{
  const {s}=village({sandbox:true});
  assert.equal(noteGoals(s,view(s)).length,0);
  assert.equal(currentChapter(s,view(s)),null,'no goals in Sandbox');
}
{
  const {s}=village({story:true,onePurse:true}), [r]=s.people;
  assert.equal(weeklyWages(s),0,'nobody is sent to town without being asked');
  for(const h of [4,8,0]){assert(setShift(s,r,h));assert.equal(shiftHours(r),h);}
  assert(!setShift(s,r,6));
  assert(shiftNet(r,8)>2*shiftNet(r,4),'one fare covers the longer day');
  const roster=suggestRoster(s,1e6);
  assert.equal(roster.people.length,2,'never more than two in five');
  applyRoster(s,roster);
  assert.equal(weeklyWages(s),roster.weekly);
  const money=s.money, back=restoreWithReason(save(s));
  assert.equal(shiftHours((back.state??back.s??back).people.find(p=>p.id===roster.people[0].id)),8,'full days survive a save');
  advance(s,{seconds:DAY,until:()=>s.people.some(p=>p.outsideWork?.phase==='away')});
  assert(roster.people.some(p=>p.outsideWork)||s.money>money,'the roster goes to work');
}
{
  // A village that neither earns nor spends has not kept itself for four weeks, and building
  // costs with their freight never count against one that does.
  const {s}=village({story:true}), daily=categories=>Array.from({length:28},(_,i)=>({day:i+2,categories}));
  s.time=30*DAY;
  ensureFinances(s);
  const black=categories=>{Object.assign(s.finances,{since:0,dailySince:0,daily:daily(categories)});return look(s,PROJECTS,{homeCost:1,dailyGroceries:1,money:0}).margin;};
  assert.equal(black({}),0);
  assert(!goals.find(g=>g.id==='black').done({margin:0}),'an idle village is not in the black');
  assert(black({outsideWork:5000,household:-4000,construction:-90000,freight:-770})>0);
}
console.log('Village goals and the shift roster passed.');
