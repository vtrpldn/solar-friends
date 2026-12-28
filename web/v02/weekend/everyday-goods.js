// Goods standing on the honesty stall and the swap table: rows of {id, n, lots}, kept apart from the
// stores because nobody in the village may eat, cook or sell them while they are out.
import {FOOD_DAYS} from './food-storage.js';
import {DAY} from './weather.js';

// The same village at the same moment always meets the same people.
export function draw(...seeds){
 let h=2166136261;
 for(const n of seeds)h=Math.imul(h^Math.trunc(n),16777619);
 h^=h>>>13;h=Math.imul(h,1274126177);
 return ((h^h>>>16)>>>0)/4294967296;
}
export const countOf=(goods,id)=>goods.reduce((n,g)=>n+(g.id===id?g.n:0),0);
export function addGoods(goods,g){
 const row=goods.find(o=>o.id===g.id);
 if(!row)goods.push({id:g.id,n:g.n,lots:g.lots||[]});
 else{row.n+=g.n;row.lots=[...row.lots,...(g.lots||[])].sort((a,b)=>a.expires-b.expires);}
}
/** Take n of one row, the oldest first. Returns the goods taken. */
export function takeGoods(goods,id,n){
 const row=goods.find(g=>g.id===id),lots=[];
 let left=n;
 for(const lot of row.lots){
  const q=Math.min(left,lot.n);
  if(q>0){lots.push({...lot,n:q});lot.n-=q;left-=q;}
 }
 row.lots=row.lots.filter(l=>l.n>1e-8);
 row.n-=n;
 if(row.n<=0)goods.splice(goods.indexOf(row),1);
 return {id,n,lots};
}
export const hasStale=(goods,time)=>goods.some(g=>g.lots.some(l=>l.expires<=time));
/** Clear what has spoiled, whole units only. Returns {id: units}. */
export function clearStale(goods,time){
 const gone={};
 for(const g of [...goods]){
  const old=Math.min(g.n,Math.ceil(g.lots.reduce((n,l)=>n+(l.expires<=time?l.n:0),0)-1e-6));
  if(old>0){takeGoods(goods,g.id,old);gone[g.id]=old;}
 }
 return gone;
}
// 1 for food just picked, 0 for food about to spoil.
export function freshness(g,time){
 if(!g.lots.length)return 1;
 const left=g.lots.reduce((n,l)=>n+l.n*Math.max(0,l.expires-time),0)/g.n/DAY;
 return Math.min(1,left/(FOOD_DAYS[g.id]*.6));
}
export const retail=(materials,id)=>materials[id].price/materials[id].quantity;
