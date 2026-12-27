// One quote per pending input. A retry replaces the quote, never the paid total.
// These are limits on authority, distinct from cash transactions.
export const reservedCents=t=>Object.values(t.held||{}).reduce((sum,n)=>sum+n,0);
export function quoteTrial(t,id,cents){
 if(!Number.isSafeInteger(cents)||cents<0)return false;
 t.held??={};
 const next=t.spent+reservedCents(t)-(t.held[id]||0)+cents;
 if(next>t.cap){
  t.short=next-t.cap;t.blocked=id;return false;
 }
 t.held[id]=cents;
 if(t.blocked===id){delete t.blocked;delete t.short;}
 return true;
}
export function releaseQuote(t,id){
 if(!t)return;
 if(t.held)delete t.held[id];
 if(t.blocked===id){delete t.short;delete t.blocked;}
}
export function settleQuote(t,id,cents){
 if(!t.held||!Object.hasOwn(t.held,id))return false;
 if(!Number.isSafeInteger(cents)||cents<0||cents>t.held[id])return false;
 releaseQuote(t,id);t.spent+=cents;return true;
}
