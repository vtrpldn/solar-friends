import {PROJECTS,buyLocalRemainder,localProgressText,localRemainderQuote} from './simulation.js';
import {projectLabel} from './project-names.js';
import {brl} from './money.js';

// Progress of a home whose materials are being made here, with a way to buy
// whatever is left. Rebuilt only when it changes, so a click always lands.
export function renderLocalParts(host,s,p,changed){
  host.hidden=!p.localSupply;
  if(host.hidden){
    host.replaceChildren();
    delete host.dataset.key;
    return;
  }
  const progress=localProgressText(p),quote=localRemainderQuote(s,p);
  const key=p.id+progress+JSON.stringify(quote);
  if(host.dataset.key===key)return;
  host.dataset.key=key;
  const text=document.createElement('p'),buy=document.createElement('button');
  text.textContent=progress;
  buy.type='button';
  buy.textContent=(quote.complete===false?'Buy what the town has today':'Buy the rest')+(quote.cost?' · '+brl(quote.cost):'');
  buy.setAttribute('aria-label',buy.textContent+' for '+projectLabel(p,PROJECTS));
  buy.disabled=!!quote.error;
  if(quote.error)buy.dataset.disabledReason=quote.error;
  buy.onclick=()=>changed(buyLocalRemainder(s,p.id)||(p.localSupply?'Ordered. Residents keep making what is left.':'The remaining materials are ordered.'));
  host.replaceChildren(text,buy);
}
