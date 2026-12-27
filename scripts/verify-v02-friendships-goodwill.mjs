import assert from 'node:assert/strict';
import {village,addSite,advance,advanceUntil,DAY,HOUR} from './fixtures.mjs';
import {PROJECTS,MATERIALS,applicants,save,restore,restoreWithReason,materialCount} from '../web/v02/weekend/simulation.js';
import {CAST} from '../web/v02/residents/roster.js';
import {askToTalk,atOdds,companyPace,frictionStep,removeTies,strainBetween,talkAsked,villageTies,FADE_AFTER,FADE_FLOOR,STRAINED} from '../web/v02/weekend/friction.js';
import {answerRequest,declineRequest,goodwillTier,priceFactor,requestStep,seedReturn,weeklyLetters,REQUEST_DAYS,REQUEST_EVERY} from '../web/v02/weekend/goodwill.js';
import {contentment,currentDream,dreamsDone,dreamsFor} from '../web/v02/weekend/dreams.js';
import {aspirationStatus,conversationFor,finishConversation,noticeAspiration} from '../web/v02/weekend/resident-mind.js';
import {enjoyVenue,feelOf,playHand,tournamentWinner,VENUE_FEEL} from '../web/v02/weekend/venue-feel.js';
import {inviteFriends,replyTo,leisureHour,visitorsAt} from '../web/v02/weekend/leisure.js';
import {tradeQuote} from '../web/v02/weekend/physical-trade.js';
import {ensureCommunity} from '../web/v02/weekend/village-life.js';
import {COMMUNITY} from '../web/v02/library/community-defs.js';

const at=(day,hour)=>day*DAY+(hour-9)*HOUR;
const comfort=s=>{for(const r of s.people){r.energy=90;for(const k of Object.keys(r.needs))r.needs[k]=90;}};

// Friction: housemates with different hours, worn-out workmates, distance and making up.
{
 const {s}=village({sandbox:true}),[iara,bento,luz,caua,nina]=s.people,lines=[];
 const say=(_,text)=>lines.push(text);
 s.time=at(1,10);frictionStep(s,say);
 iara.home=caua.home=7;
 iara.friendships={caua:30,bento:50};caua.friendships={iara:30};bento.friendships={iara:50};
 for(let day=2;day<16;day++){s.time=at(day,1);frictionStep(s,say);}
 assert(atOdds(s,iara,caua)&&atOdds(s,caua,iara));
 assert.equal(lines.filter(t=>/Iara and Cauã.*different hours/.test(t)).length,1,'said once');
 assert(iara.friendships.caua<30&&iara.friendships.caua>=FADE_FLOOR);
 assert(iara.friendships.bento<50,'friends who never meet drift apart');
 assert(!atOdds(s,bento,luz));
 assert.deepEqual(villageTies(s,iara).strained,[caua]);
 const loaded=restore(save(s));assert(loaded);assert(atOdds(loaded,loaded.people[0],loaded.people[3]));
 // Coworkers at odds are slower, close friends faster, strangers neither.
 for(const r of [iara,caua,bento]){r.job=5;r.walk=[];r.action='build';}
 assert.equal(companyPace(s,iara),.9);bento.job=null;caua.job=null;
 nina.job=5;nina.walk=[];assert.equal(companyPace(s,iara),1);
 iara.friendships.nina=70;assert.equal(companyPace(s,iara),1.08);
 // Asking clears it, through the ordinary meeting.
 iara.job=nina.job=null;for(const r of s.people)r.action='idle';
 assert.match(askToTalk(s,bento,luz),/nothing to settle/);
 assert.equal(askToTalk(s,iara,caua),'');assert(talkAsked(s,caua,iara));assert.match(askToTalk(s,caua,iara),/already/);
 iara.home=caua.home=null;s.time=at(16,10);comfort(s);
 advanceUntil(s,()=>!atOdds(s,iara,caua),{seconds:4*HOUR,message:'the two talk it over'});
 assert(!talkAsked(s,iara,caua));
 assert(iara.mind.memories.some(m=>/talked over/.test(m.text)));
 assert.equal(conversationFor(s,iara,caua).kind==='repair',false);
 // Leaving the village: records go, and a save that still has them loads.
 removeTies(s,'nina');assert(!Object.keys(s.ties.pairs).some(k=>k.includes('nina')));
 s.ties.pairs['iara|joana']={met:0,strain:50};
 assert(!restore(save(s)).ties.pairs['iara|joana']);
 s.ties.pairs['bento|iara'].strain=101;assert.match(restoreWithReason(save(s)).reason,/Ties/);
}
{
 const {s}=village({sandbox:true}),[a,b]=s.people;
 s.time=at(1,10);frictionStep(s);
 for(const r of [a,b]){r.job=3;r.action='build';r.energy=20;r.walk=[];}
 let hours=0;while(!atOdds(s,a,b)){s.time+=HOUR;frictionStep(s);assert(++hours<24);}
 assert(hours>=Math.floor(STRAINED/6),'strain takes hours to build');
 b.job=null;const before=strainBetween(s,a,b);
 finishConversation(s,a,b,{kind:'catch-up',topic:'x'});assert(strainBetween(s,a,b)<before,'ordinary company helps');
 const {friendships}=a,start=friendships[b.id];
 for(let i=0;i<20;i++)finishConversation(s,a,b,{kind:'catch-up',topic:'x'});
 assert(friendships[b.id]<=start+4*2+18,'many talks in one day are worth little');
 const legacy=JSON.parse(save(s));delete legacy.ties;assert(restore(JSON.stringify(legacy)),'saves from before friction load');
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

// Dreams: everyone has three, they arrive one at a time and stay in the save.
{
 for(const id of CAST){
  const list=dreamsFor({id});assert.equal(list.length,3,id);
  for(const d of list)assert(d.label&&d.reason&&(!d.build||PROJECTS[d.build]),id);
 }
 const {s}=village({sandbox:true}),luz=s.people[2];
 addSite(s,'kitchen',{x:40,z:40});
 assert.match(noticeAspiration(s,luz,PROJECTS),/dream came true.*festa to remember/);
 assert.equal(dreamsDone(luz),1);assert.equal(contentment(luz),.92);
 luz.mind.festas=3;assert.equal(noticeAspiration(s,luz,PROJECTS),'','one a day');
 assert.equal(aspirationStatus(s,luz,PROJECTS).status,'Came true');
 s.time+=DAY;assert.match(noticeAspiration(s,luz,PROJECTS),/to be known/);
 assert.equal(aspirationStatus(s,luz,PROJECTS).status,'0 of 3 close friends');
 const loaded=restore(save(s));assert(loaded);assert.equal(currentDream(loaded.people[2]).label,'To be known');
 luz.friendships={iara:70,bento:70,nina:70};s.time+=DAY;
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
console.log('PASS friction and making up, goodwill terms and requests, follow-up dreams, venue character, cards and invitations');
