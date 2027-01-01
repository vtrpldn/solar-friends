// What the resident page, the letters and the starting group say about ages and families.
import {names} from '../residents/roster.js';
import {BORN,RELATIVES,familyOf} from '../residents/kin.js';
import {calendar} from './weather.js';
import {ADULT,ageOf,ageText,birthdayOf,companions,isBaby,isChild,isSmall,kinship,needsBed,needsHelp,onLeave,partyBeds,relatives,RETIRES,schoolAge,YEAR} from './family.js';
import {mindedBy,PENSION,schoolDay,waitingFor} from './care.js';
import {brl} from './money.js';

const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const list=items=>items.length<2?items.join(''):items.slice(0,-1).join(', ')+' and '+items.at(-1);
const today=s=>calendar(s.time).absoluteDay;
export function birthdayText(r){
 const {month,day}=calendar(((birthdayOf(r)+YEAR)*24+3)*3200/24);
 return `${day+1} ${MONTHS[month]}`;
}
const ageAtStart=id=>{const years=-BORN[id]/YEAR;return years>=2?String(Math.floor(years)):Math.floor(years*12)+' months';};
/** "Clara, 7" for everyone who would come along with this person. */
export const withThem=(s,id)=>list((s?companions(s,id):familyOf(id).map(k=>({id:k}))).map(k=>`${names[k.id]}, ${s?ageText(s,k):ageAtStart(k.id)}`));
/** One line for a letter: who comes, and the beds it takes. */
export function familyLetter(s,id){
 const party=companions(s,id);
 if(!party.length)return '';
 const beds=partyBeds(s,id),who=list(party.map(k=>`my ${RELATIVES[k.id]?.to||'child'} ${names[k.id]} (${ageText(s,k)})`));
 return `I would come with ${who}. We need ${beds===1?'one bed; the little one sleeps beside me':beds+' beds in one home'}.`;
}
export const roleLine=(s,r,role)=>isBaby(s,r)?ageText(s,r)+' old':`${ageText(s,r)} · ${role}`;
/** What someone is doing, when it is about their age or about care. Empty otherwise. */
export function familyStatus(s,r){
 if(r.action==='carried'){
  const by=s.people.find(p=>p.id===r.minder)||relatives(s,r)[0];
  return by?'In '+by.name+'’s arms':'';
 }
 if(r.away)return r.away.phase!=='gone'?(r.away.why==='school'?'Walking to the school bus':'On the way to the maternity ward'):
  r.away.why==='school'?'At school in town':'At the maternity ward in town';
 if(r.help?.by&&!r.help.done&&!r.needTask&&s.people.some(p=>p.id===r.help.by&&p.downtime?.kind==='help'&&p.downtime.arrived))return 'Getting a hand from '+names[r.help.by];
 return '';
}
/** Lines for the Family heading on the resident page. */
export function familyLines(s,r){
 const lines=[],kin=relatives(s,r),first=r.name;
 lines.push(`${isBaby(s,r)?ageText(s,r)+' old':ageText(s,r)+' years old'}. Birthday on ${birthdayText(r)}.`);
 if(kin.length)lines.push('Family here: '+list(kin.map(p=>`${p.name} (${kinship(s,p,r)||'family'})`))+'.');
 const waiting=companions(s,r.id);
 if(waiting.length){
  const who=list(waiting.map(k=>`${names[k.id]}, ${ageText(s,k)}`)),extra=partyBeds(s,r.id)-1;
  lines.push(r.familyDay!==undefined?`${who}, moves in on Day ${r.familyDay+1}.`:
   `${who}, waits elsewhere until ${first} has a home${extra?` with ${extra===1?'a free bed':extra+' free beds'}`:' of their own'}.`);
 }
 if(isSmall(s,r)){
  const by=s.people.find(p=>p.id===r.minder);
  lines.push(by?`${by.name} is looking after ${first} now.`:r.sleepUntil||r.tentPhase==='inside'?'Asleep.':r.away?.phase==='gone'?'At school.':`Nobody is free to look after ${first} right now.`);
  if(!needsBed(r))lines.push('Sleeps beside a parent and needs no bed yet.');
 }
 if(isChild(s,r))lines.push('Does no work. Eats '+(isBaby(s,r)?'a spoonful of what the others eat':isSmall(s,r)?'half an adult’s plate':ageOf(s,r)<10?'three quarters of an adult’s plate':'a full plate')+'.');
 if(schoolAge(s,r))lines.push('Takes the 06:50 bus to school on weekdays and is back at 12:10.'+(schoolDay(s)||today(s)%7>=5?'':' School is closed for the holidays.'));
 const mine=mindedBy(s,r);
 if(mine.length)lines.push(`Looking after ${list(mine.map(c=>c.name))}. It counts as part of their working day.`);
 if(needsHelp(s,r)){
  const by=r.help?.by&&!r.help.done&&names[r.help.by];
  lines.push('Needs a hand to get up and wash, morning and evening.'+(by?` ${by} is helping now.`:''));
  if(r.missedHelp)lines.push(`Nobody was free to help ${r.missedHelp===1?'once':r.missedHelp+' times'} so far.`);
 }
 if(ageOf(s,r)>=RETIRES)lines.push(`Retired. Draws a state pension of ${brl(PENSION)} on the first of each month.`);
 if(r.expecting&&today(s)>=r.expecting.due-182)lines.push(`Expecting a baby around Day ${r.expecting.due+1}.`);
 if(r.leaveUntil>today(s))lines.push(`On parental leave until Day ${r.leaveUntil+1}.`);
 else if(onLeave(s,r))lines.push('On leave until the birth.');
 if(r.partner&&!r.expecting&&kin.every(p=>!isSmall(s,p))&&ageOf(s,r)<45){
  const partner=s.people.find(p=>p.id===r.partner),missing=partner?waitingFor(s,r):[];
  if(missing.length)lines.push(`If they ever have a child, they first want ${list(missing)}.`);
 }
 return lines;
}
/** Why the page shows no town work for this person. */
export const noTownWork=(s,r)=>isChild(s,r)?`${ageOf(s,r)>=14?'Paid work in town starts at '+ADULT:'Too young to work'}.`:'';
/** The one choice about minding: everyone takes turns, or only the family. */
export function mindingChoice(s,refresh){
 const label=document.createElement('label'),box=document.createElement('input');
 label.className='family-choice';
 box.type='checkbox';box.checked=!!s.mindOwn;box.dataset.family='own';
 box.onchange=()=>{if(box.checked)s.mindOwn=true;else delete s.mindOwn;refresh();document.querySelector('[data-family="own"]')?.focus();};
 label.append(box,' Ask the family first to look after small children. Others step in only when nobody in the family can.');
 return label;
}
