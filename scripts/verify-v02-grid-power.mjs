import assert from 'node:assert/strict';
import { ensureInfrastructure, infrastructureStep, GRID_POWER, gridBill, validInfrastructure } from '../web/v02/weekend/infrastructure.js';
import { village, DAY } from './fixtures.mjs';
import { skipDays } from '../web/v02/weekend/time-skip.js';
import { collectionBudget } from '../web/v02/weekend/procurement-budget.js';
import { autoConnectUtilities } from '../web/v02/weekend/auto-utilities.js';
// The billing scenarios need a steady 25 W night load even without residents.
const defs = { square: {kind:'square',work:1}, solar: {kind:'solar_farm',work:1} };
function fixture() {
  const s = {stock:{x:32,z:20},money:100,time:1600,people:[],projects:[{id:1,key:'square',work:1,x:33,z:21}]};
  autoConnectUtilities(s,defs);
  return s;
}
const s=fixture();
infrastructureStep(s,defs,60);
assert.equal(s.infrastructure.nodes[1].power,1);
assert(s.money<100);
assert(Math.abs(100-s.money-(s.finances.fractions.electricity||0)/100-s.infrastructure.grid.imported*GRID_POWER.tariff)<1e-9);
assert.equal(s.infrastructure.account.generated,0,'imports are not local generation');
assert(validInfrastructure(s));
const restored=JSON.parse(JSON.stringify(s));
ensureInfrastructure(restored);
assert.equal(restored.infrastructure.grid.spent,s.infrastructure.grid.spent);
s.infrastructure.grid.enabled=false;
const savings=s.money;
infrastructureStep(s,defs,60);
assert.equal(s.money,savings);
assert.equal(s.infrastructure.nodes[1].power,0);
assert.equal(s.infrastructure.grid.importing,0);
s.infrastructure.grid.enabled=true;s.money=0;
infrastructureStep(s,defs,60);
assert.equal(s.money,0);assert.equal(s.infrastructure.nodes[1].power,0);
s.money=100;s.time=0;s.projects.push({id:2,key:'solar',work:1,x:35,z:21});
autoConnectUtilities(s,defs);
infrastructureStep(s,defs,60);
assert.equal(s.money,100,'renewables cover demand before importing');
assert(s.infrastructure.nodes[2].charge>0);
s.time=1600; // night: battery serves loads before imports
infrastructureStep(s,defs,1);
assert.equal(s.money,100);
const empty=fixture();empty.projects=[];empty.infrastructure=undefined;
autoConnectUtilities(empty,defs);infrastructureStep(empty,defs,60);
assert.equal(empty.money,100,'no minimum payment before cycle closes');

const storeDefs = {store: {kind: 'covered-storage', work: 1}};
const store = {stock: {x:32,z:20}, money:0, time:0, people:[], projects:[{id:1,key:'store',work:1,x:33,z:21}]};
const network = autoConnectUtilities(store, storeDefs);
const site = network.nodes[1];
const stepStore = () => infrastructureStep(store, storeDefs, 1, network);
stepStore();
assert.equal(site.connected, false);
assert.equal(site.demand, 0);
site.coldStorage = true;
stepStore();
assert(site.demand > 0 && site.power === 0, 'new cooling equipment draws power on the isolated site');
site.battery = site.charge = 1;
stepStore();
assert(site.power === 1 && site.charge < 1, 'a newly charged battery serves the load on the same network');

const limited=fixture();limited.projects=Array.from({length:180},(_,i)=>({id:i+1,key:'square',work:1,x:i+30,z:21}));
limited.infrastructure=undefined;autoConnectUtilities(limited,defs);infrastructureStep(limited,defs,60);
assert(limited.infrastructure.grid.importing<=4);
assert(Object.values(limited.infrastructure.nodes).some(n=>n.demand>0&&!n.power));

const {createWeekend, save, restore, PROJECTS} = await import('../web/v02/weekend/simulation.js');
const game = createWeekend();
assert.equal(ensureInfrastructure(game).grid.enabled, true);
game.infrastructure.grid = {enabled:false, imported:2, spent:2.4, importing:0};
assert.deepEqual(restore(save(game)).infrastructure.grid, game.infrastructure.grid);
game.infrastructure.grid.spent = -1;
assert.equal(restore(save(game)), null, 'invalid billing rejected');

// The single shared meter bills only the difference between actual imports
// and the minimum for connected time. Load is held constant at night here.
const month=DAY*GRID_POWER.cycleDays, minimum=GRID_POWER.minimumKwh*GRID_POWER.tariff;
assert.equal(minimum, 28.50);
const idle=empty.infrastructure.grid;
infrastructureStep(empty,defs,month-61);
assert.equal(gridBill(idle).daysLeft,1);
assert.equal(empty.money,100);
infrastructureStep(empty,defs,2);
assert.equal(empty.money,100-minimum);
assert.equal(idle.bill.elapsed,1,'excess time applies to the next cycle');
assert.equal(gridBill(idle).daysLeft,GRID_POWER.cycleDays);
idle.enabled=false;
infrastructureStep(empty,defs,month-1);
assert.equal(empty.money,100-minimum,'one connected second costs less than a cent');

const low=fixture();
infrastructureStep(low,defs,60);
assert(low.finances.fractions.electricity<0);
low.time=0; // no more lights
infrastructureStep(low,defs,month-60);
assert.equal(low.money,100-minimum,'metered imports count toward the minimum down to fractions of a cent');
assert(Math.abs(low.finances.fractions.electricity)<1e-8);
assert.equal(low.finances.categories.electricity,-minimum);
assert.equal(low.infrastructure.grid.spent,minimum);

// A full cycle of tenths catches both early settlement and a cent lost to
// rounding when the monthly adjustment meets sub-cent import charges.
const normal=fixture();
for (let i=0;i<month*10;i++) infrastructureStep(normal,defs,.1,normal.infrastructure);
assert.equal(normal.money,100-minimum);
assert.equal(normal.infrastructure.grid.bill.elapsed,0);
assert(Math.abs(normal.finances.fractions.electricity)<1e-8);

const high=fixture();
high.projects.push({...high.projects[0],id:2,x:34});
autoConnectUtilities(high,defs);
infrastructureStep(high,defs,month);
assert.equal(high.infrastructure.grid.imported,36);
assert.equal(high.money,65.80,'no extra charge above the minimum');

const {s:partial}=village({money:5});
infrastructureStep(partial,PROJECTS,month/2);
partial.infrastructure.grid.enabled=false;
assert.equal(gridBill(partial.infrastructure.grid).topUp,minimum/2);
infrastructureStep(partial,PROJECTS,month/2);
assert.equal(partial.money,0);
const resumed=restore(save(partial)), shared=resumed.infrastructure.grid;
assert.equal(gridBill(shared).unpaid,minimum/2-5,'past charges survive disconnect and save');
resumed.money=10;
infrastructureStep(resumed,PROJECTS,1);
assert.equal(gridBill(shared).unpaid,0);
assert.equal(resumed.money,15-minimum/2,'late payment even after disconnection');
infrastructureStep(resumed,PROJECTS,month);
assert.equal(resumed.money,15-minimum/2,'off-grid villages owe nothing further');
assert.equal(shared.spent,minimum/2);
for (const malformed of [{elapsed:month},{connected:2},{imported:1},{unpaid:-1},{carry:10}]) {
  const invalid=structuredClone(resumed);
  Object.assign(invalid.infrastructure.grid.bill,malformed);
  assert.equal(restore(save(invalid)),null,'malformed meter reading rejected');
}

const committed=fixture();
committed.time=0;
committed.projects[0].pendingMaterials={stone:10};
const freight=collectionBudget(committed).cost;
assert(freight>0);
committed.money=freight+3;
infrastructureStep(committed,defs,month);
assert.equal(committed.money,freight);
assert.equal(gridBill(committed.infrastructure.grid).unpaid,minimum-3,'freight funds protected');

const sandbox=fixture();
sandbox.mode='sandbox';
sandbox.money=0;
infrastructureStep(sandbox,defs,month);
assert.equal(sandbox.infrastructure.grid.imported,18);
assert.equal(sandbox.infrastructure.grid.spent,0);
assert.equal(gridBill(sandbox.infrastructure.grid).unpaid,0);

const {s:skip}=village();
infrastructureStep(skip,PROJECTS,month-DAY);
await skipDays(skip,1,{fast:true,yieldControl:()=>{}});
assert.equal(skip.finances.categories.electricity,-minimum,'advancing days settles the cycle once');
assert.equal(gridBill(skip.infrastructure.grid).daysLeft,GRID_POWER.cycleDays);

console.log('PASS: imports, local dispatch, batteries, grid minimum, partial service, arrears, protected freight, sandbox, saves and time skip.');
