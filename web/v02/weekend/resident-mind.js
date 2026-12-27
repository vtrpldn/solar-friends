import {shareRitual} from './traditions.js';
import {calendar} from './weather.js';
import {hobbyFor} from './personal-hobbies.js';
import {scriptFor} from './resident-dialogue.js';
import {foodPortions} from './food-storage.js';
import {profileFor,leisureRank,keeperOf} from './resident-personality.js';
import {COMFORTS,SPEAK_UP,strainOf} from './wellbeing.js';
import {currentDream,dreamsFor,dreamProgress,dreamsDone,fulfilled,readyForNext,validDreams} from './dreams.js';
import {LEISURE_RELIEF,repairTalk,clearTheAir,spentTime,atOdds,warmer,talkWorth} from './friction.js';

const PHYSICAL = ['hunger', 'hydration', 'bladder', 'bowels', 'hygiene'];
const TOPICS = {
  growing: 'growing food', food: 'food and cooking', nature: 'the land around them',
  making: 'making and repairing things', books: 'books', home: 'making a home',
  stories: 'stories from before the village', community: 'life together', learning: 'something they have learned',
};

export function ensureMind(r) {
  return r.mind ??= {memories: [], quietUntil: 0};
}

function remember(s, r, kind, text, other) {
  const mind = ensureMind(r);
  mind.memories.unshift({kind, text, time: s.time, ...(other ? {other: other.id} : {})});
  mind.memories.length = Math.min(6, mind.memories.length);
}

export function committed(r) {
  return r.job != null || r.operation != null || r.linkJob != null || !!r.cargo;
}

export function wantsConversation(s, r, initiator) {
  if (r === initiator || r.welcome || initiator.welcome || r.canoe || r.needTask || r.tentPhase || r.sleepUntil || r.action === 'rest' ||
      r.action === 'town' || r.outsideWork || r.cargo || r.energy < 35 ||
      (r.mind?.quietUntil || 0) > s.time || PHYSICAL.some(k => r.needs?.[k] < 30)) return false;
  const operation=s.operations?.find(o=>o.id===r.operation && !o.done);
  if(operation && ['return','deliver'].includes(operation.phase))return false;
  // Someone already busy only takes a social break if they need one too.
  if (committed(r)) return r.needs.social < 35;
  const limit = profileFor(r).temperament.acceptsAt + ((r.friendships?.[initiator.id] || 0) >= 64 ? 10 : 0);
  return r.needs.social < limit || (initiator.needs.social < 15 && r.energy >= 45);
}

export function conversationPartners(s, r) {
  const interests = profileFor(r).interests;
  const score = other => {
    const shared = profileFor(other).interests.filter(topic => interests.includes(topic)).length;
    // Seek out a lonely friend first, while respecting their existing
    // consent and quiet time. Friends also gravitate to familiar company.
    return (other.needs.social<25?8:0) + (100 - other.needs.social) / 10 + (r.friendships?.[other.id] || 0) / 20 + shared * 2
      - Math.hypot(other.x - r.x, other.z - r.z) / 3 - (atOdds(s,r,other)?12:0);
  };
  return s.people.filter(p => wantsConversation(s, p, r)).sort((a, b) => score(b) - score(a));
}

export function concern(s, r) {
  if (r.energy < 35) return 'I need to rest before I take on anything else.';
  if (r.needs?.hunger < 30) return 'It is hard to think about much until I have eaten.';
  if (Math.min(r.needs?.bladder ?? 100, r.needs?.bowels ?? 100) < 30) return 'I need a toilet break first.';
  return sharedConcern(s, r);
}
// What a friend would say to the others: about the village and how they are, not a passing bodily need.
export function sharedConcern(s,r){
  return passingConcern(s,r)?.text??null;
}
// Wishing for a house or a hammock is for the roda, not for every conversation.
const passingConcern=(s,r)=>CONCERNS.filter(topic=>!COMFORTS.includes(topic))
  .map(topic=>meetingConcern(s,r,topic)).find(Boolean)??null;
const CONCERNS=['rest','food','water','wash','social','fun','home','place'];
const SAYS={
  rest:'I am worn out. I need the pace to ease for a while.',
  food:'The pantry is getting low. I want us to have enough to share.',
  water:'We need reliable drinking water. I want to help sort it out.',
  wash:'I would feel better if there were always time and water to wash up.',
  social:'I would like a little company.',
  fun:'I need a little time for something I enjoy.',
  home:'I have been in a tent for weeks. I would like a door of my own.',
  place:'There is nowhere here to just unwind at the end of a day.',
};
export function concernText(topic,r){
  if(topic==='social' && profileFor(r).interests.includes('community'))return 'I miss sitting down with someone without rushing.';
  return SAYS[topic];
}
// Anyone can raise anything that has been going on for them. Someone has to
// notice a low pantry before it hurts, and that is whoever knows food best.
export function meetingConcern(s,r,topic){
  const now={
    rest:()=>r.energy < 35,
    food:()=>foodPortions(s) < s.people.length && keeperOf(s.people,'food')===r,
    water:()=>s.infrastructure?.thirst && keeperOf(s.people,'water')===r,
    wash:()=>r.needs?.hygiene < 30,
    social:()=>r.needs?.social < 35,
    fun:()=>r.needs?.fun < profileFor(r).temperament.breakAt,
  };
  for(const key of topic?[topic]:CONCERNS)
    if(strainOf(r,key)>=SPEAK_UP || now[key]?.())return {topic:key,text:concernText(key,r)};
  return null;
}

export function conversationFor(s, a, b) {
  const repair=repairTalk(s,a,b);
  if(repair)return repair;
  const topic=conversationTopic(s,a,b);
  if(topic.kind!=='support')for(const [artist,friend] of [[a,b],[b,a]]){
    const album=artist.mind?.album;
    if(!album || album.shared || (artist.friendships?.[friend.id]||0)<20)continue;
    const hobby=hobbyFor(artist);
    return {kind:'interest',lead:artist.id,topic:hobby.title,subject:hobby.title,album:true,
      lines:[hobby.question,hobby.reply]};
  }
  return scriptFor(s,a,b,topic);
}

function conversationTopic(s, a, b) {
  const worried = [a, b].find(r => concern(s, r));
  if (worried) return {kind: 'support', topic: 'how things are going', worried: worried.id, reason: concern(s, worried), about: passingConcern(s, worried)?.topic};
  const shared = profileFor(a).interests.filter(topic => profileFor(b).interests.includes(topic));
  if (shared.length) {
    const count = (a.mind?.memories || []).filter(m => m.kind === 'conversation').length;
    return {kind: 'interest', topic: TOPICS[shared[count % shared.length]]};
  }
  return {kind: 'catch-up', topic: 'life in the village'};
}

// Any pleasant talk takes a little off a strain that has not come to a head.
const TALK_EASE=8;
export function finishConversation(s, a, b, conversation) {
  const exchange = conversation || conversationFor(s, a, b);
  const album=(exchange.lead===a.id?a:b).mind?.album;
  if(exchange.album && album)album.shared=true;
  const repaired=exchange.kind==='repair', worth=talkWorth(s,a,b);
  if(repaired)clearTheAir(s,a,b);
  else spentTime(s,a,b,TALK_EASE);
  for (const [r, other] of [[a, b], [b, a]]) {
    r.friendships ??= {};
    // A common interest and being listened to are meaningful in different ways.
    const gain = exchange.kind === 'interest' ? 7 : exchange.kind === 'support' && exchange.worried === r.id ? 8 : 4;
    r.friendships[other.id] = warmer(r.friendships[other.id] || 0, gain * worth);
    const text = repaired ? `${other.name} and I talked over what had been bothering us.` : exchange.kind === 'support'
      ? exchange.worried === r.id ? `${other.name} listened when I said, “${exchange.reason || 'I could use some company.'}”` : `I listened to ${other.name} talk about how things are going.`
      : `I enjoyed talking with ${other.name} about ${exchange.topic}.`;
    if(exchange.kind==='support' && exchange.worried===r.id)
      r.needs.fun=Math.min(100,r.needs.fun+5);
    const line=exchange.lines?.[0];
    const recollection=!repaired && typeof line==='string' && line.length<=100
      ? (exchange.lead===r.id ? other.name+' listened when I said, “'+line+'”' : 'I listened to '+other.name+' say, “'+line+'”')
      : text;
    remember(s, r, 'conversation', recollection, other);
    // More reserved residents need a longer interval before another invitation.
    ensureMind(r).quietUntil = s.time + (100 - profileFor(r).temperament.acceptsAt);
    r.needHistory ??= {};
    r.needHistory.social = (r.needHistory.social || 0) + 1;
  }
}

// A day the whole village shared: a mutirão, a festa, a course taught.
export function rememberShared(s, r, text) {
  remember(s, r, 'milestone', text);
}

export function rememberLeisure(s, a, b, memory, bond=2) {
  spentTime(s,a,b,LEISURE_RELIEF);
  for(const [r,other] of [[a,b],[b,a]]){
    r.friendships??={};
    r.friendships[other.id]=warmer(r.friendships[other.id]||0,bond);
    const visit=r.downtime||r.needTask;
    if(visit?.circle||visit?.slot!=null||visit?.kind==='thermos')
      shareRitual(s,r,other,visit.circle?visit.kind:visit.kind==='thermos'?'thermos':'venue',
        visit.label.split(' · ')[0].split(' with ')[0],visit.site,visit.anchor);
    // An especially popular pastime shouldn't crowd out every other memory.
    const text=other.name+' and I '+memory;
    if(!r.mind?.memories.some(m=>m.text===text))remember(s,r,'personal',text,other);
  }
}

export function finishPersonalTime(s, r, label) {
  remember(s, r, 'personal', `${label}. ${profileFor(r).reflection}`);
  ensureMind(r).quietUntil = s.time + (100 - profileFor(r).temperament.acceptsAt);
}

// The dream someone holds now. After the last one, their final dream stays as done.
export function aspirationStatus(s, r, catalog) {
  const next = currentDream(r), wish = next || dreamsFor(r).at(-1);
  if (!next) return {...wish, status: 'Came true', complete: true, done: dreamsDone(r)};
  const progress = dreamProgress(s, r, wish, catalog), complete = fulfilled(progress);
  const status = complete ? (wish.build ? 'Built' : 'Came true') : wish.build ? (progress.started ? 'Taking shape' : 'Hoping for this')
    : `${progress.have} of ${progress.need} ${progress.unit}`;
  return {...wish, status, complete, done: dreamsDone(r)};
}

// Returns a line for the village log when a dream comes true.
export function noticeAspiration(s, r, catalog, sites=s.projects) {
  const wish = currentDream(r);
  if (!wish || !readyForNext(s, r) || !fulfilled(dreamProgress(s, r, wish, catalog, sites))) return '';
  const mind = ensureMind(r);
  if (mind.fulfilled) mind.dreams = (mind.dreams || 0) + 1;
  else mind.fulfilled = wish.key;
  mind.dreamDay = calendar(s.time).absoluteDay;
  if (r.needs) r.needs.fun = Math.min(100, r.needs.fun + 20);
  remember(s, r, 'milestone', wish.key ? `${wish.label} is built. ${wish.reason}` : `${wish.label}. It came true.`);
  const next = currentDream(r);
  return `${r.name}’s dream came true: ${wish.label.toLowerCase()}. ${next ? `Next, ${r.name} hopes for this: ${next.label.toLowerCase()}.` : `${r.name} has everything they hoped for here.`}`;
}

// Preferences only rank work within an already chosen category. They never
// override food/water priorities, steal assignments, or create player blueprints.
export function workPreference(r, key) {
  const profile = profileFor(r);
  return (currentDream(r)?.build === key ? 3 : 0) + (profile.strengths.includes(key) ? 2 : 0);
}

export function leisurePreference(r, kind) {
  const favorites = profileFor(r).favorites;
  const rank = leisureRank(favorites,kind);
  return rank < 0 ? 0 : favorites.length - rank;
}

export function currentThought(s, r, catalog) {
  if(r.downtime?.kind==='hobby' || r.needTask?.hobby)return 'I’ve got a little time for '+hobbyFor(r).title+'.';
  if(r.needTask?.conversation?.album)return r.needTask.conversation.lines[r.needTask.conversation.lead===r.id?0:1];
  if (r.needTask?.kind === 'social') return `Making time to talk about ${r.needTask.conversation?.topic || 'life in the village'}.`;
  if (r.needTask?.kind === 'fun') return profileFor(r).reflection;
  if (r.tentPhase || r.sleepUntil) return 'Time to rest. The village can wait a little.';
  const worry = concern(s, r);
  if (worry) return worry;
  const project = s.projects.find(p => p.id === r.job);
  const dream = currentDream(r);
  if (project && dream?.build === project.key) return dream.reason;
  if (project && workPreference(r, project.key)) return 'This is work I know how to do. I want to do it well.';
  return dream && !aspirationStatus(s, r, catalog).complete ? dream.reason : 'Something I hoped for is here. I want to enjoy it too.';
}

export function validMind(r, people, time) {
  if(r.rituals!==undefined && (!Array.isArray(r.rituals)||r.rituals.length>10||r.rituals.some(v=>
    !v || !people.some(p=>p!==r&&p.id===v.friend)||typeof v.label!=='string'||typeof v.kind!=='string'||
    !Number.isInteger(v.count)||v.count<1||!Number.isInteger(v.day)||!Number.isInteger(v.hour)||
    (v.anchor && !Number.isFinite(v.anchor.x+v.anchor.z)))))return false;
  const m = r.mind;
  if (m === undefined) return true; // Existing villages acquire memories as they live.
  const album=m?.album;
  if(album!==undefined && (!Number.isSafeInteger(album?.pages) || album.pages<1 ||
    !Number.isSafeInteger(album.day) || album.day<0 || typeof album.shared!=='boolean' || !hobbyFor(r)))return false;
  return !!m && typeof m === 'object' && !Array.isArray(m) &&
    Number.isFinite(m.quietUntil) && m.quietUntil >= 0 && m.quietUntil <= time + 100 &&
    (m.fulfilled === undefined || m.fulfilled === profileFor(r).aspiration.key) &&
    validDreams(m, r) && Array.isArray(m.memories) && m.memories.length <= 6 && m.memories.every(memory =>
      memory && ['conversation', 'personal', 'milestone'].includes(memory.kind) &&
      typeof memory.text === 'string' && memory.text.length > 0 && memory.text.length <= 300 &&
      Number.isFinite(memory.time) && memory.time >= 0 && memory.time <= time &&
      (memory.other === undefined || (memory.other !== r.id && people.some(p => p.id === memory.other))));
}

// An interrupted attempt leaves no finished page. A friend can hear about
// the collection once, when the two next have a conversation.
export function enjoyHobby(s,r,a){
  if(a.elapsed<Math.min(24,a.duration) || a.finishedPage)return;
  const day=calendar(s.time).absoluteDay;
  const mind=ensureMind(r);
  if(mind.album?.day===day)return;
  a.finishedPage=true;
  const pages=(mind.album?.pages||0)+1;
  mind.album={day,pages,shared:mind.album?.shared||false};
  r.needs.fun=Math.min(100,r.needs.fun+8);
  if(pages===1)rememberShared(s,r,hobbyFor(r).memory);
  else if(pages%5===0)rememberShared(s,r,'I put together another five pages of '+hobbyFor(r).title+'.');
}
