// Money figures agree with each other, and the week ahead matches the week that follows.
import assert from 'node:assert/strict';
import {village,DAY,HOUR,advance} from './fixtures.mjs';
import {PROJECTS,PROCESSES,MATERIALS,blueprintQuote} from '../web/v02/weekend/simulation.js';
import {financeSummary,lastDay,recentDays,transact} from '../web/v02/weekend/finances.js';
import {buildingMoney} from '../web/v02/weekend/procurement-budget.js';
import {weekAhead,payAhead,weekAheadText} from '../web/v02/weekend/money-ahead.js';
import {ensureInfrastructure,gridCostAhead} from '../web/v02/weekend/infrastructure.js';
import {setShift} from '../web/v02/weekend/shift-roster.js';
import {outlook} from '../web/v02/weekend/recovery-options.js';
import {villageReport} from '../web/v02/weekend/village-report.js';

const ahead=s=>weekAhead(s,PROJECTS,PROCESSES,MATERIALS);
{
  const {s}=village({money:10000});
  assert.equal(financeSummary(s).building,9600,'Finances shows what the catalog can spend');
  assert.equal(buildingMoney(s),9600);
  const quote=blueprintQuote(s,'house');
  if(!quote.error)assert.equal(quote.remaining,Math.round((9600-quote.total)*100)/100);
  ensureInfrastructure(s);
  assert(villageReport(s).readings.some(r=>r.text.includes('9.600')));
  s.money=300;assert.equal(buildingMoney(s),0);
}
{
  // One cistern is not a daily cost, and neither is the trip that brings it.
  const {s}=village({money:10000});
  s.time=5*HOUR;transact(s,-60,'household','Food');
  s.time=6*HOUR;transact(s,-900,'construction','Cistern');transact(s,-76,'freight','Delivery');
  assert.deepEqual(lastDay(s),{everyday:-60,building:-976});
  s.time+=DAY+HOUR;
  assert.deepEqual(lastDay(s),{everyday:0,building:0},'yesterday drops out');
  s.time=3*DAY;
  assert.equal(recentDays(s).low,0);
}
for(const workers of [0,2]){
  const {s}=village({money:10000});
  for(const r of s.people.slice(0,workers))setShift(s,r,8);
  const week=ahead(s);
  assert(week.groceries>0,'groceries count before any were bought');
  advance(s,{seconds:7*DAY});
  assert(Math.abs(s.money-week.after)<=130,`${workers} workers: expected ${week.after}, got ${s.money}`);
}
{
  const {s}=village({money:200}),r=s.people[0];
  assert(ahead(s).runsOut>0,'says when money runs out');
  assert.match(weekAheadText(s,ahead(s)),/runs out/);
  assert.equal(payAhead(s,r).length,0);
  r.dayShiftBooked=true;
  assert.equal(payAhead(s,r).length,1,'one booked shift is one payday');
  setShift(s,r,8);
  assert.equal(payAhead(s,r).length,5,'the roster absorbs a shift booked for the same day');
  assert(outlook(s).some(l=>l.startsWith('Next seven days')));
  ensureInfrastructure(s).grid.bill={elapsed:25*DAY,connected:25*DAY,imported:0,carry:0,unpaid:0};
  assert(Math.abs(gridCostAhead(s,7)-28.5)<.01,'the monthly minimum falls due within the week');
}
console.log('PASS building money, daily totals without one-off purchases, and a week ahead that matches the week played');
