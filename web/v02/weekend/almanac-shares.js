// Finances → Own money & loans: how the village shares what people earn, what each person has and
// has put in, and what the village owes. The rules live in resident-money.js.
import {brl} from './money.js';
import {illustrate} from './ui-art.js';
import {names} from '../residents/roster.js';
import {mood} from './wellbeing.js';
import {setSharing,askLoan,wayText} from './money-decisions.js';
import {BANK,KEEP,WEEKLY,MONTH,bankLoans,borrowFromFriends,dueBySunday,foodShare,lenders,lentBy,loanOffer,own,payOffLoan,payoff,sharing,weeklyDue} from './resident-money.js';
import {homeCost,say} from './simulation.js';

const reais=cents=>brl(cents/100);
function add(parent,tag,text,css){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(css)el.className=css;
  parent.append(el);
  return el;
}
function button(parent,text,onclick,reason){
  const b=add(parent,'button',text);
  b.type='button';b.onclick=onclick;
  if(reason){b.disabled=true;b.dataset.disabledReason=reason;}
  return b;
}
function picker(parent,label,values,value){
  const wrap=add(parent,'label',label),select=add(wrap,'select');
  for(const [id,text] of values)select.add(new Option(text,id));
  select.value=String(value);
  return select;
}
function line(parent,label,value){
  const row=add(parent,'div','','finance-line');
  add(row,'span',label);
  const right=add(row,'div','','finance-act');
  add(right,'strong',value);
  return right;
}
const day=n=>'Day '+(n+1);

const WAYS=[
  ['equal','Equal contributions','Wages are each person’s own. Everyone pays in the same amount on Sunday evening, and goes to town to earn it if they have to.'],
  ['part','Keep a part','Each person keeps part of every wage. The rest goes into the shared savings.'],
  ['one','One purse','All wages go into the shared savings. Nobody has money of their own.'],
];
function sharingChoice(page,s,done){
  const now=sharing(s),asked=s.commons?.queue.find(p=>p.type==='sharing');
  add(page,'h3','How we share what we earn').dataset.hint='sharing';
  const cards=add(page,'div','','sharing-ways');
  const draft={...now};
  const send=button(add(page,'div','','sharing-send'),'',()=>done(setSharing(s,{...draft},say)));
  send.dataset.sharing='send';
  const status=add(send.parentNode,'span');
  const inputs=[];
  function update(){
    for(const [input,card] of inputs){input.checked=input.value===draft.way;card.toggleAttribute('data-chosen',input.checked);}
    const same=draft.way===now.way&&(draft.way!=='part'||draft.keep===now.keep)&&(draft.way!=='equal'||draft.weekly===now.weekly);
    send.textContent=s.commons?'Ask the village':'Share it this way';
    send.disabled=same||!s.commons&&draft.way!=='equal';
    send.dataset.disabledReason=same?'This is how the village shares already.':'Settle your agreement in Neighbours first.';
    status.textContent=asked?`Waiting for the village · ${wayText(asked.args[0])}. See Neighbours → Weekly roda.`:
      same?`Now: ${wayText(now)}.`:s.commons?'It goes to the next meeting.':draft.way==='equal'?'':'Pooling wages takes an agreement first. Settle one in Neighbours → Weekly roda.';
  }
  for(const [way,title,text] of WAYS){
    const card=add(cards,'div','','sharing-way'),head=add(card,'label');
    const input=add(head,'input');
    input.type='radio';input.name='sharing-way';input.value=way;
    input.onchange=()=>{draft.way=way;update();};
    add(head,'strong',title);
    add(card,'p',text);
    if(way==='part'){
      const keep=picker(card,'Each keeps',KEEP.map(n=>[n,n+'% of the wage']),draft.keep);
      keep.onchange=()=>{draft.keep=+keep.value;draft.way=way;update();};
    }
    if(way==='equal'){
      const weekly=picker(card,'Each pays in',WEEKLY.map(n=>[n,brl(n)+' a week']),draft.weekly);
      weekly.onchange=()=>{draft.weekly=+weekly.value;draft.way=way;update();};
    }
    inputs.push([input,card]);
  }
  update();
  const food=foodShare(s);
  if(food!==null)add(page,'p',`Bought groceries came to about ${reais(food)} a person over the last week.`);
}

function people(page,s){
  add(page,'h3','What each of us has').dataset.hint='own-money';
  const c=s.shares,due=weeklyDue(s),table=add(page,'table','','finance-ledger own-money'),head=table.createTHead().insertRow();
  const columns=['Resident','Own money',...(due?['To pay by Sunday']:[]),'Share in the village','Toward their home','Lent to the village'];
  for(const title of columns)add(head,'th',title).scope='col';
  const body=table.createTBody();
  for(const r of s.people){
    const row=body.insertRow(),who=add(row,'th');who.scope='row';
    const face=add(who,'img');face.alt='';face.width=42;face.height=36;illustrate(face,r.id);
    add(who,'span',r.name);
    const p=r.purse||{share:0,home:0},cost=homeCost(s,r),lent=lentBy(s,r.id);
    add(row,'td',reais(own(r)));
    if(due){
      const owed=dueBySunday(s,r);
      add(row,'td',owed?reais(owed):'Excused',owed>due?'debit':'');
    }
    add(row,'td',p.share>=c.entry?reais(p.share):`${reais(p.share)} of ${reais(c.entry)}`);
    add(row,'td',p.home||cost?`${reais(p.home)}${cost>p.home?' of '+reais(cost):''}`:'No home yet');
    add(row,'td',lent?reais(lent):'–');
  }
}

function loans(page,s,done){
  add(page,'h3','Borrowing').dataset.hint='loans';
  const layout=add(page,'div','','finance-columns'),friends=add(layout,'div'),bank=add(layout,'div');
  add(friends,'h4','From each other');
  const able=lenders(s,mood),spare=able.reduce((n,v)=>n+v.cents,0);
  add(friends,'p',spare?`${able.map(v=>v.r.name).join(', ')} could lend ${reais(spare)}${able.length>1?' between them':''}. No interest. They would like it back in about two months.`:
    sharing(s).way==='one'?'With one purse nobody has money of their own to lend.':'Nobody has enough to spare right now.');
  button(friends,spare?`Borrow ${reais(spare)}`:'Borrow from residents',()=>done(borrowFromFriends(s,mood,say)),spare?'':'Nobody has money to spare.');
  add(bank,'h4','From the credit cooperative in town');
  const fields=add(bank,'div','','loan-fields');
  const sum=picker(fields,'Amount',BANK.amounts.map(n=>[n,brl(n)]),BANK.amounts[0]);
  const term=picker(fields,'Paid back over',BANK.months.map(n=>[n,n+' months']),12);
  const terms=add(bank,'p'),ask=button(bank,'',()=>done(askLoan(s,+sum.value,+term.value,say)));
  ask.dataset.loan='ask';
  const waiting=s.commons?.queue.find(p=>p.type==='loan');
  sum.onchange=term.onchange=()=>{
    const offer=loanOffer(s,+sum.value,+term.value);
    terms.textContent=`${offer.months} instalments of ${reais(offer.monthly)}, ${reais(offer.total)} in all, at ${(BANK.rate*100).toLocaleString('pt-BR')}% a month. ${offer.error}`;
    ask.textContent=s.commons?'Ask the village':'Take the loan';
    ask.disabled=!!offer.error||!!waiting;
    ask.dataset.disabledReason=waiting?'The village has a loan to talk over already.':offer.error;
  };
  sum.onchange();
  if(waiting)add(bank,'p','Waiting for the village · '+waiting.label+'.');

  const debts=add(page,'div');
  for(const l of bankLoans(s)){
    const right=line(debts,l.due===null?'Credit cooperative · arrives the next working morning':
      `Credit cooperative · ${l.paid} of ${l.months} instalments paid · ${l.late!==undefined?'late since '+day(l.late):'next '+reais(l.monthly)+' on '+day(l.due)}`,reais(l.left)+' left');
    if(l.due!==null)button(right,'Pay off for '+reais(payoff(s,l)),()=>done(payOffLoan(s,l.id,say)));
  }
  const lent=s.people.map(r=>[r,lentBy(s,r.id)]).filter(([,n])=>n);
  for(const [r,n] of lent)line(debts,`${r.name} · paid back once a week of groceries is safe`,reais(n));
  for(const l of s.shares.leavers)line(debts,`${names[l.id]||l.id}, who left · ${reais(l.part)} every ${MONTH} days, next on ${day(l.due)}`,reais(l.left)+' left');
}

export function sharesPage(page,s,{refresh,notify,persist}){
  if(s.mode==='sandbox'){add(page,'p','Sandbox funds are unlimited, so nobody needs money of their own.');return;}
  if(!s.shares){add(page,'p','Set up camp first. The friends will talk about money once they have somewhere to sit.');return;}
  const done=message=>{if(message)notify?.(message);persist?.();refresh();};
  sharingChoice(page,s,done);
  people(page,s);
  loans(page,s,done);
}
