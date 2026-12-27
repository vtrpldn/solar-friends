import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {PROJECTS,MATERIALS,applicants,save,restore,restoreWithReason,materialCount} from '../web/v02/weekend/simulation.js';
import {CAST} from '../web/v02/residents/roster.js';
import {askToTalk,atOdds,cameHome,clearTheAir,friendToCheer,frictionStep,grow,homeWish,makingAmends,removeTies,shareTime,strainBetween,strainReason,talkAsked,villageTies,APOLOGY,CLOSE,CLOSE_HOURS,DAY_HOURS,FRIENDS,FRIEND_HOURS} from '../web/v02/weekend/friction.js';
import {answerRequest,declineRequest,goodwillTier,priceFactor,requestStep,seedReturn,weeklyLetters,REQUEST_DAYS,REQUEST_EVERY} from '../web/v02/weekend/goodwill.js';
import {currentDream,dreamsDone,dreamsFor,DREAM_GAP} from '../web/v02/weekend/dreams.js';
import {assignmentScore} from '../web/v02/weekend/resident-decisions.js';
import {aspirationStatus,conversationFor,conversationPartners,finishConversation,noticeAspiration} from '../web/v02/weekend/resident-mind.js';
import {enjoyVenue,feelOf,playHand,tournamentWinner,VENUE_FEEL} from '../web/v02/weekend/venue-feel.js';
import {inviteFriends,replyTo,leisureHour,visitorsAt} from '../web/v02/weekend/leisure.js';
import {tradeQuote} from '../web/v02/weekend/physical-trade.js';
import {ensureCommunity} from '../web/v02/weekend/village-life.js';
import {COMMUNITY} from '../web/v02/library/community-defs.js';

const at=(day,hour)=>day*DAY+(hour-9)*HOUR;
const comfort=s=>{for(const r of s.people){r.energy=90;for(const k of Object.keys(r.needs))r.needs[k]=90;}};

// Friendship is hours together: weeks to become friends, months to become close.
{
 assert.equal(Math.round(grow(0,FRIEND_HOURS)),FRIENDS);assert.equal(Math.round(grow(0,CLOSE_HOURS)),CLOSE);
 let step=0;for(let i=0;i<CLOSE_HOURS*4;i++)step=grow(step,.25);
 assert(Math.abs(step-CLOSE)<1e-6,'small steps add up to the same friendship');
 assert.equal(grow(100,50),100);
 const {s}=village({sandbox:true}),[a,b]=s.people;s.time=at(1,10);
 for(let i=0;i<40;i++)finishConversation(s,a,b,{kind:'catch-up',topic:'x'});
 assert.equal(a.friendships[b.id],grow(0,DAY_HOURS),'nobody becomes a friend in one day of talking');
 // Friends who are apart for a season are still friends.
 a.friendships[b.id]=b.friendships[a.id]=70;
 for(let day=2;day<92;day++){s.time=at(day,1);frictionStep(s);}
 assert.equal(a.friendships[b.id],70);
}
// Strain: a housemate coming in late, told once, settled by the two of them.
{
 const {s}=village({sandbox:true}),[iara,bento,luz,caua,nina]=s.people,lines=[];
 const say=(_,text)=>lines.push(text);
 const night=(day,late,sleeper,energy=60)=>{
  s.time=at(day,23);
  Object.assign(sleeper,{restSite:7,tentPhase:'inside',tentAt:s.time-HOUR,sleepUntil:s.time+6*HOUR});
  Object.assign(late,{restSite:7,tentPhase:'enter',tentAt:s.time,sleepUntil:s.time+8*HOUR,sleepNight:day,energy});
  cameHome(s,late,say);cameHome(s,late,say);
  s.time=at(day+1,1);frictionStep(s,say);
 };
 const awake=()=>{for(const r of s.people)Object.assign(r,{restSite:null,tentPhase:null,sleepUntil:null,action:'idle'});};
 s.time=at(1,10);frictionStep(s,say);
 for(let day=1;day<=3;day++)night(day,caua,iara);
 assert.equal(strainBetween(s,iara,caua),0,'now and then is part of living together');
 night(4,caua,iara);assert.equal(strainBetween(s,iara,caua),6,'a second trip to bed the same night is not a second offence');
 let day=5;while(!atOdds(s,iara,caua))night(day++,caua,iara);
 assert(day>=10&&day<=14,'it takes many nights: '+day);
 assert.equal(lines.filter(t=>/Iara is upset with Cauã.*waking Iara/.test(t)).length,1,'said once');
 assert.deepEqual(villageTies(s,iara).strained,[caua]);
 iara.home=caua.home=7;assert.match(homeWish(s,iara),/rather not share a home with Cauã/);iara.home=caua.home=null;
 while(!talkAsked(s,iara,caua))night(day++,caua,iara);
 assert(day<=16,'the one at fault comes forward without being told');
 const before=iara.friendships?.caua||0;shareTime(s,iara,caua,1);assert.equal(iara.friendships.caua,before,'no friendship grows while at odds');
 awake();
 const loaded=restore(save(s));assert(loaded);assert(atOdds(loaded,loaded.people[0],loaded.people[3]));
 // The apology helps and brings a promise; it does not undo everything.
 const strain=strainBetween(s,iara,caua);
 const talk=conversationFor(s,iara,caua);assert.equal(talk.kind,'repair');assert.equal(talk.lead,'caua');
 finishConversation(s,iara,caua,talk);
 assert.equal(strainBetween(s,iara,caua),strain-APOLOGY);assert(!talkAsked(s,iara,caua));
 assert(iara.mind.memories.some(m=>/talked over/.test(m.text)));
 frictionStep(s,say);assert.match(lines.at(-1),/Cauã apologised to Iara, and promised to come in quietly/);
 assert.match(askToTalk(s,iara,caua),/just talked/);assert.match(askToTalk(s,bento,luz),/nothing to settle/);
 for(let i=0;i<14;i++)night(day++,caua,iara);
 assert.equal(strainBetween(s,iara,caua),0,'with the cause gone, it passes');
 night(day++,caua,iara,15);assert.match(strainReason(s,iara,caua),/promised to come in quietly, then woke Iara again/);
 // Close friends forgive more, and the player can bring a talk forward.
 bento.friendships={luz:70};night(day++,luz,bento);for(let i=0;i<3;i++)night(day++,luz,bento);
 assert.equal(strainBetween(s,luz,bento),3);
 assert.equal(askToTalk(s,luz,bento),'');assert.match(askToTalk(s,bento,luz),/already/);
 awake();for(const r of s.people)r.sleepNight=day;
 s.ties.asked=['bento|luz'];s.time=at(day,10);comfort(s);
 advanceUntil(s,()=>!talkAsked(s,luz,bento),{seconds:4*HOUR,message:'the two talk it over'});
 assert(bento.mind.memories.some(m=>/talked over/.test(m.text)));
 // Leaving the village: records go, and a save that still has them loads.
 removeTies(s,'nina');assert(!Object.keys(s.ties.pairs).some(k=>k.includes('nina')));
 s.ties.pairs['iara|joana']={day:0,hours:0,strain:0};
 assert(!restore(save(s)).ties.pairs['iara|joana']);
 s.ties.pairs['caua|iara'].strain=101;assert.match(restoreWithReason(save(s)).reason,/Ties/);
 const legacy=JSON.parse(save(s));delete legacy.ties;assert(restore(JSON.stringify(legacy)),'saves from before strain load');
}
// Shares of the work are compared over a week, leaving out whoever was in town.
{
 const {s}=village({sandbox:true}),[iara,bento,luz,caua,nina]=s.people;
 const week=(n,hours)=>{s.time=at(n*7+1,1);frictionStep(s);s.people.forEach((r,i)=>r.work+=hours[i]*HOUR);nina.action='town';s.time=at(n*7+2,1);frictionStep(s);nina.action='idle';s.time=at(n*7+8,1);frictionStep(s);};
 week(0,[30,40,5,30,0]);
 assert.equal(strainBetween(s,bento,luz),30);assert.match(strainReason(s,bento,luz),/Bento feels that Luz left most/);
 assert(!Object.values(s.ties.pairs).some(t=>t.by==='nina'),'town work is work');
 s.ties.asked=['bento|luz'];clearTheAir(s,luz,bento);assert(makingAmends(s,luz)&&!makingAmends(s,bento));
 s.time=at(9,1);s.people.forEach((r,i)=>r.work+=[30,40,30,30,30][i]*HOUR);s.time=at(15,1);frictionStep(s);
 assert.equal(strainBetween(s,bento,luz),0);
 s.people.forEach((r,i)=>r.work+=[30,40,2,30,30][i]*HOUR);s.time=at(22,1);frictionStep(s);
 assert.match(strainReason(s,bento,luz),/promised Bento a fairer share/);
 // A quiet week has nothing to compare.
 const calm=village({sandbox:true}).s;calm.time=at(1,1);frictionStep(calm);calm.people[0].work+=2*HOUR;calm.time=at(8,1);frictionStep(calm);
 assert(Object.values(calm.ties.pairs).every(t=>!t.strain));
}
// Friendship shows in choices, and never in how fast anyone works.
{
 const {s,sites:[p]}=village({sandbox:true,buildings:[{key:'kitchen',x:40,z:40}]}),[iara,bento,luz]=s.people;
 const pull=()=>assignmentScore(s,iara,p,null,null,{});
 bento.job=p.id;const stranger=pull();
 iara.friendships={bento:70};const friend=pull();
 s.ties={version:1,hour:0,day:0,pairs:{'bento|iara':{day:0,hours:0,strain:50,reason:'chores',by:'bento',since:0,last:0}},asked:[],news:[]};
 const odds=pull();assert(friend>stranger&&stranger>odds,'people choose their company at work');
 delete s.ties;bento.job=null;comfort(s);
 assert.equal(friendToCheer(s,iara),undefined);bento.needs.social=20;assert.equal(friendToCheer(s,iara),bento);assert.equal(friendToCheer(s,luz),undefined);
 // With a worry, a friend is worth the walk.
 for(const r of s.people)Object.assign(r,{x:30,z:30,walk:[],action:'idle'});
 for(const r of [bento,luz])r.needs.social=30;
 Object.assign(bento,{x:48});assert.equal(conversationPartners(s,iara)[0],luz);
 iara.needs.social=20;assert.equal(conversationPartners(s,iara)[0],bento);
}

// Goodwill: a new village is on neutral terms, and both ends of the scale matter.
{
 const {s}=village({materials:{beans:0},food:{beans:200}}),c=ensureCommunity(s);
 s.time=at(8,10);
 const quote=()=>tradeQuote(s,'beans',MATERIALS,materialCount).cents;
 assert.equal(goodwillTier(s),2);assert.equal(priceFactor(s),1);assert.equal(seedReturn(s),3);assert.equal(applicants(s).length,3);
 const usual=quote();
 c.goodwill=85;assert.equal(quote(),Math.round(usual*1.1));assert.equal(seedReturn(s),2);assert.equal(applicants(s).length,weeklyLetters(s));assert.equal(weeklyLetters(s),5);
 for(const [id,item] of Object.entries(MATERIALS))if(item.quantity&&item.price&&!tradeQuote(s,id,MATERIALS,()=>1000).error)assert(tradeQuote(s,id,MATERIALS,()=>1000).cents<item.price*100,id+': no buying to sell');
 c.goodwill=5;assert.equal(quote(),Math.round(usual*.9));assert.equal(seedReturn(s),0);assert.equal(applicants(s).length,1);
 // Neighbours ask in turn; helping is paid for and remembered, refusing is free.
 c.goodwill=40;delete c.askedDay;delete c.request;const lines=[],say=(_,t)=>lines.push(t);
 s.time=at(20,10);requestStep(s,say);assert(!c.request);
 const seen=new Set();
 for(let i=1;i<=3;i++){
  s.time=at(20+i*REQUEST_EVERY,10);requestStep(s,say);assert(c.request);seen.add(c.request.kind);
  assert(restore(save(s)));
  const {kind,amount}=c.request,before=c.goodwill,beans=s.materials.beans,wood=s.wood,owed=c.owed;
  if(kind==='timber'){s.wood=0;assert.match(answerRequest(s),/0 pieces/);assert(c.request);s.wood=10;}
  assert.equal(answerRequest(s),'');assert(c.goodwill>before);assert(!c.request);
  if(kind==='timber')assert.equal(s.wood,10-amount);
  if(kind==='hands')assert.equal(c.owed,owed+1);
 }
 assert.equal(seen.size,3);
 const settled=c.goodwill;
 s.time=at(20+4*REQUEST_EVERY,10);requestStep(s,say);declineRequest(s);assert.equal(c.goodwill,settled);
 s.time=at(20+5*REQUEST_EVERY,10);requestStep(s,say);s.time+=(REQUEST_DAYS+1)*DAY;requestStep(s,say);assert(!c.request);assert.equal(c.goodwill,settled);assert.match(lines.at(-1),/elsewhere/);
}

// Dreams: everyone has three, they arrive a season apart, and stay in the save.
{
 for(const id of CAST){
  const list=dreamsFor({id});assert.equal(list.length,3,id);
  for(const d of list)assert(d.label&&d.reason&&(!d.build||PROJECTS[d.build]),id);
 }
 const {s}=village({sandbox:true}),luz=s.people[2];
 addSite(s,'kitchen',{x:40,z:40});
 assert.match(noticeAspiration(s,luz,PROJECTS),/dream came true.*festa to remember/);
 assert.equal(dreamsDone(luz),1);
 luz.mind.festas=3;s.time+=DAY;assert.equal(noticeAspiration(s,luz,PROJECTS),'','the next one waits a season');
 assert.equal(aspirationStatus(s,luz,PROJECTS).status,'Came true');
 s.time+=DREAM_GAP*DAY;assert.match(noticeAspiration(s,luz,PROJECTS),/to be known/);
 assert.equal(aspirationStatus(s,luz,PROJECTS).status,'0 of 3 close friends');
 const loaded=restore(save(s));assert(loaded);assert.equal(currentDream(loaded.people[2]).label,'To be known');
 luz.friendships={iara:70,bento:70,nina:70};s.time+=DREAM_GAP*DAY;
 assert.match(noticeAspiration(s,luz,PROJECTS),/everything they hoped/);assert.equal(currentDream(luz),undefined);
 assert.equal(noticeAspiration(s,luz,PROJECTS),'');assert(restore(save(s)));
 luz.mind.dreams=3;assert.equal(restore(save(s)),null);
}

// Venues: each restores in its own way, and practice wins at cards without deciding every hand.
{
 for(const key of Object.keys(COMMUNITY))assert(VENUE_FEEL[key],key+' has a character');
 assert(new Set(Object.values(VENUE_FEEL).map(f=>[f.social,f.fun,f.energy].join())).size>=15);
 const visit=(key,company)=>{const r={id:'rafael',energy:50,needs:{social:30,fun:30}};enjoyVenue(r,key,60,company);return r;};
 assert(visit('dance-courtyard',true).needs.social>visit('redario',true).needs.social+10);
 assert(visit('redario',true).energy>visit('dance-courtyard',true).energy+10);
 assert.equal(visit('dance-courtyard',false).needs.social,30,'company needs company');
 const s={landSeed:4},novice={id:'iara',energy:20},expert={id:'luz',energy:90,mind:{hands:1e6}};
 let wins=0;for(let i=0;i<400;i++){novice.mind={};if(playHand(s,novice,expert,i,9)===expert)wins++;}
 assert(wins>230&&wins<340,'skill helps, luck remains: '+wins);
 const board={gameDay:4,scores:{iara:2,luz:5}},people=[{id:'iara'},{id:'luz'}];
 assert(!tournamentWinner({people,time:at(4,20)},board));
 assert.equal(tournamentWinner({people,time:at(4,21.1)},board).resident.id,'luz');
 assert(!tournamentWinner({people,time:at(4,22)},board),'announced once');
}

// Invitations: friends come now, even from a job when they need it, and say why when they cannot.
{
 const {s,sites:[p]}=village({sandbox:true,time:750,buildings:[{key:'casa-jogos',x:39,z:12}]});
 for(const [i,r] of s.people.entries())Object.assign(r,{x:37+i,z:18,walk:[]});
 comfort(s);
 const [iara,bento,luz,caua]=s.people;
 iara.cargo=true;bento.energy=20;luz.job=99;luz.needs.fun=60;caua.job=98;
 assert.match(replyTo(s,iara,p).why,/carrying/);assert.match(replyTo(s,bento,p).why,/tired/);assert(replyTo(s,luz,p).yes);assert.match(replyTo(s,caua,p).why,/finish a job/);
 iara.cargo=false;bento.energy=90;luz.job=caua.job=null;
 assert.match(inviteFriends(s,p),/on the way/);
 advance(s,{seconds:.2});
 const guests=visitorsAt(s,p);assert.equal(guests.length,2);assert.deepEqual([...p.guests].sort(),guests.map(r=>r.id).sort());
 assert(guests.every(r=>/already been|busy/.test(replyTo(s,r,p).why)));
 assert(restore(save(s)));
 s.time+=4*HOUR;leisureHour(s,[p],()=>{});assert.equal(p.inviteUntil,undefined);assert.equal(p.guests,undefined);
}
{
 const {s,sites:[p]}=village({sandbox:true,time:750,buildings:[{key:'domino-pavilion',x:39,z:12}]});
 comfort(s);const [iara,,,caua]=s.people;
 s.ties={version:1,hour:0,day:0,pairs:{'caua|iara':{met:0,strain:80,reason:'tired'}},asked:[]};
 caua.downtime={site:p.id,slot:0};
 assert.match(replyTo(s,iara,p).why,/rather not sit with Cauã/);
}
console.log('PASS friendship over time, strain and making up, choices, goodwill terms and requests, follow-up dreams, venue character, cards and invitations');
