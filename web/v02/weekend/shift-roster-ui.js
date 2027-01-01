import {townWorker} from './family.js';
import {brl} from './money.js';
import {OUTSIDE_JOBS} from './outside-work.js';
import {sharing,weeklyDue} from './resident-money.js';
import {paidDaysOn} from './work-for-food.js';
import {applyRoster,setShift,shiftChoices,shiftHours,shiftNet,suggestRoster,weeklyWages} from './shift-roster.js';

const el=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node;};

// One row per resident, so the whole village is set up in one place.
export function shiftRoster(s,weeklyGroceries,refresh){
  const section=el('section');
  section.className='shift-roster';
  const {way}=sharing(s), suggestion=suggestRoster(s,weeklyGroceries), earned=weeklyWages(s);
  const working=s.people.filter(r=>shiftHours(r)).length;
  const names=suggestion.people.map(r=>r.name).join(' and ')||'nobody';
  const summary=el('p');
  summary.setAttribute('role','status');
  summary.append(el('strong',brl(earned)+' a week'),`${way==='equal'?` for the village from contributions of ${brl(weeklyDue(s)/100)} each`:way==='part'?' for the village, after bus fares and what each keeps':' after bus fares'} · groceries cost about ${brl(weeklyGroceries)} a week if all food is bought. `,
    earned?way==='equal'&&!working?'Nobody has regular shifts, so they earn it with single paid days.':'':'Nobody is working in town, so savings pay for everything.');
  const changed=focus=>{refresh();document.querySelector('.shift-roster '+focus)?.focus();};
  const actions=el('div');
  actions.className='shift-actions';
  const suggest=el('button',`Send ${names} full-time · ${way==='equal'?'they earn ':''}${brl(suggestion.weekly)} a week`);
  suggest.type='button';suggest.dataset.roster='suggest';
  suggest.dataset.disabledReason='These shifts are already set.';
  suggest.disabled=!suggestion.people.length||s.people.every(r=>shiftHours(r)===(suggestion.people.includes(r)?suggestion.hours:0));
  suggest.onclick=()=>{applyRoster(s,suggestion);changed('select');};
  const home=el('button','Everyone stays home');
  home.type='button';home.dataset.roster='home';home.disabled=!working;home.dataset.disabledReason='Nobody has a weekday shift yet.';
  home.onclick=()=>{applyRoster(s,null);changed('[data-roster="suggest"]');};
  actions.append(suggest,home);
  const table=el('table');
  const head=table.createTHead().insertRow();
  for(const title of ['Resident','Job in town','Monday to Friday','After bus fare'])head.append(Object.assign(el('th',title),{scope:'col'}));
  const body=table.createTBody();
  // Children, the retired and anyone on leave take no work in town.
  for(const r of s.people.filter(r=>townWorker(s,r)||shiftHours(r))){
    const row=body.insertRow(), hours=shiftHours(r);
    row.append(Object.assign(el('th',r.name),{scope:'row'}));
    row.insertCell().textContent=OUTSIDE_JOBS[r.id].name;
    const picker=el('select');
    picker.setAttribute('aria-label',r.name+' weekday shift');
    picker.dataset.shift=r.id;
    for(const h of shiftChoices(r))picker.add(new Option(h?h+' hours':'Stays home',h));
    picker.value=String(hours);
    picker.onchange=()=>{setShift(s,r,Number(picker.value));changed('[data-shift="'+r.id+'"]');};
    row.insertCell().append(picker);
    row.insertCell().textContent=hours?brl(shiftNet(r,hours))+' a day':'–';
  }
  const title=el('h3','Weekday town shifts');
  title.dataset.hint='town-shifts';
  const offers=el('label'),tick=el('input');
  offers.className='shift-offers';
  tick.type='checkbox';tick.checked=paidDaysOn(s);tick.dataset.roster='offers';
  tick.onchange=()=>{if(tick.checked)delete s.offerPaidDays;else s.offerPaidDays=false;changed('[data-roster="offers"]');};
  offers.append(tick,way==='equal'?'Residents may take a paid day by themselves to earn their contribution':'Residents may take a paid day by themselves when savings would fall below a week of groceries');
  section.append(title,summary,actions,table,offers,
    el('p','Residents leave from 08:00 to 11:00 when rested and free, and bring their wages home. Anyone teaching a course that day stays. Weekends are always free.'));
  return section;
}
