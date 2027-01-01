// Residents' own money: every real that changes hands leaves another purse, the village decides how
// wages are shared, people pay in and buy in, lend and borrow, and leavers are paid back.
import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {save,restoreWithReason,homeCost,tick,say,PROJECTS,PROCESSES,MATERIALS} from '../web/v02/weekend/simulation.js';
import {found,defaults,evaluate} from '../web/v02/weekend/commons.js';
import {requestDayShift,cancelDayShift} from '../web/v02/weekend/outside-work.js';
import {removeResident} from '../web/v02/weekend/departures.js';
import {plannedPaidDays} from '../web/v02/weekend/work-for-food.js';
import {weekAhead} from '../web/v02/weekend/money-ahead.js';
import {setSharing,askLoan} from '../web/v02/weekend/money-decisions.js';
import {financeSummary,recentDays} from '../web/v02/weekend/finances.js';
import {villageAlerts} from '../web/v02/weekend/village-alerts.js';
import * as money from '../web/v02/weekend/resident-money.js';

const clean=s=>assert.equal(restoreWithReason(save(s)).error??null,null);
const cents=n=>Math.round(n*100);
const purses=s=>s.people.reduce((n,r)=>n+money.own(r),0);
const start=o=>{const {s}=village({firstAid:0,materials:{food:200},...o});tick(s,.1);return s;};
const share=(s,rule)=>Object.assign(s.shares.rule,rule);
const at=(day,hour)=>day*DAY+(hour-9)*HOUR;      // day 0 begins at 09:00
const ledger=s=>{const f=financeSummary(s);assert.equal(cents(f.opening+f.net),cents(s.money),'the ledger explains the savings');};

{ // Founders own the starting savings in equal parts. Wages start out as their own.
  // Pooling them needs an agreement first; the size of the contribution does not.
  const s=start({money:10000});
  assert(s.people.every(r=>r.purse.share===200000&&r.purse.own===0));
  assert.equal(money.sharing(s).way,'equal');assert.equal(money.keeps(s,11700),11700);
  assert.match(setSharing(s,{way:'one',keep:25,weekly:200},say),/agreement first/);
  assert.equal(setSharing(s,{way:'equal',keep:25,weekly:300},say),'');assert(setSharing(s,{way:'equal',keep:25,weekly:300},say),'nothing to change twice');
  assert.equal(money.dueBySunday(s,s.people[0]),0,'nobody pays in the first week');
  share(s,{way:'one'});assert.equal(money.keeps(s,11700),0);clean(s);
}
for(const [rule,part] of [[{way:'part',keep:50,weekly:200},.5],[{way:'equal',keep:25,weekly:200},1]]){
  // A wage is split once: what the village and the worker get adds up to the pay.
  const s=start({money:5000});
  share(s,rule);
  const r=s.people[0];assert(requestDayShift(s,r));
  advanceUntil(s,()=>r.outsideWork,{seconds:2*DAY,message:'leaves for work'});
  advanceUntil(s,()=>!r.outsideWork,{seconds:DAY,message:'comes home paid'});
  const f=s.finances.categories,treat=r.purse.treat===undefined?0:1;
  const village=cents((f.outsideWork||0)+(f.commuting||0)),kept=money.own(r);
  if(part===1){assert.equal(village,0,'the fare comes back, nothing else');assert(treat||kept>8000);}
  else assert(treat?kept<village:kept===village,'half each after the fare');
  assert(s.log.some(l=>l.includes('own')));
  ledger(s);clean(s);
}
{ // Sunday: contributions are paid, the ill are excused, a friend covers, the rest is owed.
  const s=start({money:5000});share(s,{weekly:100});
  const [a,b,c,d,e]=s.people;
  a.purse.own=90000;b.purse.own=10000;c.purse.own=4000;d.purse.own=0;e.purse.own=0;
  a.friendships={...a.friendships,[c.id]:60};a.friendships[d.id]=0;b.friendships={};
  e.wellbeing={strain:{},ignored:0,ill:{cause:'rest',since:0,care:0}};
  s.time=at(13,17.9);s.shares.hour=0;
  const before=cents(s.money)+purses(s);
  advance(s,{seconds:HOUR/2});
  assert.equal(b.purse.own,0);assert.equal(c.purse.owes,0,'a friend covered it');assert.equal(d.purse.owes,10000);assert.equal(e.purse.owes,0);
  assert.equal(s.finances.categories.contributions,300);
  const spent=['electricity','household','transport'].reduce((n,k)=>n+cents(s.finances.categories[k]||0),0);
  assert.equal(cents(s.money)+purses(s),before+spent,'money only changes hands');
  const owes=d.purse.owes;advance(s,{seconds:HOUR});assert.equal(d.purse.owes,owes,'once a week');clean(s);
}
{ // A newcomer pays the joining share and then the home, and never the last of their money.
  const {s,sites:[home]}=village({money:5000,buildings:['home-shared'],materials:{food:200}});tick(s,.1);
  share(s,{way:'part',keep:50});
  const r=s.people[4];r.home=home.id;Object.assign(r.purse,{own:50000,share:0});
  s.shares.entry=20000;s.time=at(6,17.9);s.shares.hour=0;advance(s,{seconds:HOUR/2});
  assert.equal(r.purse.share,20000);assert.equal(r.purse.own,30000);
  const cost=homeCost(s,r);assert(cost>0);
  s.time=at(13,17.9);s.shares.hour=0;advance(s,{seconds:HOUR/2});
  assert.equal(r.purse.home,Math.min(cost,10000));
  assert.equal(recentDays(s).categories.shares,undefined,'shares are not everyday income');
  // Leaving, they are owed all of it, in parts; coming back, the rest is theirs again.
  const put=r.purse.share+r.purse.home;
  removeResident(s,s.community,r,{say,note(){}});
  const [claim]=s.shares.leavers;assert.equal(claim.left,put);
  claim.due=14;s.time=at(14,9.9);s.shares.hour=0;advance(s,{seconds:HOUR/2});
  assert.equal(claim.left,put-claim.part);clean(s);
  money.settleArrival(s,{...r,purse:undefined});assert.equal(s.shares.leavers.length,0);
}
{ // With food money gone, friends lend, and are paid back when a week of groceries is safe.
  const s=start({zero:true,materials:{},money:0,time:6*HOUR});
  share(s,{way:'part',keep:50});
  const r=s.people[0];r.purse.own=50000;
  advanceUntil(s,()=>money.lentBy(s,r.id)>0,{seconds:HOUR,message:'a friend lends'});
  advanceUntil(s,()=>(s.finances.categories.household||0)<0,{seconds:DAY,message:'and groceries are bought'});
  clean(s);s.money=5000;
  advanceUntil(s,()=>!money.lentBy(s,r.id),{seconds:3*DAY,message:'and it is paid back'});
  assert(r.purse.own>=50000-2400);
}
{ // Lending for a building leaves a cushion and never happens under strain.
  const s=start({money:1000});share(s,{way:'part',keep:50});
  s.people[0].purse.own=60000;s.people[1].purse.own=60000;
  const happy=(_,r)=>r===s.people[0]?80:20;
  assert.equal(money.borrowFromFriends(s,happy,say),'');
  assert.equal(money.own(s.people[0]),35000);assert.equal(money.own(s.people[1]),60000);assert.equal(cents(s.money),125000);
}
{ // The cooperative: accounts first, income decides, it arrives next morning, and lateness costs.
  const s=start({money:3000});
  assert.match(money.loanOffer(s,2000,12).error,/month of accounts/);
  s.time=at(31,9.5);s.shares.hour=0;s.finances.dailySince=0;
  s.finances.daily=[{day:20,categories:{outsideWork:100000}}];
  assert.equal(money.loanOffer(s,2000,12).error,'');
  assert.match(money.loanOffer(s,10000,6).error,/allows instalments/);
  const m=money.instalment(200000,12);let left=200000;for(let i=0;i<12;i++)left=left*(1+money.BANK.rate)-m;
  assert(Math.abs(left)<20,'instalments clear the loan');
  assert.equal(askLoan(s,2000,12,say),'');
  const [loan]=money.bankLoans(s),before=s.money;assert.equal(s.money,before);
  s.time=at(32,9.9);advance(s,{seconds:HOUR/2});
  assert.equal(s.finances.categories.loans,2000);assert.equal(loan.due,62);
  assert(!villageAlerts(s).some(a=>a.id==='loan'));
  s.materials.food=400;s.emergencyFood=false;s.time=at(62,9.9);s.shares.hour=0;s.money=10;advance(s,{seconds:HOUR/2});
  assert.equal(loan.late,62);assert(villageAlerts(s).some(a=>a.id==='loan'));clean(s);
  assert.match(money.loanOffer(s,2000,12).error,/late/);
  s.money=5000;s.time=at(72,9.9);s.shares.hour=0;advance(s,{seconds:HOUR/2});
  assert.equal(loan.paid,1);assert.equal(loan.late,undefined);
  assert(-s.finances.categories.interest>2000*money.BANK.rate+m/100*.02,'interest and a fine');
  assert(weekAhead(s,PROJECTS,PROCESSES,MATERIALS,30).owed>=m/100);
  assert.equal(money.payOffLoan(s,loan.id,say),'');assert.equal(money.bankLoans(s).length,0);clean(s);
}
{ // After the agreement the village decides, and says why not.
  const s=start({money:500});assert(found(s,defaults()));
  const rule={way:'equal',keep:25,weekly:300};
  assert.match(setSharing(s,rule,say),/For the village to decide/);
  const p=s.commons.queue[0],ids=s.people.map(r=>r.id);assert.equal(p.type,'sharing');
  assert(evaluate(s,p,ids));
  s.commons.assigned=[ids[0]];assert(!evaluate(s,p,ids));assert.match(p.status,/garden water/);
  s.commons.assigned=[];s.commons.session={present:ids};advance(s,{seconds:1});
  assert.equal(money.sharing(s).weekly,300);assert.equal(s.commons.queue.length,0);clean(s);
}
{ // Paid days are offered well before the savings are gone, by a few, and can be refused.
  const s=start({money:1200});share(s,{way:'one'});s.time=at(1,17);
  const offer=()=>plannedPaidDays(s,PROJECTS,PROCESSES,MATERIALS).people;
  const going=offer();assert(going.length>=1&&going.length<=2);clean(s);
  going.forEach(r=>cancelDayShift(s,r));
  assert(!offer().some(r=>going.includes(r)),'whoever was called off stays home');
  for(const r of s.people)delete r.dayShiftBooked,delete r.declinedShift;
  s.offerPaidDays=false;assert.equal(offer().length,0);clean(s);delete s.offerPaidDays;
  s.money=9000;assert.equal(offer().length,0,'plenty in hand');
  s.money=1200;s.time=at(4,17);assert.equal(offer().length,0,'not on a Friday evening');
}
{ // With equal contributions, whoever is short by Sunday goes, and never most of the village.
  const s=start({money:9000});s.time=at(7,17);s.people[0].purse.own=20000;
  const {people}=plannedPaidDays(s,PROJECTS,PROCESSES,MATERIALS);
  assert.equal(people.length,3);assert(!people.includes(s.people[0]));
}
{ // Sandbox has none of it.
  const {s}=village({sandbox:true});advance(s,{seconds:HOUR});
  assert.equal(s.shares,undefined);assert(s.people.every(r=>r.purse===undefined));
  assert(setSharing(s,{way:'equal',keep:25,weekly:200},say));
}
console.log('PASS own money: wages split once, contributions, shares and homes, lending, the cooperative, leavers, paid days offered early');
