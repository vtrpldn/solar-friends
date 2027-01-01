// Money that belongs to one person, and what the village owes to whom.
//
// Savings (s.money) stay the village's own. `r.purse` is what a resident has: `own` cash, the
// `share` they put into the village, what they paid toward their `home`, and dues they still `owe`.
// `s.shares` holds how the village splits what people earn, its loans, and what it still owes to
// people who left. Everything here is in whole centavos. Nothing appears from nowhere: money comes
// from a wage or a loan and every real that changes hands leaves another purse.
// Rules, sources and which figures are estimates: docs/resident-money.md
import {grownUps,onLeave} from './family.js';
import {calendar} from './weather.js';
import {brl} from './money.js';
import {recentDays,transact} from './finances.js';
import {spendableMoney} from './procurement-budget.js';
import {profileFor} from './resident-personality.js';
import {rememberShared} from './resident-mind.js';

export const WAYS=['equal','part','one'];
export const KEEP=[25,50],WEEKLY=[50,100,150,200,250,300];
// Where a village starts: everyone's wages are their own, and each pays in the same every week.
export const START=Object.freeze({way:'equal',keep:25,weekly:200});
export const CUSHION=10_000;                 // what people hold on to before paying into anything
export const PARTS=12,MONTH=30;              // a leaver's money comes back in monthly parts
export const LEND_DAYS=60,FOOD_DAYS=1;       // when lenders ask for their money again
export const BANK=Object.freeze({rate:.043,amounts:[2000,5000,10000],months:[6,12,24],
  incomeShare:.3,records:30,fine:.02,lateRate:.01,most:3});
const CLOSE=24;                              // friendship at which people help each other out
const DUES_WEEKS=4;                          // nobody is held to more than a month of missed weeks
const SETTLE_HOUR=18;                        // Sunday, when the friends sit down
const INCOME=['outsideWork','contributions','sales','guests','stall','courses','energy'];

const today=s=>calendar(s.time).absoluteDay;
const reais=c=>brl(c/100);
const cash=s=>Math.round(spendableMoney(s)*100);
const inStory=s=>s.mode!=='sandbox';
// Children pay nothing in and own no share. Pensioners do.
export const members=s=>grownUps(s).filter(r=>!r.farewell);
const names=people=>people.map(r=>r.name).join(people.length===2?' and ':', ');

export const purseOf=r=>r.purse??={own:0,share:0,home:0,owes:0};
export const own=r=>r.purse?.own||0;
export const sharing=s=>s.shares?.rule||START;
// The founders bought in with the money the village started with, in equal parts.
export function ensureShares(s){
 if(s.shares||!inStory(s))return s.shares;
 const founders=grownUps(s).filter(r=>r.joinedWeek===undefined);
 const entry=Math.floor(Math.round((s.finances?.opening??s.money)*100)/Math.max(1,founders.length));
 s.shares={rule:{...START},entry,loans:[],leavers:[],serial:0,hour:-1};
 for(const r of founders)purseOf(r).share=entry;
 return s.shares;
}

// ---- Wages
// What someone keeps of a wage, in cents, after the bus fare the village paid.
export function keeps(s,net){
 const {way,keep}=sharing(s);
 return way==='one'||net<=0?0:way==='equal'?net:Math.round(net*keep/100);
}
export const toVillage=(s,reaisNet)=>(Math.round(reaisNet*100)-keeps(s,Math.round(reaisNet*100)))/100;
export function takeWage(r,cents){purseOf(r).own+=cents;}
export function shareText(s){
 const {way,keep,weekly}=sharing(s);
 return way==='one'?'One shared purse':way==='part'?`Each keeps ${keep}% of their wages`:`Each pays in ${brl(weekly)} a week`;
}

// Small things people buy for themselves on a day in town, once a week at most. The price is
// theirs, the fun is theirs, and nothing reaches the stores.
const TREATS={
 books:['a second-hand book',1800],stories:['a cinema ticket',2400],food:['a slice of cake at the bakery',1400],
 making:['a good pencil and a notebook',1600],learning:['a magazine about something new',2000],
 nature:['a juice in the square under the trees',1100],growing:['a potted flower for the doorstep',1500],
 home:['a pretty mug',2200],community:['a coffee with an old friend',1600],
};
const TREAT_FUN=8;
export function treat(s,r,say){
 const purse=r.purse,day=today(s);
 if(!purse||purse.owes||purse.treat!==undefined&&day-purse.treat<7)return;
 const list=profileFor(r).interests.map(i=>TREATS[i]).filter(Boolean);
 if(!list.length)return;
 const [what,price]=list[Math.floor(day/7)%list.length];
 // Nobody spends their last money on cake.
 if(purse.own<price*3)return;
 purse.own-=price;purse.treat=day;
 r.needs.fun=Math.min(100,r.needs.fun+TREAT_FUN);
 rememberShared(s,r,`Treated myself to ${what} in town, with my own money.`);
 say?.(s,`${r.name} spent ${reais(price)} of their own on ${what}.`);
}

// ---- What members pay in
export const weeklyDue=s=>sharing(s).way==='equal'?Math.round(sharing(s).weekly*100):0;
// Nobody pays in the week they arrive, the founders' first week included.
const excused=(s,r)=>!!r.wellbeing?.ill||onLeave(s,r)||(r.joinedWeek??0)===Math.floor(today(s)/7);
export const daysToSettle=s=>{
 const {absoluteDay,hour}=calendar(s.time),left=6-absoluteDay%7;
 return (left||hour<SETTLE_HOUR?left:7);
};
// What someone has to find by Sunday evening.
export const dueBySunday=(s,r)=>weeklyDue(s)&&!r.farewell?(r.purse?.owes||0)+(excused(s,r)?0:weeklyDue(s)):0;
function settleWeek(s,{homeCost,say}){
 const c=s.shares,due=weeklyDue(s),payers=[],short=[];
 let total=0;
 for(const r of members(s)){
  const p=purseOf(r);
  if(due&&!excused(s,r))p.owes=Math.min(DUES_WEEKS*due,p.owes+due);
  if(p.owes){
   const n=Math.min(p.own,p.owes);
   p.own-=n;p.owes-=n;total+=n;
   if(n)payers.push(r);
   if(p.owes)short.push(r);
  }
 }
 // A close friend with plenty covers what is missing. It is between the two of them.
 for(const r of [...short]){
  const friend=members(s).filter(f=>f!==r&&(f.friendships?.[r.id]||0)>=CLOSE&&own(f)-r.purse.owes>=CUSHION+2*due&&!f.purse.owes)
   .sort((a,b)=>own(b)-own(a))[0];
  if(!friend)continue;
  const n=r.purse.owes;
  friend.purse.own-=n;r.purse.owes=0;total+=n;
  short.splice(short.indexOf(r),1);
  if(!payers.includes(friend))payers.push(friend);
  say(s,`${friend.name} covered ${reais(n)} of ${r.name}’s contribution.`);
  rememberShared(s,r,`${friend.name} covered my part of the week’s money. I won’t forget it.`);
 }
 if(total)transact(s,total/100,'contributions',`Weekly contributions from ${names(payers)}`);
 if(due&&total+short.length)say(s,`The friends paid ${reais(total)} into the shared savings.`+(short.length?` ${names(short)} still ${short.length===1?'owes':'owe'} part of it.`:''));
 for(const r of members(s))buyIn(s,r,c,homeCost,say);
}
// First the joining share, the same sum each founder put in. Then the home they live in.
export const homeDue=(r,cost)=>Math.max(0,cost-(r.purse?.home||0));
function buyIn(s,r,c,homeCost,say){
 const p=purseOf(r),spare=Math.floor((p.own-CUSHION)/2);
 if(spare<=0||p.owes)return;
 const entry=Math.min(spare,Math.max(0,c.entry-p.share));
 if(entry){
  p.own-=entry;p.share+=entry;
  transact(s,entry/100,'shares',`${r.name}: joining share`);
  if(p.share>=c.entry)say(s,`${r.name} has paid the whole joining share and owns as much of the village as anyone.`);
  return;
 }
 const cost=homeCost(s,r),part=Math.min(spare,homeDue(r,cost));
 if(!part)return;
 p.own-=part;p.home+=part;
 transact(s,part/100,'shares',`${r.name}: toward their home`);
 if(p.home>=cost)say(s,`${r.name} has paid for their part of the home they live in.`);
}

// ---- Loans between friends
const lentBy=(s,id)=>(s.shares?.loans||[]).filter(l=>l.from===id).reduce((n,l)=>n+l.left,0);
export {lentBy};
function lend(s,r,cents,due,why){
 purseOf(r).own-=cents;
 s.shares.loans.push({id:++s.shares.serial,from:r.id,left:cents,due});
 transact(s,cents/100,'loans',`${r.name}: lent ${why}`);
}
// Nobody goes hungry beside a friend with money in their pocket. True when it covers `need`.
export function chipIn(s,need,say){
 if(!s.shares||need<=0)return false;
 const able=members(s).filter(r=>own(r)>0).sort((a,b)=>own(b)-own(a));
 if(able.reduce((n,r)=>n+own(r),0)<need)return false;
 const gave=[];
 for(const r of able){
  const n=Math.min(own(r),need);
  if(!n)break;
  lend(s,r,n,today(s)+FOOD_DAYS,'for food');gave.push(r);need-=n;
 }
 say(s,`${names(gave)} lent the village money for food.`);
 return true;
}
// For something the village wants to build. Each keeps a cushion and their coming dues, and lends
// half of the rest. Someone who is unhappy here does not.
export function lenders(s,moodOf){
 if(!s.shares)return [];
 return members(s).filter(r=>!r.wellbeing?.leaving&&moodOf(s,r)>=50)
  .map(r=>({r,cents:Math.floor((own(r)-CUSHION-dueBySunday(s,r))/200)*100})).filter(v=>v.cents>=2000);
}
export function borrowFromFriends(s,moodOf,say){
 const list=lenders(s,moodOf);
 if(!list.length)return 'Nobody has money to spare right now.';
 for(const {r,cents} of list)lend(s,r,cents,today(s)+LEND_DAYS,'to the village');
 say(s,`${names(list.map(v=>v.r))} lent the village ${reais(list.reduce((n,v)=>n+v.cents,0))}. They would like it back in about two months.`);
 return '';
}

// ---- The credit cooperative in town
export function instalment(cents,months,rate=BANK.rate){
 return Math.ceil(cents*rate/(1-(1+rate)**-months));
}
export const bankLoans=s=>(s.shares?.loans||[]).filter(l=>l.from==='bank');
// Average earnings for thirty days, from complete days on record. Null without a month of records.
export function monthlyIncome(s){
 const day=today(s),since=calendar(s.finances?.dailySince??s.time).absoluteDay;
 if(day-since<BANK.records)return null;
 return (s.finances.daily||[]).filter(d=>d.day>=day-BANK.records&&d.day<day)
  .reduce((n,d)=>n+INCOME.reduce((m,k)=>m+Math.max(0,d.categories[k]||0),0),0);
}
export function loanOffer(s,amount,months){
 const cents=amount*100,monthly=instalment(cents,months),loans=bankLoans(s);
 const offer={amount,months,monthly,total:monthly*months,error:''};
 if(!inStory(s)||!BANK.amounts.includes(amount)||!BANK.months.includes(months))return {...offer,error:'Choose an amount and a term.'};
 const income=monthlyIncome(s),room=income===null?0:Math.floor(income*BANK.incomeShare)-loans.reduce((n,l)=>n+l.monthly,0);
 if(loans.some(l=>l.late))offer.error='An instalment is late. The cooperative lends again once it is paid.';
 else if(loans.length>=BANK.most)offer.error='Pay off one of the loans first.';
 else if(income===null)offer.error='The cooperative wants to see a month of accounts first.';
 else if(monthly>room)offer.error=`The village earned ${reais(income)} in the last 30 days. The cooperative allows instalments of up to ${reais(Math.max(0,room))} a month on that.`;
 return offer;
}
export function signLoan(s,amount,months,say){
 const offer=loanOffer(s,amount,months);
 if(offer.error)return offer.error;
 s.shares.loans.push({id:++s.shares.serial,from:'bank',left:amount*100,monthly:offer.monthly,months,paid:0,signed:today(s),due:null});
 say(s,`The credit cooperative approved a loan of ${brl(amount)}. It arrives the next working morning.`);
 return '';
}
const interestOn=(l,days)=>Math.round(l.left*BANK.rate*Math.min(1,Math.max(0,days)/MONTH));
const penalty=(l,day)=>l.late===undefined?0:Math.round(l.monthly*(BANK.fine+BANK.lateRate*(day-l.late)/MONTH));
// Paying everything back early leaves out the interest of the months still to come.
export function payoff(s,l){
 const day=today(s);
 return l.due===null?l.left:l.left+interestOn(l,day-(l.due-MONTH))+penalty(l,day);
}
export function payOffLoan(s,id,say){
 const l=bankLoans(s).find(l=>l.id===id);
 if(!l||l.due===null)return 'This loan has not arrived yet.';
 const cost=payoff(s,l);
 if(cost>cash(s))return `Paying it off takes ${reais(cost)}.`;
 transact(s,-l.left/100,'loans','Credit cooperative: loan paid off');
 transact(s,-(cost-l.left)/100,'interest','Credit cooperative: interest');
 s.shares.loans=s.shares.loans.filter(v=>v!==l);
 say(s,'The loan from the credit cooperative is paid off.');
 return '';
}
function bankDay(s,l,day,hour,say){
 if(l.due===null){
  if(day<=l.signed||day%7>=5||hour<10)return;
  l.due=day+MONTH;
  transact(s,l.left/100,'loans','Loan from the credit cooperative');
  say(s,`The cooperative’s ${reais(l.left)} arrived. The first instalment of ${reais(l.monthly)} is due on Day ${l.due+1}.`);
  return;
 }
 if(day<l.due)return;
 const interest=interestOn(l,MONTH),last=l.paid+1>=l.months||l.left+interest<=l.monthly;
 const principal=last?l.left:l.monthly-interest,extra=interest+penalty(l,day);
 if(principal+extra>cash(s)){
  if(l.late===undefined){l.late=l.due;say(s,`Savings could not cover the ${reais(principal+extra)} loan instalment. A fine and late interest are added until it is paid.`);}
  return;
 }
 transact(s,-principal/100,'loans','Credit cooperative: instalment');
 transact(s,-extra/100,'interest','Credit cooperative: interest');
 l.left-=principal;l.paid++;l.due+=MONTH;delete l.late;
 if(l.left<=0)say(s,'The last instalment to the credit cooperative is paid.');
}

// ---- Leaving and coming back
// Called while they are still in the village's records. What they put in is owed to them.
export function settleLeaver(s,r,say){
 if(!s.shares||!r.purse)return;
 const lent=lentBy(s,r.id),left=Math.max(0,r.purse.share+r.purse.home+lent-(r.purse.owes||0));
 s.shares.loans=s.shares.loans.filter(l=>l.from!==r.id);
 if(left<=0)return;
 s.shares.leavers.push({id:r.id,left,part:Math.ceil(left/PARTS),due:today(s)+MONTH});
 say(s,`${r.name} put ${reais(left)} into the village. It goes back to them in ${PARTS} monthly parts.`);
}
// Whoever returns gets their share back in place of the parts still to come.
export function settleArrival(s,r){
 if(!ensureShares(s))return;
 const claim=s.shares.leavers.find(l=>l.id===r.id);
 purseOf(r);
 if(!claim)return;
 r.purse.share=claim.left;
 s.shares.leavers=s.shares.leavers.filter(l=>l!==claim);
}
function repay(s,day,keep,nameOf,say){
 for(const l of [...s.shares.leavers]){
  if(day<l.due)continue;
  const n=Math.min(l.part,l.left);
  if(n>cash(s))continue;
  transact(s,-n/100,'shares',`${nameOf(l.id)}: part of the share they left`);
  l.left-=n;l.due+=MONTH;
 }
 s.shares.leavers=s.shares.leavers.filter(l=>l.left>0);
 // Friends wait until a week of groceries is safe.
 for(const l of s.shares.loans){
  if(l.from==='bank'||day<l.due)continue;
  const r=s.people.find(p=>p.id===l.from),n=Math.min(l.left,cash(s)-keep);
  if(!r||n<=0)continue;
  transact(s,-n/100,'loans',`${r.name}: money lent, paid back`);
  purseOf(r).own+=n;l.left-=n;
  if(!l.left)say(s,`${r.name} has back the money they lent.`);
 }
}

// Called from a slow step; acts once a game hour, so a longer step gives the same result.
// api = {say, homeCost(s,r) in cents, groceries: a week's in cents, nameOf}
export function sharesStep(s,api){
 if(!inStory(s)||s.stage!=='playing')return false;
 ensureShares(s);
 const {absoluteDay:day,hour}=calendar(s.time),slot=day*24+Math.floor(hour);
 if(s.shares.hour===slot)return false;
 const began=s.shares.hour<0;
 s.shares.hour=slot;
 if(began)return true;
 if(day%7===6&&Math.floor(hour)===SETTLE_HOUR&&s.shares.settled!==day){s.shares.settled=day;settleWeek(s,api);}
 if(Math.floor(hour)===10){
  for(const l of bankLoans(s))bankDay(s,l,day,hour,api.say);
  repay(s,day,api.groceries(),api.nameOf,api.say);
  s.shares.loans=s.shares.loans.filter(l=>l.left>0);
 }
 return true;
}

// ---- Looking ahead
// Loan instalments and leavers' parts the savings will have to cover, in reais.
export function owedAhead(s,days=7){
 const until=today(s)+days;
 return Math.round(bankLoans(s).filter(l=>l.due!==null&&l.due<=until).reduce((n,l)=>n+l.monthly,0)+
  (s.shares?.leavers||[]).filter(l=>l.due<=until).reduce((n,l)=>n+Math.min(l.part,l.left),0))/100;
}
// Weekly contributions the savings can count on. `earning(r)` is their pay until then, in cents.
// People who go and earn what is missing by themselves can be counted on for all of it.
export function duesAhead(s,days,earning){
 if(!weeklyDue(s)||daysToSettle(s)>days)return 0;
 return members(s).reduce((n,r)=>n+(s.offerPaidDays===false?Math.min(dueBySunday(s,r),own(r)+earning(r)):Math.min(dueBySunday(s,r),weeklyDue(s))),0)/100;
}
// What one person's groceries have cost a week, in cents. Null without a complete day.
export function foodShare(s){
 const past=recentDays(s);
 return past.days?Math.round(-(past.categories.household||0)*100/past.days*7/Math.max(1,s.people.length)):null;
}

// For the resident's own page.
export function ownMoneyLines(s,r,cost){
 const p=r.purse,due=dueBySunday(s,r),lent=lentBy(s,r.id);
 if(!p||!s.shares)return [];
 const lines=[sharing(s).way==='one'&&!p.own?'Everything they earn goes into the one shared purse.':`Has ${reais(p.own)} of their own.`+(due?` ${reais(due)} to pay in by Sunday evening.`:'')];
 lines.push(p.share>=s.shares.entry?`Has a full share in the village, ${reais(p.share)}.`:`Has paid ${reais(p.share)} of the ${reais(s.shares.entry)} joining share.`);
 if(p.home)lines.push(cost>p.home?`Has paid ${reais(p.home)} of ${reais(cost)} for their part of this home.`:`Has paid ${reais(p.home)} toward a home here.`);
 if(lent)lines.push(`The village owes them ${reais(lent)}.`);
 return lines;
}

export const validRule=x=>!!x&&typeof x==='object'&&WAYS.includes(x.way)&&KEEP.includes(x.keep)&&WEEKLY.includes(x.weekly)&&Object.keys(x).length===3;
const count=n=>Number.isSafeInteger(n)&&n>=0,maybe=(n,test=count)=>n===undefined||test(n);
export function validShares(s){
 if(!s.people.every(({purse:p})=>p===undefined||p&&[p.own,p.share,p.home,p.owes].every(count)&&maybe(p.treat)))return false;
 const c=s.shares;
 if(c===undefined)return true;
 return !!c&&validRule(c.rule)&&count(c.entry)&&count(c.serial)&&Number.isInteger(c.hour)&&c.hour>=-1&&maybe(c.settled)&&
  Array.isArray(c.leavers)&&c.leavers.every(l=>l&&typeof l.id==='string'&&[l.left,l.part,l.due].every(count))&&
  Array.isArray(c.loans)&&new Set(c.loans.map(l=>l?.id)).size===c.loans.length&&c.loans.every(l=>l&&count(l.id)&&l.id<=c.serial&&count(l.left)&&
   (l.from==='bank'?[l.monthly,l.months,l.paid,l.signed].every(count)&&(l.due===null||count(l.due))&&maybe(l.late):count(l.due)&&s.people.some(r=>r.id===l.from)));
}
// One line for playtest scripts.
export const debugLine=s=>({way:sharing(s).way,own:s.people.map(r=>Math.round(own(r)/100)),owes:s.people.map(r=>Math.round((r.purse?.owes||0)/100)),
 loans:Math.round((s.shares?.loans||[]).reduce((n,l)=>n+l.left,0)/100)});
