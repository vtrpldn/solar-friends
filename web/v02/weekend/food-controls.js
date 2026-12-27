import {inboundFood,pantryForecast} from './food-planning.js';
import {amount, counted} from './amounts.js';
import {foodPolicy,KITCHEN_KINDS} from './food-policy.js';
import {ensureFoodStorage,FOOD_DAYS,FOOD_SERVINGS,reserveDays} from './food-storage.js';
import {coolingStatus,coolingText} from './cold-storage.js';
import {inventoryOwnership} from './economy-inventory.js';
import {quantityText} from './material-measures.js';
import {foodMarket} from './market-activity.js';
import {materialCount, materialText, productionBlocker, queueProduction, PROCESSES} from './simulation.js';
import {canSwitchBuilding, switchBuilding} from './infrastructure.js';

// Both entry points offer a switch OR a production order. Only the second
// operation reserves stock (even when the order has to wait for power).
export function productionAction(s, siteId, recipeId) {
  const node = s.infrastructure.nodes[siteId], recipe = PROCESSES[recipeId];
  if (s.stage !== 'playing') return {disabled: true, reason: 'Choose a campsite first.'};
  if (node?.enabled === false) {
    const disabled = !canSwitchBuilding(s.infrastructure, node);
    return {
      switchOn: true, disabled,
      label: KITCHEN_KINDS.includes(node.kind) ? 'Switch kitchen on' : 'Switch building on',
      reason: disabled ? 'This building cannot be switched on here.' : '',
    };
  }
  let reason = productionBlocker(s, siteId, recipeId);
  if (reason.startsWith('Missing ') && KITCHEN_KINDS.includes(recipe.kind)) {
    // The engine reports the first full stock requirement. Show the actual
    // shortfall for the selected batch in the same units as its ingredients.
    const missing = Object.entries(recipe.input)
      .map(([id,n]) => [id,n-materialCount(s,id)])
      .filter(([,n]) => n>0)
      .map(([id,n]) => materialText(id,n).toLowerCase());
    reason = 'Missing '+missing.join(' + ')+'.';
  }
  let label = null;
  if (recipeId === 'meals' && !s.operations?.some(o => o.site === siteId && !o.done && !o.water))
    label = `Queue meal batch · ${quantityText('food', recipe.input.food)} ingredients · ${recipe.water} L water`;
  return {disabled: !!reason, label, reason};
}

export function runProductionAction(s, siteId, recipeId) {
  const action = productionAction(s, siteId, recipeId);
  if (action.disabled) return action.reason;
  if (action.switchOn) {
    switchBuilding(s.infrastructure, siteId);
    return 'Switched on. No new job queued or ingredients reserved.';
  }
  const error = queueProduction(s, siteId, recipeId);
  const node = s.infrastructure.nodes[siteId];
  return error || (node?.demand > 0 && node.power < .99
    ? 'Job queued. Supplies reserved while the building waits for power.'
    : 'Job queued. Residents will collect supplies and get to work.');
}

function inboundText(s){
 const portions=inboundFood(s).reduce((sum,t)=>sum+t.foodLots.reduce((n,l)=>n+l.n,0)/FOOD_SERVINGS[t.material],0);
 return portions?' Includes '+counted(portions,'portion')+' on order, still in transit.':'';
}

function reserveTip(horizon){
 return horizon>FOOD_DAYS.food
  ? 'Ingredients keep for three days. Dry provisions for longer reserves.'
  : 'Cook, preserve or buy food to cover the gap.';
}

// Count each picked-up load once. A few eggs on a shelf and the remainder
// in transit can form a whole serving only when considered together.
export function foodPlanText(s, forecast = pantryForecast(s)) {
  if (s.mode === 'sandbox') return 'Food forecasts are inactive in sandbox.';
  let moving = 0, stored = 0;
  for (const [id, size] of Object.entries(FOOD_SERVINGS))
    stored += (s.materials[id] || 0) / size;
  for (const {stockRun: job} of s.people)
    if (job?.picked && FOOD_SERVINGS[job.id]) moving += job.n / FOOD_SERVINGS[job.id];
  const amount = n => Number(n.toFixed(2));
  const horizon = reserveDays(s);
  return `${forecast.target} portions needed for ${horizon} ${horizon === 1 ? 'day' : 'days'} · ${amount(stored)} in stores · ${amount(moving)} on local deliveries. ` +
    `${forecast.served} of ${forecast.target} planned portions usable before expiry.` + inboundText(s)+' '+
    (forecast.shortfall ? `${counted(forecast.shortfall,'portion')} short. ${reserveTip(horizon)}` : 'Your chosen reserve is covered.');
}

import {provisions} from './recovery-options.js';
export function foodControls(root,s,projects,recipes,materials,refresh,forecast=pantryForecast(s)){
 const ownership=inventoryOwnership(s,projects,recipes,materials).rows;
 const policy=foodPolicy(s),storage=ensureFoodStorage(s),panel=document.createElement('section');panel.className='food-management';
 const make=(parent,tag,text)=>{const el=document.createElement(tag);if(text)el.textContent=text;parent.append(el);return el;};
 if(s.mode!=='sandbox') {
  const status=make(panel,'p');
  status.className='pantry-status'+(forecast.shortfall?' warning':'');
  const horizon=reserveDays(s);
  if (forecast.target) {
   make(status,'strong',forecast.shortfall?`${counted(forecast.shortfall,'portion')} short. `:'Reserve covered. ');
   status.append(`${forecast.served} of ${forecast.target} planned portions can be eaten before expiry over the next ${horizon} ${horizon===1?'day':'days'}.`);
   status.append(inboundText(s));
   status.append(s.emergencyFood===false?' Automatic purchases are off.':
     ' Residents order ingredients while crops grow, within the daily budget and available savings.');
   if(forecast.shortfall){
     status.append(' '+reserveTip(horizon));
     const more=make(panel,'details');
     make(more,'summary','Check grocery costs and collection');
     for(const line of provisions(s).lines)make(more,'p',line);
   }
  } else status.textContent='No food reserve planned. Open Reserves to set a target.';
  const week=(s.fieldNotes?.days||[]).slice(-7);
  const meals={};
  for(const day of week)for(const [origin,n] of Object.entries(day.diet||{}))meals[origin]=(meals[origin]||0)+n;
  const total=Object.values(meals).reduce((a,b)=>a+b,0);
  const verified=week.length===7&&week.every((d,i)=>d.complete&&d.diet&&d.day===week[0].day+i)&&!meals.unknown&&total>0;
  const origins=make(panel,'details');
  make(origins,'summary',verified?Math.round((meals.grown||0)*100/total)+'% of resident servings from village crops · 7 days':'Meal origins unavailable');
  make(origins,'p',Object.entries(meals).map(([key,n])=>n.toFixed(1)+' '+key).join(' · ')||'No recorded meals yet.');
  const sick=[...new Set(week.flatMap(d=>Array.isArray(d.illness)?d.illness:[]))];
  make(origins,'p','Includes shared meals. Mixed dishes count by ingredient mass. Guests and meals away are excluded. '+week.filter(d=>d.hungry).length+' recorded days with acute hunger.'+(sick.length?' Ill at day end · '+sick.join(', '):''));
  const {rows,sales}=foodMarket(s,materials,ownership);
  if(rows.length){
   const market=make(panel,'section');
   market.className='food-market';
   market.setAttribute('aria-label','Food sales in town');
   const title=make(market,'div');
   make(title,'strong','Town market');
   if(sales)make(title,'span',sales+' gross today');
   const list=make(market,'dl');
   for(const [stage,cargo] of rows){
    make(list,'dt',stage);
    make(list,'dd',cargo);
   }
  }
 }
 const controls=make(panel,'fieldset');controls.className='food-policy-controls';make(controls,'legend','Kitchen policy').dataset.hint='cooking';
 const toggle=make(controls,'button',policy.automatic?'Automatic food management: on':'Automatic food management: off');toggle.dataset.action='food-policy';toggle.setAttribute('aria-pressed',String(policy.automatic));toggle.disabled=s.mode==='sandbox';toggle.dataset.disabledReason='Food automation is inactive in sandbox, where food is unlimited.';toggle.onclick=()=>{policy.automatic=!policy.automatic;refresh();};
 for(const [key,label]of [['freshDays','Fresh-meal target (days)'],['provisionDays','Dried-provision target (days)']]){
  const field=make(controls,'label',label),input=make(field,'input');input.setAttribute('aria-label',label);input.type='number';input.min=0;input.max=7;input.step=.5;input.value=policy[key];input.disabled=s.mode==='sandbox';input.dataset.disabledReason='Food reserve targets are inactive in sandbox, where food is unlimited.';
  input.onchange=()=>{policy[key]=Math.max(0,Math.min(7,Number(input.value)||0));refresh();};
 }
 make(controls,'p',s.mode==='sandbox'?'Food automation and spoilage forecasts are inactive in sandbox.':'Plan for three portions per resident each day and a day in reserve. Cooked meals keep for one day, so a kitchen without a powered fridge cooks about half a day ahead. With automation on, residents sell surplus at the market. Commuters take small baskets. Drivers can bring back needed ingredients.');
 const cooling=make(panel,'fieldset');make(cooling,'legend','Refrigeration').dataset.hint='cold-storage';
 const label=make(cooling,'label','Chill first'),select=make(label,'select');
 for(const [value,text]of [['expiry','Earliest expiry'],['meals','Prepared meals'],['ingredients','Ingredients']])select.add(new Option(text,value));select.value=policy.coolingPriority;
 select.setAttribute('aria-label','Chill first');
 select.onchange=()=>{policy.coolingPriority=select.value;refresh();};
 make(cooling,'p',coolingText(s));
 const cold=coolingStatus(s);if(cold.powered<cold.installed)make(cooling,'p','Some refrigeration is switched off or without power. That food ages at its normal rate.');
 const soon=Object.entries(storage.lots).filter(([,lots])=>lots.some(l=>l.expires<=s.time+3200)).map(([id,lots])=>`${quantityText(id,lots.filter(l=>l.expires<=s.time+3200).reduce((n,l)=>n+l.n,0))} ${materials[id].name}`);
 if(s.mode!=='sandbox'&&soon.length)make(panel,'p',`Use within a day · ${soon.join(', ')}. Cook, preserve or sell what you can.`).className='pantry-status warning';
 Object.assign(make(panel,'h3','On the shelves'),{id:'food-shelves'}).dataset.hint='spoilage';
 const table=make(panel,'table');table.className='food-stock-table';table.setAttribute('aria-labelledby','food-shelves');
 const header=make(make(table,'thead'),'tr');for(const title of ['Food','Available','Use within','Chilled'])make(header,'th',title).scope='col';
 const body=make(table,'tbody');
 for(const id of Object.keys(FOOD_DAYS))for(const preserved of id==='meals'?[false,true]:[false]){
  const lots=storage.lots[id].filter(l=>!!l.preserved===preserved),n=lots.reduce((a,l)=>a+l.n,0),next=Math.min(...lots.map(l=>l.expires));
  const row=make(body,'tr');make(row,'th',id==='meals'?(preserved?'Dried provisions':'Fresh meals'):materials[id].name).scope='row';make(row,'td',quantityText(id,n));
  const days=Math.max(0,(next-s.time)/3200);
  const deadline=make(row,'td',s.mode==='sandbox'?'No spoilage':days<=1?`${Math.ceil(days*24)} h`:Number.isFinite(days)?counted(days,'day'):'—');
  if(s.mode!=='sandbox'&&days<=1)deadline.className='expires-soon';
  make(row,'td',preserved?'Not needed':quantityText(id,lots.filter(l=>l.chilled).reduce((a,l)=>a+l.n,0)));
 }
 let found=false;
 for(const id of Object.keys(FOOD_DAYS)){
  const row=ownership[id];if(!row||!row.reserved&&!row.processing&&!row.transit)continue;
  if(!found)make(panel,'h3','Committed & on the way');
  found=true;
  make(panel,'p',`${materials[id].name}: ${quantityText(id,row.reserved)} reserved · ${quantityText(id,row.processing)} being processed · ${quantityText(id,row.transit)} in transit`);
 }
 make(panel,'p','The rough supply counts whole portions before spoilage. The reserve forecast accounts for expiry and food moving between village stores. It excludes town orders, future harvests and unfinished batches.');
 root.append(panel);
}
