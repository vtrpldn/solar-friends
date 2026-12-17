// Run with --days=10 to exercise recurring harvests, storage and weekday income.
import assert from 'node:assert/strict';
import {advance,DAY} from './fixtures.mjs';
import {ECOVILLAGES,createEcovillage} from '../web/v02/weekend/ecovillages.js';
import {save,restoreWithReason,enableFastNavigation,PROJECTS,footprint,route} from '../web/v02/weekend/simulation.js';
import {ensureNaturalLand} from '../web/v02/weekend/natural-resources.js';
import {accessGeometry} from '../web/v02/weekend/building-access.js';
import {riverBankAt} from '../web/v02/weekend/river-layout.js';
import {FLOWERING_TREES} from '../web/v02/library/tree-species.js';
import {foodPortions} from '../web/v02/weekend/food-storage.js';

const days=Number(process.argv.find(a=>a.startsWith('--days='))?.split('=')[1]||0);
assert.deepEqual(ECOVILLAGES.map(v=>v.id),['paraty']);
for(const v of ECOVILLAGES){
  if(process.env.ECOVILLAGE && v.id!==process.env.ECOVILLAGE)continue;
  for(const mode of ['sandbox','story']){
    const {state:s,reason}=restoreWithReason(save(createEcovillage(v,mode)));
    assert.ok(s,v.name+' '+reason);
    assert.equal(s.mode||'story',mode);
    assert.equal(s.stage,'playing');
    assert.ok(s.people.every(r=>r.home));
    assert.equal(s.infrastructure.grid.enabled,false);
    const flowering=s.projects.filter(p=>FLOWERING_TREES[PROJECTS[p.key].asset]);
    assert.deepEqual(new Set(flowering.map(p=>PROJECTS[p.key].asset)),new Set(['ipe_rosa','ipe_amarelo','quaresmeira']));
    assert.equal(s.projects.filter(p=>p.key==='fishing-pier').length,2);
    assert.equal(s.projects.filter(p=>PROJECTS[p.key].kind==='home').length,25);
    assert.ok(s.view.paused);
    assert.equal(s.worldSettings.oceanReach,32);
    if(mode==='sandbox')continue;
    assert.equal(s.emergencyFood,false);
    ensureNaturalLand(s,PROJECTS);
    enableFastNavigation(s);
    const occupied=new Set([s.stock.x+','+s.stock.z]);
    for(const p of s.projects){
      const [w,d]=footprint(p);
      for(let i=0;i<w;i++)for(let j=0;j<d;j++){
        const key=(p.x+i)+','+(p.z+j);
        assert.ok(!occupied.has(key),v.name+' overlap at '+key);
        occupied.add(key);
      }
      if(p.natural||p.key==='road')continue;
      if(p.key==='bridge'){
        // The bridge is reached along the deck, not from the water beside it.
        assert.ok(route(s,s.stock,{x:p.x-1,z:p.z}));
        continue;
      }
      if(p.key==='water-pump')assert.ok(riverBankAt(p.x+.5,p.z+.5,3,s.landSeed));
      const {work}=accessGeometry(p,PROJECTS[p.key],[w,d]);
      assert.ok(work.some(t=>route(s,s.stock,t,true)),v.name+' inaccessible '+p.key);
    }
    const initial=s.money,water=s.infrastructure.account.waterReceived;
    for(let day=1;day<=days;day++){
      for(let i=0;i<DAY;i+=20){
        advance(s,{seconds:20,dt:1});
        assert.ok(foodPortions(s)>0,'No meals in reserve');
        assert.ok(!s.infrastructure.sanitationBlocked);
        assert.ok(Object.values(s.infrastructure.nodes).every(n=>!n.demand||n.power>.99),'Power outage');
      }
      const {generated,consumed,waterReceived,waterUsed}=s.infrastructure.account;
      assert.ok(generated>consumed && consumed>0);
      assert.ok(waterReceived>water && waterUsed>0);
      assert.ok(s.money>0);
      assert.ok(restoreWithReason(save(s)).state);
      const harvest=s.projects.flatMap(p=>p.cultivation?.beds||[]).reduce((n,b)=>n+b.exportedKg,0);
      console.log(v.id,day,Math.round(harvest),'kg harvested',foodPortions(s),'portions',Math.round(s.money-initial),'net income');
      if(day>=7)assert.ok(harvest>day*12 && s.money>=initial);
    }
  }
}
