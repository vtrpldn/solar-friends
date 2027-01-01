import {platesADay} from './family.js';
import {reserveDays} from './food-storage.js';
import {PROJECTS, PROCESSES, MATERIALS, materialText, storageCapacity, storedMaterials} from './simulation.js';
import {amount, counted, outOf} from './amounts.js';
import {housingCoverage} from './housing-coverage.js';
import {siteJobs} from './lens-data.js';
import {basicNeeds, batteryReserve, waterReserve, formatPower} from './basic-needs.js';
import {projectLabel} from './project-names.js';
import {buildingCategory} from './build-categories.js';
import {roomFor, used} from './stores.js';
import {wasteWarnings} from './session-ui.js';
import {pantryForecast} from './food-planning.js';
import {plannedFood} from './money-ahead.js';
import {buildingMoney} from './procurement-budget.js';
import {brl} from './money.js';

const pair = (n,max,unit) => max ? outOf(n,max,unit) : '';
export const normalizeSearch = value => value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();

// The directory and the work lens use the same definition of a blocked job.
// A switched-off idle site is still available through the Off filter.
export function buildingRows(s) {
  const jobs=siteJobs(s), rows=[];
  for (const site of s.projects) {
    const def=PROJECTS[site.key];
    if (site.key === "road" || site.natural || def.natural || site.felled) continue;
    const name=projectLabel(site,PROJECTS,s);
    const node=s.infrastructure?.nodes[site.id], room=roomFor(site,PROJECTS);
    const tasks=jobs.get(site.id)||[], blocked=tasks.find(t=>t.state==='blocked');
    const building=site.work<def.work, off=node?.enabled===false;
    const waste=node ? wasteWarnings(node) : [];
    const shortage=!off && node?.demand>0 && node.power<.99;
    const attention=!!blocked || !!waste.length || shortage;
    const active=tasks.find(t=>t.state==='active');
    const category=buildingCategory(def) || def.category || 'Other';
    const distance=Math.round(Math.hypot(site.x-s.stock.x,site.z-s.stock.z));
    const residents=s.people.filter(r=>r.home===site.id).map(r=>r.name);
    const stock=Object.entries(site.stores||{}).filter(([id,n])=>n>0&&MATERIALS[id]).map(([id,n])=>materialText(id,n));
    const crops=[...new Set((site.cultivation?.beds||[]).map(b=>b.crop).filter(Boolean))];
    const status=blocked ? 'Blocked' : waste.length ? 'Waste tank' : shortage ? 'Low power'
      : site.removal ? (site.removal.mode==='move'?'Relocating':'Dismantling')
      : building ? 'Building · '+Math.floor(site.work/def.work*100)+'%' : off ? 'Switched off'
      : active ? 'Active' : tasks.length ? 'Queued' : 'Built';
    const detail=blocked?.detail || waste.join(' · ') || (shortage?'Receiving '+Math.round(node.power*100)+'% of demand':'')
      || site.removal?.status || active?.detail || tasks[0]?.detail || crops.join(', ') || residents.join(', ');
    const shelves=room ? pair(used(site),room.capacity,'spaces') : '';
    const water=node ? pair(node.water[0],node.capacity[0],'L') : '';
    const charge=node ? pair(node.charge,node.battery,'kWh') : '';
    const supply=!off && node?.generation ? formatPower(node.generation) : '';
    const load=!off && node?.demand ? formatPower(node.demand) : '';
    const allWater=node ? ['Clean','Irrigation','Greywater','Sewage'].flatMap((title,i)=>
      node.capacity[i]?[title+' '+pair(node.water[i],node.capacity[i],'L')]:[]) : [];
    const indicators=[shelves,water,charge,supply && supply+' generated',load && load+' requested'].filter(Boolean);
    const search = normalizeSearch([name,category,status,detail, ...stock,...crops,...residents,def.kind, ...allWater,
      shelves && 'storage',water && 'water',charge && 'battery',supply && 'power'].filter(Boolean).join(' '));
    rows.push({id:site.id,asset:def.asset,name,category,distance,search,status,detail,attention,off,building,
      indicators,stock,residents,allWater,charge,shelves,supply,load,working:tasks.length>0});
  }
  return rows;
}

export function villageReport(s) {
  const sandbox=s.mode==='sandbox', rows=buildingRows(s);
  const battery=batteryReserve(s),water=waterReserve(s);
  // Before the first tick a preset may have no expiry ledger yet. Let the
  // forecast fill in missing stock and lot keys without changing a paused save.
  const pantry={
    ...s, materials:{...s.materials},
    foodStorage:s.foodStorage && {...s.foodStorage,lots:{...s.foodStorage.lots}},
  };
  const forecast=sandbox?null:pantryForecast(pantry,undefined,plannedFood(pantry,PROJECTS,PROCESSES));
  const needs=basicNeeds(s);
  const power=needs.find(n=>n.id==='power'),sanitation=needs.find(n=>n.id==='sanitation');
  const stock=storedMaterials(s),capacity=storageCapacity(s);
  const issues=[];
  const add=(urgent,title,detail,action,screen,options)=>issues.push({urgent,title,detail,action,screen,options});
  if(water.empty || water.thirsty.length || water.low) {
    const title=water.empty?'No drinking water':water.thirsty.length?'Residents need water':'Low drinking reserve';
    const thirsty=water.thirsty.map(r=>r.name).join(', ');
    const detail=(thirsty?'Thirsty · '+thirsty+'. ':'')+(water.low?'Refill a tank or arrange a river pickup.':'Check that residents can reach a stocked tank.');
    add(water.empty||!!water.thirsty.length,title,detail,'Review water','water',{filter:water.low?'attention':'all'});
  }
  if(forecast?.shortfall) {
    add(!forecast.portions,'Food reserve short by '+forecast.shortfall+' portions',
      forecast.served+' of '+forecast.target+' portions covered after spoilage. Check grocery costs, incoming orders and local ingredients.','Open Food','food');
  }
  // The same line the alerts and Systems draw: under a day in hand, even with more on the way.
  const foodDays=forecast&&s.people.length?forecast.portions/platesADay(s):null;
  if(foodDays!==null&&foodDays<1&&!forecast.shortfall)
    add(!forecast.portions,forecast.portions?'Less than a day of food':'No ready food',
      counted(forecast.portions,'portion')+' ready. Orders and crops waiting to be cooked should cover the reserve.','Open Food','food');
  if(power.status==='alert') add(true,'Power shortage',power.detail+'. Check supply and connections.','Check power','power',{filter:'attention'});
  const tank=Object.values(s.infrastructure.nodes).find(n=>wasteWarnings(n).length);
  if(tank || sanitation.status==='alert') add(true, tank?'Waste tank needs service':'Sanitation blocked',
    tank?wasteWarnings(tank).join(' · '):sanitation.detail,'Review sanitation','water',{siteId:tank?.id,filter:'attention'});
  const beds=s.unpack?null:housingCoverage(s);
  if(beds?.uncovered.length) {
    const without=s.people.filter(r=>beds.uncovered.includes(r.id)).map(r=>r.name);
    add(false,without.length===1?without[0]+' has no bed':without.length+' residents have no bed',
      (without.length===1?'':without.join(', ')+'. ')+'No home or tent with space can be reached.','Compare buildings','directory');
  }
  if(!sandbox && stock>=capacity) add(true,'Stores are full','Free up space for deliveries and harvests.','Review stock','resources');
  const stalled=rows.filter(r=>r.attention);
  if(stalled.length) add(false,stalled.length+' building'+(stalled.length===1?' needs':'s need')+' attention',
    stalled[0].name+' · '+(stalled[0].detail || stalled[0].status),'Show buildings','directory',{filter:'attention'});
  if(!sandbox && buildingMoney(s)===0) add(false,'Little cash for new plans',
    'Review reserved funds and town shifts before ordering materials.','See finances','finances');
  if(s.commons){
    const [yesterday,prior]=(s.fieldNotes?.days||[]).slice(-2).reverse();
    if(yesterday?.complete&&prior&&yesterday.day===prior.day+1){
      const changes=[['Drinking water',yesterday.water-prior.water,' L','water',Math.max(1,s.commons.rules.reserve)],
        ['Pantry',yesterday.food-prior.food,' portions','food',platesADay(s)],
        ['Savings',yesterday.money-prior.money,' reais','finances',Math.max(1,s.commons.rules.limit)]];
      const [name,delta,unit,screen]=changes.sort((a,b)=>Math.abs(b[1])/b[4]-Math.abs(a[1])/a[4])[0];
      if(Math.abs(delta)>=.1){
        add(false,'Yesterday · '+name+' '+(delta>0?'+':'')+delta.toFixed(1)+unit,
        'Largest shift relative to the reserve, one day of food or the investment threshold. '+yesterday.imports+' food units from town, '+yesterday.harvest+' kg harvested.'+(yesterday.hungry?' Someone went hungry.':''),'Check '+name.toLowerCase(),screen);
        // A change to know about, not a problem to solve.
        issues.at(-1).note=true;
      }
    }
    if(s.commons.queue.length)add(false,'Community decisions',s.commons.queue[0].label+' · '+s.commons.queue[0].status,'Review proposals','neighbours',{section:'roda'});
  }
  issues.sort((a,b)=>Number(b.urgent)-Number(a.urgent));
  // The figure a player decides with comes first: how long it lasts, or whether it is enough.
  const lasts=days=>days>30?'Over a month':days>=2?amount(days)+' days':amount(days*24)+' h';
  const readings=[
    {name:'Water',value:sandbox?'Plenty':water.empty?'None':water.hours==null?amount(water.litres)+' L':lasts(water.hours/24),
      text:amount(water.litres)+' L to drink',low:!sandbox&&(water.low||water.empty),key:'water',screen:'water'},
    {name:'Food',value:sandbox?'Unlimited':!forecast.portions?'None':foodDays===null?counted(forecast.portions,'portion'):lasts(foodDays),
      text:sandbox?'Sandbox':counted(forecast.portions,'portion')+' ready',low:!!forecast&&(foodDays!==null&&foodDays<1||!!forecast.shortfall),key:'meals',screen:'food'},
    {name:'Power',value:power.summary,text:battery.capacity?amount(battery.available)+' kWh in batteries':battery.disconnected?amount(battery.disconnected)+' kWh switched off':'No batteries',
      low:power.status==='alert',key:'power',screen:'power'},
    {name:'Savings',value:sandbox?'Unlimited':brl(s.money),text:sandbox?'Sandbox':brl(buildingMoney(s))+' for building',
      low:!sandbox&&buildingMoney(s)===0,key:'money',screen:'finances'}
  ];
  return {issues,readings,sandbox,built:rows.filter(r=>!r.building).length,building:rows.filter(r=>r.building).length};
}
