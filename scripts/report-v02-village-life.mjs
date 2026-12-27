// Deterministic scenario diagnostics. Output one JSON row per checkpoint.
// Run with node scripts/report-v02-village-life.mjs [long|controls|crisis].
// A comparison checkout may be supplied as the second argument.
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const load=name=>import(pathToFileURL(path.resolve(process.argv[3]||'.','web/v02',name+'.js')));
const game=name=>load('weekend/'+name);
const {createWeekend,createSandbox,chooseCamp,PROJECTS,enableFastNavigation,tick,save,restoreWithReason}=await game('simulation');
const {CAST,FOUNDERS}=await load('residents/roster');
const {OPTIONS,DEFAULT_SETTINGS,applySettings,registerWorld}=await game('world-settings');
const {ECOVILLAGES,createEcovillage}=await game('ecovillages');
const {seasonAt}=await game('biological-production');
const {ensureNaturalLand}=await game('natural-resources');
const {foodReserve}=await game('food-storage');
const {setOutsideWork,requestDayShift}=await game('outside-work');
const {collectionBudget}=await game('procurement-budget');
const {waterReserve}=await game('basic-needs');
const {DAY}=await game('weather');
const {skipDays}=await game('time-skip');
// Stress only. Use a synthetic snapshot, never a browser slot.
const {s:v}=await import('./fixtures.mjs').then(f=>f.village({zero:true,time:54*DAY,money:0,story:true,buildings:['kitchen']}));
const mode=process.argv[2]||'controls';
const row=(s,more)=>{
  const {reason,state}=restoreWithReason(save(s));
  assert(state,reason);
  console.log(JSON.stringify({seed:s.landSeed,biome:s.worldSettings?.biome,coast:s.worldSettings?.coast,
    people:s.people.length,day:s.time/DAY,season:seasonAt(s.time),cash:s.money,reserved:collectionBudget(s).cost,
    portions:foodReserve(s),spoiled:s.foodStorage?.spoiled,water:waterReserve(s).litres,
    hunger:Math.min(...s.people.map(r=>r.needs.hunger)),...more}));
};
if(mode==='crisis'){
  const {provisions}=await game('recovery-options');
  for(const name of ['broke','shift','low-budget','rest','no-water']){
    const s=structuredClone(v);
    if(name==='low-budget'){s.foodPurchaseBudget=25;s.money=100;}
    if(name==='rest')for(const r of s.people)r.energy=0;
    if(name==='no-water')for(const n of Object.values(s.infrastructure.nodes))n.water[0]=0;
    const before=save(s);
    const {lines,q}=provisions(s);
    assert.equal(save(s),before);
    let peak=0;
    if(name==='shift'){
      assert(requestDayShift(s,s.people[0]));
      enableFastNavigation(s);
      for(let i=0;i<2*DAY;i++){
        tick(s,1);
        peak=Math.max(peak,foodReserve(s));
      }
      assert(peak>0);
    }
    row(s,{name,peak,cost:q.cost/100,lines});
  }
}else{
  const cases=mode==='long'?[['wages',365],['no wages',57],['inland wages',57]]:
    [...OPTIONS.biome.map((name,i)=>[name,7,i]),['large',7],['paraty',1],['sandbox',1],['no automatic purchases',7]];
  for(const [name,length,index=0] of cases){
    const seed=42,biome=OPTIONS.biome[index];
    const settings={...DEFAULT_SETTINGS,biome,coast:name==='inland wages'||index%2?'inland':'ocean',
      savings:index===1?'tight':index===2?'comfortable':'modest'};
    registerWorld(seed,settings);
    let s;
    if(name==='paraty')s=createEcovillage(ECOVILLAGES[0]);
    else if(name==='sandbox')s=applySettings(createSandbox(seed),settings);
    else{
      s=applySettings(createWeekend(seed,name==='large'?CAST:FOUNDERS),settings);
      assert(chooseCamp(s,'entrance'));
      ensureNaturalLand(s,PROJECTS);
    }
    const earn=name==='wages'||name==='inland wages';
    if(earn)for(const r of s.people.slice(0,2))setOutsideWork(s,r,true);
    if(name==='no automatic purchases')s.emergencyFood=false;
    enableFastNavigation(s);
    let elapsed=0;
    const initial=s.money;
    for(const end of [1,7,57,90,365].filter(d=>d<=length)){
      await skipDays(s,end-elapsed,{fast:true,yieldControl:async()=>{}});
      elapsed=end;
      const days=s.fieldNotes?.days||[];
      row(s,{name,elapsed,settings:s.worldSettings?.savings,initial,commands:earn?2:name==='no automatic purchases'?1:0,
        hungryDays:days.filter(d=>d.hungry).length,emptyWaterNights:days.filter(d=>d.water<.5).length,
        powerShortDays:days.filter(d=>d.unmet).length});
    }
  }
}
