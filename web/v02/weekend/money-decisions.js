// Choices about money that belong to the whole village, so they go to a meeting once there is an
// agreement. Before that the friends simply shake on it.
import {gate} from './commons.js';
import {brl} from './money.js';
import {BANK,ensureShares,loanOffer,sharing,signLoan,validRule} from './resident-money.js';

export const wayText=({way,keep,weekly})=>way==='one'?'Everything we earn goes into one purse':
 way==='part'?`Each keeps ${keep}% of their wages`:`Each keeps their wages and pays in ${brl(weekly)} a week`;

export function setSharing(s,rule,say){
 if(s.mode==='sandbox'||!validRule(rule))return 'Choose how to share what you earn.';
 if(JSON.stringify(rule)===JSON.stringify(sharing(s)))return 'That is how you share already.';
 if(!s.commons&&rule.way!=='equal')return 'Pooling wages takes everyone’s agreement. Settle your agreement first, in Neighbours → Weekly roda.';
 const pending=gate(s,'sharing',[rule],['rules','spending'],wayText(rule));
 if(pending)return pending;
 ensureShares(s).rule={...rule};
 say(s,`New way of sharing: ${wayText(rule).toLowerCase().replace(/r\$/g,'R$')}.`);
 return '';
}
export function askLoan(s,amount,months,say){
 const offer=loanOffer(s,amount,months);
 if(offer.error)return offer.error;
 const pending=gate(s,'loan',[amount,months],['spending'],`Borrow ${brl(amount)} from the credit cooperative · ${months} instalments of ${brl(offer.monthly/100)}`,amount);
 return pending||signLoan(s,amount,months,say);
}
export const validLoanTerms=([amount,months])=>BANK.amounts.includes(amount)&&BANK.months.includes(months);
