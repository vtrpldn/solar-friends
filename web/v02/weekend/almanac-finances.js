import {platesADay} from './family.js';
import {counted} from './amounts.js';
import {craftAllowance} from './craft-shopping.js';
import {financeSummary,financeTime,recentDays,BUILDING} from './finances.js';
import {gridBill} from './infrastructure.js';
import {foodPurchaseLimit,transportCost} from './physical-trade.js';
import {brl} from './money.js';
import {materialLedger,materialReconciliation} from './material-ledger.js';
import {inventoryOwnership} from './economy-inventory.js';
import {villageServiceRule} from './utility-planning-ui.js';
import {upkeep,upkeepText,serviceParts,carsSheltered,OVERHAUL_BELOW} from './asset-upkeep.js';
import {quantityText} from './material-measures.js';
import {tripEstimateText, STARTING_ENDOWMENT} from './economy-reference.js';
import {dayShiftControls} from './day-shift-ui.js';
import {shiftRoster} from './shift-roster-ui.js';
import {savingsLast,weekAhead,weekAheadLines} from './money-ahead.js';
import {projectLabel} from './project-names.js';
import {MATERIALS,PROJECTS,PROCESSES,setProductionSetting} from './simulation.js';
import {pageSections} from './almanac-sections.js';
import {sharesPage} from './almanac-shares.js';

function add(parent,tag,text,css) {
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(css)el.className=css;
  parent.append(el);
  return el;
}
function reading(parent,label,value) {
  const row=add(parent,'div','','finance-line');
  add(row,'span',label);
  add(row,'strong',value);
}
const signed=n=>(n<0?'−':n>0?'+':'')+brl(Math.abs(n));
function action(parent,text,onclick) {
  const button=add(parent,'button',text);
  button.type='button';
  button.onclick=onclick;
  return button;
}
function amount(parent,title,help,accessible,s,key) {
  const model=['dailyBudget','restockBudget'].includes(key)?upkeep(s):s;
  const label=add(parent,'label','','finance-limit');
  const body=add(label,'div');
  add(body,'strong',title+' (R$)');
  add(body,'p',help);
  const input=add(label,'input');
  input.type='number';
  input.min=0;
  input.max=100000;
  input.step=.01;
  input.value=model[key]??0;
  input.setAttribute('aria-label',accessible);
  const status=add(body,'span');
  status.setAttribute('role','status');
  input.onchange=()=>{
    if(input.value!=='')status.textContent=setProductionSetting(s,key,Math.min(100000,Math.max(0,Math.round(input.valueAsNumber*100)/100)));
    input.value=model[key]??0;
  };
}

function cashPage(page,s,f,{refresh,open,choose,resident}) {
  const layout=add(page,'div','','finance-columns');
  const cash=add(layout,'div');
  const sandbox=s.mode==='sandbox';
  add(cash,'h3',sandbox?'Unlimited funds':'Available for building').dataset.hint='spendable';
  if(sandbox) {
    add(cash,'p','Sandbox supplies and funds are unlimited. Purchases do not affect savings.');
  } else {
    add(cash,'strong',brl(f.building),'finance-balance');
    reading(cash,'Savings',brl(f.balance));
    if(s.commons){
      const pending=s.commons.trials.reduce((n,t)=>n+t.cap-t.spent,0);
      const missed=Object.values(s.commons.work).reduce((n,row)=>n+(row.foregone||0),0);
      reading(cash,'Unused field allowances · spending limits only',brl(pending/100));
      reading(cash,'Missed shifts this period · estimated net wages forgone',brl(missed));
      reading(cash,'Reciprocal labour still owed',(s.community?.owed||0)+' days');
    }
    reading(cash,'Held for collection trips',brl(f.committed));
    reading(cash,'Cash reserve for food and bills',brl(Math.min(f.available,s.expansionReserve??0)));
    add(cash,'p','Building plans use what is left. Food and bills can use the reserve too. Change it under Budgets & upkeep.');
    add(cash,'h3','Seven-day outlook');
    const week=weekAhead(s,PROJECTS,PROCESSES,MATERIALS);
    add(cash,'strong',week.after<0?brl(-week.after)+' short':'About '+brl(week.after)+' left','finance-range');
    reading(cash,'Savings not held for trips',brl(week.available));
    for(const [label,value] of weekAheadLines(week))reading(cash,label,signed(value));
    if(week.runsOut)add(cash,'p',`Money runs out in about ${week.runsOut} ${week.runsOut===1?'day':'days'} unless something changes.`);
    else if(savingsLast(week)<=365)add(cash,'p',`At this pace, savings last about ${counted(savingsLast(week),'day')}. More town shifts, or more food grown here, would stretch them.`);
    if(week.harvest)add(cash,'p',`Ripening crops should cover ${week.harvest} portions.`);
    add(cash,'p','Counts shifts on the roster, food the stores will not cover, crops about to ripen, agreed sales and the grid bill. New building, courses and other sales are left out.');
    const past=recentDays(s);
    if(past.days)reading(cash,`Average day so far · last ${past.days} complete ${past.days===1?'day':'days'}, without building`,signed(past.mean));
    const packs=Math.ceil(platesADay(s)*7/MATERIALS.food.quantity);
    const grocery=packs*(MATERIALS.food.price+transportCost(s));
    const work=add(layout,'div');
    work.append(shiftRoster(s,grocery,refresh),dayShiftControls(s,resident,refresh,choose));
  }
  add(page,'h3','Ongoing costs');
  const row=add(page,'div','','finance-line');
  add(row,'span',`Grid power · ${brl(f.gridRate)}/hour at current demand`);
  action(row,'Manage grid power',()=>open('power'));
  if(!sandbox){
    const grid=s.infrastructure?.grid,bill=gridBill(grid);
    if(bill.unpaid>0)reading(page,'Grid bill overdue',brl(bill.unpaid));
    if(grid?.enabled || bill.minimum>0)reading(page,`Grid minimum shortfall so far · cycle ends in ${bill.daysLeft} ${bill.daysLeft===1?'day':'days'}`,brl(bill.topUp));
    const food=MATERIALS.food,daily=platesADay(s);
    reading(page,`Buying all ${daily} daily portions · before transport`,brl(daily*food.price/food.quantity));
    const policy=add(page,'div','','finance-line');
    add(policy,'span',`Ingredients · ${brl(food.price+transportCost(s))} per ${food.quantity} portions with transport · ${s.emergencyFood===false?'auto-buy off':brl(foodPurchaseLimit(s,food))+' daily limit'}`);
    action(policy,'Food budget',()=>open('food',{budget:true}));
  }
  const queued=(s.trade?.orders||[]).filter(o=>['queued','loaded'].includes(o.status));
  reading(page,`Exports awaiting payment · ${counted(queued.length,'batch','batches')}`,brl(queued.reduce((n,o)=>n+o.cents/100,0))+' gross');
  add(page,'p','Resident export trip · '+tripEstimateText(s.worldSettings?.town));
}
function budgets(page,s,{open,inspect,persist}) {
  const service=upkeep(s);
  add(page,'h3','Protect everyday supplies').dataset.hint='budgets';
  amount(page,'Cash reserve','Automatic building orders leave this much for everyday expenses. Bills and manual purchases can still use it.',
    'Cash to keep before buying building materials',s,'expansionReserve');
  const line=add(page,'div','','finance-line');
  add(line,'h3','Asset upkeep').dataset.hint='upkeep';
  const toggle=action(line,'',()=>{
    upkeepStatus.textContent=setProductionSetting(s,'automatic',!service.automatic);
    sync();
    persist();
  });
  const upkeepStatus=add(page,'span');
  upkeepStatus.setAttribute('role','status');
  function sync() {
    toggle.textContent='Automatic upkeep: '+(service.automatic?'on':'off');
    toggle.setAttribute('aria-pressed',String(service.automatic));
  }
  sync();
  if(s.mode!=='sandbox'){
    const rule=add(page,'div','','utility-planning');
    rule.append(villageServiceRule(s,()=>persist()));
    add(rule,'small','Early service keeps pumps, generators and kitchens near full output. Below '+OVERHAUL_BELOW+'% condition a building needs an overhaul with more parts and twice the work.');
  }
  amount(page,'Daily materials allowance',`${brl(service.used)} used today. Limits the value of materials used for maintenance and repairs.`,
    'Daily upkeep materials allowance in reais',s,'dailyBudget');
  amount(page,'Daily feed and repair shopping',`${brl(service.restockSpent??0)} spent today. Includes transport. Buys supplies for queued jobs after using stores and local fodder. Set 0 to stop.`,
    'Daily feed and repair shopping budget including transport (R$)',s,'restockBudget');
  if(s.mode!=='sandbox')amount(page,'Daily crafting and tool repair shopping',
    brl(craftAllowance(s).spent)+' spent today including transport. Requires Auto craft & repair in Crafting. New equipment leaves the cash reserve alone. Set 0 to stop.',
    'Daily craft shopping budget in reais',s,'craftBudget');
  const jobs=add(page,'details');
  add(jobs,'summary',`Service jobs · ${service.jobs.length} · Vehicles & maintenance`);
  const jobSummary=add(jobs,'p',upkeepText(s));
  // Save committed field edits without replacing the next control as it gains focus.
  page.onchange=()=>{
    jobSummary.textContent=upkeepText(s);
    persist();
  };
  add(jobs,'p',service.vehicles.map((v,i)=>`Car ${i+1} at ${Math.round(v.condition)}%`).join(' · ')+
    (carsSheltered(s,PROJECTS)?'. Under a roof they need a service every 12 months, however little they are driven.':'. Parked outside, cars need a service every 9 months even if hardly driven. A shelter stretches that to 12.'));
  for(const job of service.jobs) {
    const site=s.projects.find(p=>p.id===job.target),row=add(jobs,'article');
    add(row,'strong',site?projectLabel(site,PROJECTS):`Car ${(job.vehicle??0)+1}`);
    add(row,'p',job.status||'Waiting for an available resident');
    const parts=Object.entries(serviceParts(job)).map(([id,n])=>quantityText(id,n)+' '+MATERIALS[id].name);
    add(row,'p',(job.partsPaid?'Reserved':'Required')+' · '+parts.join(' · '));
    if(site)action(row,'Find on map',()=>inspect(site.id));
  }
  action(jobs,'Manage service supplies',()=>open('resources'));
}
function transactions(page,f) {
  add(page,'h3','Recent transactions');
  add(page,'p',`Savings were ${brl(f.opening)} when records began on ${financeTime(f.since)}.`);
  const categories={outsideWork:'Outside work',contributions:'Weekly contributions',shares:'Joining shares and homes, less what leavers get back',loans:'Borrowed, less what was paid back',interest:'Loan interest',courses:'Courses taught',guests:'Overnight guests',commuting:'Commuting',transport:'Transport',sales:'Surplus sales',stall:'Roadside stall',construction:'Building materials',freight:'Bringing building materials',purchases:'Operating supplies',household:'Household food',electricity:'Grid electricity',energy:'Shared energy credits'};
  const totals=add(page,'details');
  add(totals,'summary','Totals by category');
  for(const [key,label] of Object.entries(categories))reading(totals,label,signed(f.categories[key]||0));
  if(!f.entries.length) {
    add(page,'p','No transactions recorded yet.');
    return;
  }
  const table=add(page,'table','','finance-ledger'),head=table.createTHead().insertRow();
  for(const title of ['When','Transaction','Amount'])add(head,'th',title).scope='col';
  const body=table.createTBody();
  for(const entry of f.entries) {
    const row=body.insertRow();
    add(row,'td',financeTime(entry.time));
    add(row,'td',entry.description);
    add(row,'td',(entry.amount>0?'+':'−')+brl(Math.abs(entry.amount)),entry.amount>0?'credit':'debit');
  }
}
function assetsPage(page,s,f) {
  const assets=inventoryOwnership(s,PROJECTS,PROCESSES,MATERIALS).values;
  const layout=add(page,'div','','finance-columns'),left=add(layout,'div'),right=add(layout,'div');
  add(left,'h3','Supply replacement costs');
  for(const [key,title] of Object.entries({available:'In stores',reserved:'Reserved for projects or sales',processing:'In production',transit:'In transit',installed:'Installed materials'}))reading(left,title,brl(assets[key]));
  add(left,'p','Estimates exclude land, cars, labour and depreciation. Resale prices may differ.');
  add(right,'h3','Village investment');
  const built=-BUILDING.reduce((n,k)=>n+(f.categories[k]||0),0);
  reading(right,'Building materials and their delivery',brl(built));
  reading(right,'Other spending',brl(Math.max(0,f.expenses-built+Math.min(0,f.categories.shares||0)+Math.min(0,f.categories.loans||0))));
  add(right,'p',`The village already owned the land and ${STARTING_ENDOWMENT.vehicles} cars, estimated at ${brl(STARTING_ENDOWMENT.bookValuePerVehicle)} each. Only cash savings can be spent.`);
  add(page,'h3','Store movements');
  const ledger=materialLedger(s),differences=materialReconciliation(s);
  add(page,'p',Object.keys(differences).length?'Some changes fall outside the movement record. Use the current stock count.':'Recorded arrivals, transfers and use match the stock in stores.');
  for(const entry of ledger.entries.slice(-8).reverse())reading(page,financeTime(entry.time)+' · '+entry.reason,
    (entry.quantity>0?'+':'')+quantityText(entry.id,entry.quantity)+' '+MATERIALS[entry.id].name);
}

export function renderFinances(s,screen,actions) {
  const f=financeSummary(s);
  screen.replaceChildren();
  const pages=[['cash','Cash & work'],['shares','Own money & loans'],['budgets','Budgets & upkeep'],['ledger','Transactions'],['assets','Assets & stock']];
  for(const row of pages)row.push(add(screen,'section'));
  cashPage(pages[0][2],s,f,actions);
  sharesPage(pages[1][2],s,actions);
  budgets(pages[2][2],s,actions);
  transactions(pages[3][2],f);
  assetsPage(pages[4][2],s,f);
  pageSections(screen,'Finance sections',pages);
  return [['Savings',s.mode==='sandbox'?'Unlimited':brl(f.balance)],['Income recorded',brl(f.income)],['Expenses recorded',brl(f.expenses)],['Net change',(f.net>=0?'+':'−')+brl(Math.abs(f.net))]];
}
