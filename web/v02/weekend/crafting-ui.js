import {counted} from './amounts.js';
import {supplyTrail,toolTrail} from './craft-trace.js';
import {note} from './village-progress.js';
import {craftAllowance} from './craft-shopping.js';
import {brl} from './money.js';
import {EQUIPMENT_IDS} from './resource-groups.js';
import {craftIcons} from './craft-art.js';
import {villageCraftNeeds,REPAIR_AT} from './craft-needs.js';
import { PARTS,MAX_BATCHES } from './craft-orders.js';
import { CRAFT_SKILLS,nextCraftLevel, skillLevel, craftStage } from './crafting.js';
import { setProductionSetting,canReleaseCraft,releaseCraft,PROJECTS,PROCESSES,orderCraft,craftOrderStatus,MATERIALS, materialCount, queueProduction, moveCraftJob } from './simulation.js';
import { equipmentSummary, EQUIPMENT_LIFE } from './equipment.js';
import { ITEMS } from './items.js';
import { quantityText } from './material-measures.js';
import { illustrate } from './ui-art.js';
import { craftItem, craftName, craftEntries, craftWorkspaces, chosenWorkspace, workspaceName, recipeStatus, craftShortages, readableBlocker, craftJobStatus } from './crafting-view.js';

// A restored/new village has a new state object. UI choices never enter saves.
const views = new WeakMap();
const roots = new WeakMap();
const add = (parent, tag, text, className) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  parent.append(el);
  return el;
};
function art(parent, recipe) {
  const id = craftItem(recipe), img = add(parent, 'img', '', 'craft-art');
  illustrate(img, craftIcons.has(id) ? 'craft-icon-'+id : ITEMS[id]?.art || (ITEMS[id] ? id : 'resource-'+id));
}
function button(parent, text, key, action) {
  const el = add(parent, 'button', text);
  el.type = 'button';
  el.dataset.craftFocus = key;
  el.onclick = action;
  return el;
}

export function renderCrafting(s, root, notify, refresh, open, planBuilding, persist = () => {}) {
  if (!views.has(s)) views.set(s, {section: 'make', selected: {}, sites: new Map(), counts:{}, parts:new Set(), scroll: {}, expanded: new Set(), message: ''});
  const ui = views.get(s), sameVillage = roots.get(root) === s;
  const oldSection = root.dataset.section;
  const focus = sameVillage && root.contains(document.activeElement) ? document.activeElement.dataset.craftFocus : null;
  if (sameVillage && oldSection) ui.scroll[oldSection] = [root.querySelector('.craft-list')?.scrollTop || 0, root.querySelector('.craft-detail-body')?.scrollTop || 0];
  roots.set(root, s);
  root.replaceChildren();
  root.dataset.section = ui.section;
  const redraw = () => renderCrafting(s, root, notify, refresh, open, planBuilding, persist);
  const announce = message => {ui.message = message; notify(message);};
  const nav = add(root, 'nav', '', 'craft-tabs');
  nav.setAttribute('aria-label', 'Crafting activities');
  const jobs = craftEntries(s, 'jobs');
  for (const [id, label] of [['make', 'Make'], ['parts','Parts & building'], ['repair', 'Repair'], ['jobs', `Jobs · ${jobs.length}`]]) {
    const tab = button(nav, label, `section-${id}`, () => {ui.section = id; ui.message = ''; redraw();});
    tab.setAttribute('aria-pressed', String(ui.section === id));
  }
  const automatic=s.mode!=='sandbox' && s.autoCraft!==false;
  const needs=automatic ? villageCraftNeeds(s,PROCESSES,PROJECTS,materialCount).needs : new Map();
  root.classList.toggle('craft-budgeted',s.mode!=='sandbox');
  if(s.mode!=='sandbox'){
    const toggle=button(nav,'Auto craft & repair: '+(automatic?'on':'off'),'automatic',()=>{
      const pending=setProductionSetting(s,'autoCraft',!automatic);
      persist();
      announce(pending||(s.autoCraft?'Residents will make needed tools and parts, and service equipment at '+(100*REPAIR_AT)+'% wear.':
        'Automatic crafting paused. Existing jobs, your orders and building targets continue.'));
      refresh();redraw();
    });
    toggle.setAttribute('aria-pressed',String(automatic));
    toggle.title='Residents use local stock to supply village work and repair idle tools. Town purchases require a daily budget.';
    const bar=add(root,'div','','craft-shopping');
    const label=add(bar,'label','Town supplies · R$ per day');
    const input=add(label,'input');
    Object.assign(input,{type:'number',min:0,max:100000,step:.01,value:s.craftBudget||0});
    input.dataset.craftFocus='craft-budget';
    input.setAttribute('aria-label','Daily craft shopping budget in reais');
    const balance=add(bar,'strong');
    const hint=add(bar,'span');
    function update(){
      const {spent,left}=craftAllowance(s);
      balance.textContent=brl(spent)+' spent · '+brl(left)+' left';
      hint.textContent=!automatic ? 'Shopping paused with automatic crafting.' :
        (s.craftBudget?'Set 0 to stop. ':'Off. ')+'Includes parts, tools and transport.';
    }
    input.onchange=()=>{
      const value=Math.min(100000,Math.max(0,Math.round((input.valueAsNumber||0)*100)/100));
      const pending=setProductionSetting(s,'craftBudget',value);
      input.value=s.craftBudget||0;
      persist();
      update();
      if(pending){hint.textContent=pending;announce(pending);}
    };
    update();
  }
  const layout = add(root, 'div', '', 'craft-layout');
  const list = add(layout, 'div', '', 'craft-list');
  list.setAttribute('aria-label', `${ui.section === 'jobs' ? 'Crafting jobs' : ui.section === 'repair' ? 'Owned equipment' : 'Craftable items'}`);
  const entries = craftEntries(s, ui.section).filter(({recipe})=>
    ui.section==='jobs'||ui.section==='repair'||!!ITEMS[craftItem(recipe)]===(ui.section==='make'));
  if (!entries.some(e => e.id === ui.selected[ui.section])) {
    const ready = ['parts','make'].includes(ui.section) && entries.find(e => !recipeStatus(s, e.recipeId, chosenWorkspace(s, e.recipe, ui.sites.get(e.id))));
    ui.selected[ui.section] = (ready || entries[0])?.id;
  }
  const selected = entries.find(e => e.id === ui.selected[ui.section]);
  for (const entry of entries) {
    const {recipe, id, job} = entry;
    const row = button(list, '', `entry-${id}`, () => {
      ui.selected[ui.section] = id;
      redraw();
      root.querySelector('.craft-detail-body').scrollTop = 0;
    });
    row.className = 'craft-entry';
    row.setAttribute('aria-pressed', String(entry === selected));
    art(row, recipe);
    const text = add(row, 'span');
    add(text, 'strong', craftName(recipe));
    let status;
    if(entry.order)status='Order '+entry.order.ref+' · Waiting · '+entry.order.left+(entry.order.left===1?' batch':' batches');
    else if (job) status = `${recipe.equipmentRepair ? 'Repair · ' : ''}${craftJobStatus(s, job).state}`;
    else if (ui.section === 'repair') {
      const equipment = equipmentSummary(s, recipe.equipmentRepair);
      status = equipment.repairing ? 'Repair in progress' : equipment.wear > 0 ? `${equipment.broken ? 'Broken · ' : ''}Needs repair` : 'Good condition';
    } else {
      const missing=recipeStatus(s, entry.recipeId, chosenWorkspace(s, recipe, ui.sites.get(id)));
      const have=materialCount(s,craftItem(recipe));
      const batches=ui.counts[id]||1;
      const short=craftShortages(s,recipe,batches);
      status=missing==='This site already has a job.' ? 'Queue · '+have+' stored' : missing || 'Ready · '+have+' stored';
      if(short && !missing.startsWith('Build a '))status=short+' short';
      row.classList.toggle('craft-ready',!missing && !short);
    }
    if(job?.craftReason)status='Auto · '+status;
    else if(needs.has(entry.recipeId) && !entry.order)status='Needed · '+status;
    add(text, 'small', status);
  }
  const detail = add(layout, 'section', '', 'craft-detail');
  detail.setAttribute('aria-label', 'Selected crafting details');
  const body = add(detail, 'div', '', 'craft-detail-body');
  if (!selected) {
    add(body, 'h3', ui.section === 'jobs' ? 'Nothing underway' : 'No equipment to repair');
    add(body, 'p', ui.section === 'jobs' ? 'Choose an item in Make or Repair to plan the next job.' : 'Owned repairable equipment will appear here. Find shared tools in Items & equipment.');
    if(ui.section==='jobs' && automatic){
      add(body,'h4','Resident planning');
      add(body,'p','Residents check shared equipment and prepare parts from stores. Idle tools are serviced at '+(100*REPAIR_AT)+'% wear. Your orders go first.');
      for(const [key,need] of needs){
        const recipe=PROCESSES[key],site=chosenWorkspace(s,recipe);
        const row=button(body,craftName(recipe)+' · '+(recipeStatus(s,key,site)||need.why),'need-'+key,()=>{
          ui.section=recipe.equipmentRepair?'repair':ITEMS[craftItem(recipe)]?'make':'parts';
          ui.selected[ui.section]=key;redraw();
        });
        row.className='craft-need';
      }
    }
    button(body, 'Browse things to make', 'browse-make', () => {ui.section = 'make'; redraw();});
  } else {
    const {recipe, recipeId, id, job} = selected, rule = recipe.craft;
    const count=selected.order?.left || (job||recipe.equipmentRepair ? 1 : ui.counts[id]||1);
    const heading = add(body, 'div', '', 'craft-detail-heading');
    art(heading, recipe);
    const title = add(heading, 'div');
    add(title, 'small', selected.order ? 'WAITING ORDER' : job ? recipe.equipmentRepair ? 'REPAIR JOB' : 'MAKING NOW' : recipe.equipmentRepair ? 'CARE FOR SHARED TOOLS' : 'MADE IN THE VILLAGE', 'craft-eyebrow');
    add(title, 'h3', craftName(recipe));
    add(title, 'p', recipe.equipmentRepair ? 'Restore one tool’s worth of condition.' : `Makes ${count*Object.values(recipe.output)[0]} · ${materialCount(s, craftItem(recipe))} in stores`);
    const why=job?.craftReason || (!job && !selected.order && needs.get(recipeId)?.why);
    if(why)add(body,'p',(job?'Resident job · ':'Village need · ')+why,'craft-why');
    const footer = add(detail, 'div', '', 'craft-action');
    if(selected.order){
      const order=selected.order, index=s.craftOrders.indexOf(order);
      const next=craftOrderStatus(s,order);
      add(body,'p','Order '+order.ref+' · '+counted(order.total-order.left,'batch','batches')+' started');
      add(body,'h4',order.total===1?'1 batch waiting':order.left+' of '+order.total+' batches still to start');
      const short=craftShortages(s,recipe);
      if(short)add(body,'p','Short for the next batch · '+short,'craft-shortage');
      if(!next.reason)add(body,'p','Next up · '+PROCESSES[next.recipe].name);
      else if(!short || !next.reason.startsWith('Missing '))
        add(body,'p',readableBlocker(s,PROCESSES[next.recipe] || recipe,next.reason));
      if(order.parts)add(body,'p','Residents can prepare missing parts at the workbench.');
      const sites=craftWorkspaces(s,recipe);
      if(sites.length){
        const select=workspaceSelect(body,sites,order.site,'order-site','Workspace');
        if(!sites.some(p=>p.id===order.site))select.add(new Option('Choose a replacement','',true,true),0);
        select.onchange=()=>{if(select.value){order.site=Number(select.value);refresh();redraw();}};
      }else if(planBuilding)button(body,'Place workspace on map','place-order',()=>planBuilding(recipe.kind));
      add(body,'p','Waiting batches reserve nothing. Cancelling leaves any work already started in Jobs.');
      if(index>0)button(footer,'Move to front','first',()=>{
        s.craftOrders.unshift(...s.craftOrders.splice(index,1));ui.selected.jobs=selected.id;refresh();redraw();
      });
      button(footer,'Cancel waiting batches','cancel',()=>{
        note(s,'order','Order '+order.ref+' · '+order.left+' waiting batches cancelled. Started work was left in place.');
        s.craftOrders.splice(index,1);delete ui.selected.jobs;announce('Waiting batches cancelled.');refresh();redraw();
      });
    }else if (job) {
      const status = craftJobStatus(s, job), worker = s.people.find(r => r.operation === job.id);
      add(body, 'h4', status.state);
      add(body,'p',(job.orderRef?'Order '+job.orderRef+' · batch '+job.batch+(job.part?' · component':''):'Workshop job '+job.id)+' · '+(worker?.name||'Awaiting a worker'));
      add(body,'p','Delivery records appear in Overview.');
      add(body, 'p', status.reason);
      const progress = add(body, 'progress');
      progress.max = recipe.work;
      progress.value = Math.min(recipe.work, job.work);
      progress.setAttribute('aria-label', 'Craft work completed');
      add(body, 'p', `${Math.min(100, Math.floor(job.work / recipe.work * 100))}% · ${job.phase === 'return' ? 'Delivering finished work' : craftStage(recipe, job.work)}`);
      const stages=add(body,'ol','','craft-steps');
      rule.stages.forEach((stage,i)=>{
        const step=add(stages,'li',stage);
        if(job.work>=recipe.work*(i+1)/rule.stages.length)step.className='finished';
        else if(job.phase==='process' && craftStage(recipe,job.work)===stage)step.setAttribute('aria-current','step');
      });
      add(body, 'p', worker ? worker.name+' · '+CRAFT_SKILLS[rule.skill]+' level '+skillLevel(worker,rule.skill) : 'Waiting for a qualified resident');
      add(body, 'p', `Workspace: ${workspaceName(s.projects.find(p => p.id === job.site))}`);
      if (job.phase === 'return') add(footer, 'p', 'Finished work is being delivered and cannot move to another workspace.');
      else {
        const sites = craftWorkspaces(s, recipe).filter(p => p.id !== job.site && s.infrastructure.nodes[p.id]?.enabled !== false
          && !s.operations.some(o => o !== job && !o.done && !o.water && o.site === p.id));
        if (sites.length) {
          const select = workspaceSelect(body, sites, ui.sites.get(`job-${id}`), `move-${id}`, 'Move to workspace');
          select.onchange = () => {ui.sites.set(`job-${id}`, Number(select.value));};
          button(footer, 'Move unfinished job', 'move-job', () => {
            const error = moveCraftJob(s, job.id, Number(select.value));
            announce(error || 'Job moved. Residents will collect the materials again when the village resumes.');
            refresh(); redraw();
          });
        } else if(!canReleaseCraft(s,job))add(footer, 'p', 'No other free, enabled workspace is available for this job.');
        if(canReleaseCraft(s,job))button(footer,'Cancel batch and release materials','release',()=>{
          const error=releaseCraft(s,job.id);
          announce(error||'Reserved materials returned to stores.');
          refresh();redraw();
        });
      }
    } else {
      if (recipe.equipmentRepair) {
        const equipment = equipmentSummary(s, recipe.equipmentRepair);
        add(body, 'p', `${equipment.owned} owned · ${equipment.broken} broken · ${Math.round(Math.max(0, 1 - equipment.wear / (equipment.owned * EQUIPMENT_LIFE)) * 100)}% overall condition`);
        if (equipment.borrowers.length) add(body, 'p', `In use by ${equipment.borrowers.join(', ')}. Return borrowed tools before repairing.`);
        if (!equipment.wear) add(body, 'p', 'In good condition. No repair needed.');
      }
      if(!recipe.equipmentRepair){
        add(body,'p',recipe.description || ITEMS[craftItem(recipe)]?.description,'craft-note');
        const order=add(body,'div','','craft-quantity');
        const label=add(order,'label','Batches ');
        const batches=add(label,'select');
        batches.dataset.craftFocus='quantity';batches.setAttribute('aria-label','Batches');
        for(let i=1;i<=MAX_BATCHES;i++)batches.add(new Option(String(i),String(i),false,i===count));
        batches.onchange=()=>{ui.counts[id]=Number(batches.value);redraw();};
        if(Object.keys(recipe.input).some(key=>PARTS[key])){
          const auto=add(order,'label');
          const check=add(auto,'input');
          check.type='checkbox';check.checked=ui.parts.has(id);check.dataset.craftFocus='parts';
          auto.append(' Make missing parts');
          check.onchange=()=>{if(check.checked)ui.parts.add(id);else ui.parts.delete(id);redraw();};
        }
      }
      add(body, 'h4', 'Materials');
      const materials = add(body, 'dl', '', 'craft-materials');
      for (const [key, units] of Object.entries(recipe.input)) {
        const n=count*units;
        const title=MATERIALS[key].name, label=title.charAt(0).toUpperCase() + title.slice(1);
        const have=materialCount(s,key), term=add(materials,'dt');
        if(have<n && open) {
          const link=button(term,label+' ↗','supply-'+key,()=>open(EQUIPMENT_IDS.has(key)?'items':'resources',{stock:title}));
          link.title='Find '+title+' in village stores';
        } else term.textContent=label;
        if(have<n && PARTS[key] && ui.parts.has(id)){
          const part=PROCESSES[PARTS[key]], batches=Math.ceil((n-have)/part.output[key]);
          for(const [k,q] of Object.entries(part.input)){
            const available=materialCount(s,k), need=q*batches;
            add(term,'small','From '+quantityText(k,need)+' '+MATERIALS[k].name.toLowerCase()+' · '+quantityText(k,available)+' stored',available<need?'craft-source craft-shortage':'craft-source');
          }
        }
        add(materials, 'dd', `${quantityText(key, n)} needed · ${quantityText(key, have)} available`, have < n ? 'craft-shortage' : '');
      }
      const extras=Object.entries(recipe.output).slice(1).map(([k,n])=>n*count+' '+MATERIALS[k].name);
      if(extras.length)add(body,'p','Also returns '+extras.join(' and ')+'.','craft-note');
      const sites = craftWorkspaces(s, recipe), site = chosenWorkspace(s, recipe, ui.sites.get(id));
      const select = workspaceSelect(body, sites, site?.id, `workspace-${id}`, 'Workspace');
      select.onchange = () => {ui.sites.set(id, Number(select.value)); redraw();};
      const qualified = s.people.filter(r => skillLevel(r, rule.skill) >= rule.level);
      add(body, 'p', `Qualified residents: ${qualified.map(r => r.name).join(', ') || 'No one yet'}`, 'craft-note');
      add(body, 'p', `About ${Math.ceil(count*recipe.work * .45 / (.75 + rule.level * .15))} game minutes at the minimum skill level. Preparation and delivery take extra time.`, 'craft-note');
      const more = add(body, 'details', '', 'craft-method');
      more.open = ui.expanded.has(recipeId);
      const summary = add(more, 'summary', 'Skills & how it’s made');
      summary.dataset.craftFocus = 'method';
      more.ontoggle = () => {if (more.open) ui.expanded.add(recipeId); else ui.expanded.delete(recipeId);};

      add(more, 'p', `${CRAFT_SKILLS[rule.skill]} level ${rule.level}+${rule.tool ? ` · ${ITEMS[rule.tool].name} required` : ''}. Hand work; no electricity needed.`);
      const stages = add(more, 'ol');
      for (const stage of rule.stages) add(stages, 'li', stage);
      for(const r of s.people)add(more,'p',r.name+' · Level '+skillLevel(r,rule.skill)+' · '+nextCraftLevel(r,rule.skill));
      add(more, 'p', 'Residents gain skill through active work, not walking or waiting. Levels: beginner, practiced, skilled, experienced.');
      const blocker = recipeStatus(s, recipeId, site);
      const waiting=site && !recipe.equipmentRepair && !!blocker;
      const reason = add(footer, 'p', blocker || (count>1?'Materials are reserved one batch at a time.':'Materials will be reserved when you start this job.'), 'craft-readiness');
      reason.id = 'craft-readiness';
      if(!sites.length && planBuilding) {
        const siteName=recipe.kind==='supply-5'?'timber workbench':'workshop';
        const planned=s.projects.find(p=>p.key===recipe.kind && !p.removal);
        reason.textContent=planned?'The '+siteName+' is still under construction.':'This recipe needs a '+siteName+'.';
        const plan=planned
          ? button(footer,'View construction','workspace-project',()=>open('directory',{query:workspaceName(planned)}))
          : button(footer,'Place '+siteName+' on map','workspace-project',()=>planBuilding(recipe.kind));
        plan.className='craft-plan';
      }
      const start = button(footer, recipe.equipmentRepair ? 'Start repair' : waiting ? 'Queue order' : count>1 ? 'Order '+count+' batches' : 'Make this item', 'start-job', () => {
        const before=s.nextOperation||0;
        const error = recipe.equipmentRepair ? queueProduction(s,site.id,recipeId) :
          orderCraft(s,site.id,recipeId,count,ui.parts.has(id));
        if (error) {announce(error); redraw(); return;}
        const started=s.operations?.find(o=>o.id>before && (recipe.equipmentRepair||o.orderRef===s.lastOrder) && o.recipe===recipeId && o.site===site.id);
        ui.section='jobs';ui.selected.jobs=started ? String(started.id) : 'order-'+s.lastOrder;
        ui.scroll.jobs=[0,0];delete ui.counts[id];
        announce(started?'Materials reserved for one batch. Resume the village to begin.':'Order queued. Residents start each batch when its requirements are met.');
        refresh(); redraw();
        root.querySelector(`[data-craft-focus="entry-${ui.selected.jobs}"]`)?.focus({preventScroll: true});
      });
      start.disabled = !!blocker && !waiting;
      start.dataset.disabledReason = blocker;
      start.setAttribute('aria-describedby', reason.id);
    }
  }
  if(ui.section==='jobs'&&selected){
    const {recipe,job,order}=selected;
    const site=s.projects.find(p=>p.id===(job||order).site&&!p.removal);
    if(site)button(body,'Inspect '+workspaceName(site),'inspect-workspace',()=>open('directory',{query:workspaceName(site)}));
    if(recipe.craft.tool){
      const key=recipe.craft.tool;
      button(body,ITEMS[key].name+' · '+toolTrail(s,key),'inspect-tool',()=>open('items',{stock:ITEMS[key].name}));
    }
    for(const [key,n] of Object.entries(recipe.input||{})){
      const name=MATERIALS[key].name;
      const count=job?quantityText(key,job.input?.[key]??n)+' reserved for this batch':
        quantityText(key,materialCount(s,key))+' in stores · '+quantityText(key,n)+' needed per batch';
      button(body,name+' · '+count,'find-'+key,()=>open(EQUIPMENT_IDS.has(key)?'items':'resources',{stock:name}));
      for(const line of supplyTrail(s,key,MATERIALS))add(body,'p',line);
    }
    const ref=order?.ref??job?.orderRef;
    if(ref)for(const op of s.operations||[])if(!op.done&&op!==job&&op.orderRef===ref)
      button(body,'Batch '+op.batch+' · '+PROCESSES[op.recipe].name+' · '+craftJobStatus(s,op).state,'related-'+op.id,()=>{
        ui.selected.jobs=String(op.id);redraw();
        root.querySelector('[data-craft-focus="entry-'+op.id+'"]')?.focus();
      });
  }
  if(ui.section==='jobs'){
    const records=s.fieldNotes?.entries.filter(e=>e.kind==='order')||[];
    if(records.length){
      add(body,'h4','Workshop records');
      for(const e of records.slice(0,6))add(body,'p',e.text);
      button(body,'Village records','open-records',()=>open('overview',{record:'records'}));
    }
  }
  const message = add(root, 'p', ui.message, 'craft-message');
  message.setAttribute('role', 'status');
  const scroll = ui.scroll[ui.section] || [0, 0];
  list.scrollTop = scroll[0]; body.scrollTop = scroll[1];
  if (focus) [...root.querySelectorAll('[data-craft-focus]')].find(el => el.dataset.craftFocus === focus)?.focus({preventScroll: true});
}

function workspaceSelect(parent, sites, chosen, key, title) {
  const label = add(parent, 'label', title, 'craft-workspace');
  const select = add(label, 'select');
  select.setAttribute('aria-label', title);
  select.dataset.craftFocus = key;
  if (!sites.length) select.add(new Option('No completed workspace', ''));
  for (const site of sites) select.add(new Option(workspaceName(site), String(site.id)));
  if (sites.some(p => p.id === chosen)) select.value = String(chosen);
  select.disabled = !sites.length;
  select.dataset.disabledReason = 'Complete a suitable workspace before assigning this job.';
  return select;
}
