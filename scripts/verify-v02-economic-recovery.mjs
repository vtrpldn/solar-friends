// check-tier: soak
import fs from 'node:fs';import assert from 'node:assert/strict';
import {restore,save,tick,enableFastNavigation} from '../web/v02/weekend/simulation.js';
const s=restore(fs.readFileSync('docs/balance/evidence/2026-11-17-starved-catalog-save.json','utf8'));assert(s);enableFastNavigation(s);
assert(s.money<10&&s.people.every(r=>r.needs.hunger===0),'recorded economic failure starts with starvation and little cash');
// Wages go to whoever earned them, who then chips in for food. Count every wage as it is paid.
const held=()=>s.people.reduce((n,r)=>n+(r.purse?.own||0),0)/100;
const start=s.money+held();
let paid=0,own=held();
const netPay=()=>paid+s.finances.categories.outsideWork+s.finances.categories.commuting;
const prior=netPay();
for(let i=0;i<96000;i++){tick(s,.1);const now=held();if(now>own)paid+=now-own;own=now;if((i+1)%32000===0)console.log(`Recovery day ${(i+1)/32000}: R$${s.money.toFixed(2)}, minimum hunger ${Math.min(...s.people.map(r=>r.needs.hunger)).toFixed(1)}`);}
// Measure earnings directly. With the new basket, keeping R$100 in cash
// while a resident goes hungry would reward a skipped grocery order.
assert(netPay()-prior>300,'existing contracts earn at least two days of groceries after fares');
assert(s.money+held()>start,'cash also recovers after shopping and utilities');
assert(s.people.every(r=>r.needs.hunger>15&&r.energy>20),'every resident recovers without injected supplies');
assert(restore(save(s)));
console.log('PASS recorded cash-poor, starving village recovers through movement, care, outside jobs and ordinary food purchasing');
