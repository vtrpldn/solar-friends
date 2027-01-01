// What age means here: who works, who goes to school, how much someone eats and how fast they walk.
// Time passes for people as it does for crops: a day is a day and a year has 365 of them.
// Pure rules, read from a resident and the clock. What the village does about it is in care.js.
// Sources and estimates: docs/families.md.
import {CAST} from '../residents/roster.js';
import {BORN,RELATIVES,familyOf,CARRIES,MEN} from '../residents/kin.js';
import {DAY} from './weather.js';

export const YEAR=365;
export const WALKS=1.25,SCHOOL=4,ON_THEIR_OWN=6,GROWN=16,ADULT=18,RETIRES=65,SLOWER=75,HELPED=80;
// The village's days start at midnight and the story at 09:00 on the first of them.
const today=s=>Math.floor(s.time/DAY+9/24);
export const bornOn=r=>r.born??BORN[r.id]??-35*YEAR;
const yearsExact=(s,r)=>(today(s)-bornOn(r))/YEAR;
export const ageOf=(s,r)=>Math.floor(yearsExact(s,r));
export const birthdayOf=r=>((bornOn(r)%YEAR)+YEAR)%YEAR;
export function ageText(s,r){
 const age=ageOf(s,r),months=Math.floor(yearsExact(s,r)*12);
 return age>=2?String(age):months===1?'1 month':months<1?'newborn':months+' months';
}

export const isBaby=(s,r)=>yearsExact(s,r)<WALKS;                       // carried
export const isSmall=(s,r)=>yearsExact(s,r)<ON_THEIR_OWN;               // somebody keeps an eye on them
export const isChild=(s,r)=>yearsExact(s,r)<GROWN;
export const isElder=(s,r)=>yearsExact(s,r)>=RETIRES;
export const needsHelp=(s,r)=>yearsExact(s,r)>=HELPED;
export const grownUps=s=>s.people.filter(r=>!isChild(s,r));
export const schoolAge=(s,r)=>{const age=yearsExact(s,r);return age>=SCHOOL&&age<ADULT;};

// The last three months of pregnancy, and the months after a birth.
const DAYS={light:90,leave:28,after:120};
export const PREGNANCY=266;
export const expecting=r=>r.expecting||null;
export const onLeave=(s,r)=>r.leaveUntil>today(s)||!!r.expecting&&r.expecting.due-today(s)<=DAYS.leave;
export const LEAVE_AFTER=DAYS.after;
// No building, digging, carrying loads from the gate or road work.
export const lightWork=(s,r)=>yearsExact(s,r)>=SLOWER||!!r.expecting&&r.expecting.due-today(s)<=DAYS.light;
// Hours of work that make a full day.
export function workHours(s,r,usual){
 const age=yearsExact(s,r);
 return age>=HELPED?Math.min(usual,2):age>=SLOWER?Math.min(usual,4):age>=RETIRES?Math.min(usual,6):usual;
}
export const canWork=(s,r)=>!isChild(s,r)&&!onLeave(s,r);
// Paid work in town, and driving there for supplies.
export const townWorker=(s,r)=>{const age=yearsExact(s,r);return age>=ADULT&&age<RETIRES&&!onLeave(s,r)&&!lightWork(s,r);};
export const workers=s=>s.people.filter(r=>canWork(s,r));
export const agePace=(s,r)=>{const age=yearsExact(s,r);return age>=SLOWER?.75:age>=RETIRES?.9:1;};
export function walkPace(s,r){
 const age=yearsExact(s,r);
 return age<4?.6:age<6?.75:age<10?.9:age<SLOWER-5?1:age<HELPED?.9:.7;
}
export function sleepHours(s,r){
 const age=yearsExact(s,r);
 return age<SCHOOL?11:age<6?10.5:age<GROWN?9.5:null;
}
export const bedtimeOf=(s,r,usual)=>{const age=yearsExact(s,r);return age<6?19.5:age<13?20.25:usual;};

// A share of an adult's plate. Babies drink milk for six months, then eat a little of everything.
export function plateShare(s,r){
 const age=yearsExact(s,r);
 return age<.5?0:age<WALKS?.25:age<6?.5:age<10?.75:1;
}
export const platesADay=s=>Math.ceil(s.people.reduce((n,r)=>n+plateShare(s,r),0)*3-1e-6);

// Small children share a parent's bed.
export const needsBed=r=>!r.sharesBed;
export const sharesAtFirst=(s,r)=>isSmall(s,r);

// ---- Who belongs to whom
export const parentsOf=(s,r)=>r.parents?s.people.filter(p=>r.parents.includes(p.id)):
 RELATIVES[r.id]&&!isElderKin(r.id)?s.people.filter(p=>p.id===RELATIVES[r.id].with):[];
const isElderKin=id=>['mother','father'].includes(RELATIVES[id]?.to);
export const childrenOf=(s,r)=>s.people.filter(p=>p!==r&&(p.parents?.includes(r.id)||
 RELATIVES[p.id]?.with===r.id&&!isElderKin(p.id)));
// Everybody of the same household by blood or by choice.
export function relatives(s,r){
 return s.people.filter(p=>p!==r&&(related(p,r)||related(r,p)||r.partner===p.id));
}
const related=(a,b)=>!!a.parents?.includes(b.id)||RELATIVES[a.id]?.with===b.id;
// Everyone who goes when this person goes, themselves first: a partner, children who still need
// somebody, and their own old parents.
export function leavesWith(s,r){
 const party=[r];
 for(const p of party)for(const q of s.people)
  if(!party.includes(q)&&(p.partner===q.id||RELATIVES[q.id]?.with===p.id||q.parents?.includes(p.id)&&isChild(s,q)))party.push(q);
 return party;
}
// What `a` is to `b`, in a word.
export function kinship(s,a,b){
 if(a.partner===b.id)return 'partner';
 if(RELATIVES[a.id]?.with===b.id)return RELATIVES[a.id].to;
 const child=MEN.includes(a.id)?'son':CAST.includes(a.id)?'daughter':'child',parent=MEN.includes(a.id)?'father':'mother';
 if(a.parents?.includes(b.id))return child;
 const of=RELATIVES[b.id]?.with===a.id&&RELATIVES[b.id].to;
 if(of)return of==='grandson'?'grandmother':of==='mother'||of==='father'?child:parent;
 return b.parents?.includes(a.id)?parent:null;
}

// Relatives still to come with someone who writes, as stand-ins with an age.
export const companions=(s,id)=>[...familyOf(id).filter(k=>!s.people.some(r=>r.id===k)).map(k=>({id:k})),
 ...(s.gone||[]).filter(g=>g.parents.includes(id)&&!s.people.some(r=>r.id===g.id)).map(g=>({...g}))];
export const partyBeds=(s,id)=>1+companions(s,id).filter(r=>!sharesAtFirst(s,r)).length;
export const partyPlates=(s,id)=>3*(1+companions(s,id).reduce((n,r)=>n+plateShare(s,r),0));
export const canCarry=(s,r)=>CARRIES.includes(r.id)&&yearsExact(s,r)<45;
export const canFather=(s,r)=>MEN.includes(r.id)&&yearsExact(s,r)<65;
