import {platesADay} from './family.js';
import {renderSources} from "./sources-ui.js";
import {amount, outOf, counted} from './amounts.js';
import {industryPanel} from "./industry-ui.js";
import {showJournal} from './naturalist.js';
import {fishSummary,fishingAction} from './marine.js';
import {seaIntake,tideAt} from './coast-layout.js';
import {storagePanel} from './storage-ui.js';
import {projectLabel} from './project-names.js';
import { brl } from "./money.js";
import { isBuildOption } from "./build-categories.js";
import {setSearchHint} from './keyboard-shortcuts.js';
import {almanacIndex} from './almanac-index.js';
import {networkBrowser} from './almanac-network.js';
import {nodeIndex} from './wild-land.js';
import {inventoryTools, shelfStock, stockIcon, tradePane, purchaseDefaults} from './almanac-trade.js';
import {renderPowerPlan,renderUtilityPlanning} from './utility-planning-ui.js';
import {gridDown,outageText} from './grid-outages.js';
import {basicNeeds,batteryReserve,waterReserve,formatPower} from './basic-needs.js';
import {animalCareText, rationFor, pastureStatus} from './animal-care.js';
import {activePen} from './husbandry-ui.js';
import {harvestExpired,restingBed} from './cultivation.js';
import {foodControls, foodPlanText, productionAction, runProductionAction} from './food-controls.js';
import {kitchenPlan,KITCHEN_KINDS} from './food-policy.js';
import {coolingStatus} from './cold-storage.js';
import {pantryForecast} from './food-planning.js';
import {plannedFood} from './money-ahead.js';
import {gatheringStatus} from './gathering.js';
import {supplierAvailable} from './supplier-stock.js';
import {marketTerms} from './local-market.js';
import {foodPurchaseLimit,transportCost} from './physical-trade.js';
import {setGridService,setWaterPlan,setMaintenance,setFoodPlan} from './community-actions.js';
import {biologyText,CROP_CARE,IRRIGATION_POLICIES} from "./biological-production.js";
import {materialUnitText,quantityText,physicalUnit} from "./material-measures.js";
import {renderFinances} from "./almanac-finances.js";
import {emptyingWork} from './sanitation.js';
import {spendableMoney} from "./procurement-budget.js";
import {coolingText} from './cold-storage.js';
import {foodSafeText} from './camp-buildings.js';
import {foodStorageText} from './food-storage.js';
import {recipeLossText,productionSummary} from './production-accounting.js';
import {wasteWarnings, operationalStatus} from './session-ui.js';
import {upgradeAction, productionSearchText, productionActivity} from './project-ui.js';
import {economyControls} from './economy-controls.js';
import { productionBlocker } from './simulation.js';
import { disabledReason } from './disabled-info.js';
import { craftEntries } from './crafting-view.js';
import { renderCrafting } from './crafting-ui.js';
import { EQUIPMENT_LIFE } from './equipment.js';
import { EQUIPMENT_IDS } from "./resource-groups.js";
import { illustrateResources } from "./resource-icons.js";
import {
  MATERIALS,
  PROJECTS,
  PROCESSES,
  materialCount, committedMaterials,
  storedMaterials,
  committedStorage,
  storageCapacity,
  queueWater, queueSanitation, sanitationBlocker, say, requiredLoads,
} from "./simulation.js";
import {renderFarmWater} from './quintal-ui.js';
import { LIQUIDS, liquidIndex, canSwitchBuilding, switchBuilding, GRID_POWER, gridBill } from "./infrastructure.js";
import { illustrate } from "./ui-art.js";
import { renderNeighbours, neighbourStats } from "./village-life-ui.js";
const $ = (id) => document.getElementById(id);
// Every management screen. Adding one also needs a data-manage button in both rows of index.html,
// a keyboard binding in keyboard-shortcuts.js and a branch in render(); verify-v02-screens.mjs checks they agree.
export const SCREENS = {
  overview: {title: "Village overview", intro: "See how the village is doing and what to do next."},
  directory: {title: "Buildings", intro: "Manage work, compare buildings or find them on the map."},
  finances: {title: "Finances", intro: "Track the village’s money, plan paid work and set spending limits."},
  journal: {title:"Naturalist’s Journal",intro:"Discover local wildlife, track visits and see how the village affects habitats."},
  neighbours: {title: "Neighbours", intro: "Trade days of work with the farms along the road, plan a work party, teach a course, host a festa or welcome residents."},
  food: {title: "Food", intro: "Check what’s ready to eat, set reserves and plan the next batch."},
  resources: {title: "Resources", intro: "Check stock, manage storage and arrange supplies from town."},
  items: {title: "Items & equipment", intro: "Buy shared tools here or make and repair them in Crafting."},
  crafting: {title: "Crafting & repairs", intro: "Order batches, prepare missing parts or repair shared equipment. Jobs shows active work and waiting orders."},
  water: {title: "Water & sanitation", intro: "Drinking reserves count active sites with at least 0.5 L, excluding livestock tanks and reclaimed irrigation water. Residents need a path to reach them."},
  power: {title: "Power", intro: "Local power and batteries supply buildings first. Batteries store 90% of the energy used to charge them."},
};
export function createManagement({
  build,
  beforeOpen = () => {},
  state,
  trends = () => null,
  renderVillageScreen,
  directoryState,
  watchWildlife,
  answerFieldQuestion,
  replanting,
  persist = () => {},
  refresh,
  inspect,
  notify,
  isPaused,
  setPaused,
  holdPause = () => { const was = isPaused(); setPaused(true); return was; },
  releasePause = setPaused,
}) {
  $("toggle-grid-power").onclick = () => {
    const grid = state().infrastructure.grid;
    const pending=setGridService(state(),0,!grid.enabled);
    if(pending){notify(pending);refresh();return;}
    notify(grid.enabled ? "Grid backup connected." : "Grid disconnected. The village now relies on its own power.");
    refresh();
  };
  let purchaseSettingsOpen = false, storesOpen = false;
  let dayShiftResidentId;
  const recipeChoices = new Map();
  const localPanel=industryPanel();
  const dialog = $("management");
  let view = "resources",
    wasPaused = false;
  const label = (n) =>
    n.id === -1
      ? "River · manual collection source"
      : n.id === 0
        ? "Camp stores"
        : projectLabel(state().projects.find((p) => p.id === n.id), PROJECTS,state());
  const network = networkBrowser(card, label);
  const trade = tradePane(MATERIALS, state, refresh, materialCount);
  const stock = inventoryTools(MATERIALS, state, materialCount, open);
  const searchText = () => $('resource-search').value.trim().toLowerCase();
  const matches = () => stock.matches(view, searchText());
  const planBuilding = key => {
    dialog.addEventListener('close', () => build(key), {once:true});
    dialog.close();
  };
  const index = almanacIndex(dialog, SCREENS, state, MATERIALS, open, directoryState);
  // The dock owns the grouping. Cross-links, search, shortcuts and Back all
  // arrive through open(), so they select the same sidebar as a dock click.
  const systems = new Set([...document.querySelectorAll('#systems-menu [data-manage]')].map(b=>b.dataset.manage));
  const bookFor = screen => systems.has(screen) ? 'systems' : 'almanac';
  const tabs = dialog.querySelector('.management-tabs');
  for (const b of tabs.querySelectorAll('[data-manage]')) b.dataset.book=bookFor(b.dataset.manage);
  function showBook(screen) {
    const book = bookFor(screen);
    tabs.querySelector('.almanac-cover').textContent = book==='systems' ? 'Village Systems' : 'Village Almanac';
    const switcher = $('switch-book');
    switcher.textContent = book==='systems' ? 'Open Almanac →' : 'Open Systems →';
    switcher.onclick = () => open(book==='systems' ? 'overview' : 'directory');
    for (const el of tabs.querySelectorAll('[data-book]')) el.hidden=el.dataset.book!==book;
  }
  let directoryOptions;
  function open(next, options = {}) {
    if (state().stage === "arrival") return;
    beforeOpen();
    const opening = !dialog.open;
    const change = view !== next || opening;
    index.visit(view, next, options, opening);
    if(next==='journal' && options.species) $('journal-screen').dataset.species=options.species;
    directoryOptions = next === 'directory' ? options : undefined;
    view = next;
    showBook(view);
    if(next==='food' && options.budget)purchaseSettingsOpen=true;
    if(next==='resources' && options.storage)storesOpen=true;
    if (view === 'resources' || view === 'items' || view === 'food') {
      if (change || options.stock) stock.reset(view);
      trade.select(matches());
    }
    if (view === 'water' || view === 'power') network.open(options);
    // The overview answers “how are we doing?” first, however it was left.
    if (view === 'overview' && change) delete $('village-screen').dataset.section;
    if (change) {
      dialog.querySelector('.management-main').scrollTop = 0;
      dialog.querySelector('.management-side').scrollTop = 0;
    }
    if (opening) {
      wasPaused = holdPause();
      dialog.showModal();
    }
    // Land on the screen's own tab: arrows walk the tabs, Tab enters the screen.
    if (change || !dialog.contains(document.activeElement) || document.activeElement.closest('.management-tabs'))
      dialog.querySelector(`.management-tabs [data-manage="${view}"]`)?.focus({preventScroll: true});
    $("utility-kind").innerHTML = (view === "power" ? ["power"] : LIQUIDS)
      .map(
        (k) =>
          `<option value="${k}">${k === "power" ? "Power cable" : k === "fresh" ? "Clean water" : k === "greywater" ? "Greywater" : "Sealed sewage"}</option>`,
      )
      .join("");
    $("management-message").textContent = "";
    refresh();
    index.land(next, options);
    if(next==='neighbours'&&options.decision){
      const page=$('neighbours-screen');
      page.querySelector('[data-roda-tab=meeting]')?.click();
      const card=page.querySelector('[data-proposal]');
      if(card){
        card.focus({preventScroll:true});
        const main=dialog.querySelector('.management-main');
        main.scrollTop+=card.getBoundingClientRect().top-page.querySelector('.almanac-sections').getBoundingClientRect().bottom-page.querySelector('.roda-tabs').offsetHeight-8;
      }
    }
    if(next==='resources' && options.storage)dialog.querySelector('.local-stores summary')?.focus();
    if(next==='food' && options.budget)dialog.querySelector('.purchase-settings summary')?.focus();
  }
  document
    .querySelectorAll("[data-manage]")
    .forEach((b) => (b.onclick = () => open(b.dataset.manage)));
  $("close-management").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    delete $('journal-screen').dataset.slot;
    releasePause(wasPaused);
  });
  $('resource-search').oninput = () => {
    stock.ledger.scrollTop = 0;
    if (trade.select(matches())) $('purchase').onchange();
    else render();
  };
  $("utility-kind").onchange = refresh;
  function card(n) {
    const el = document.createElement("article");
    el.className = "network-node";
    const p = state().projects.find((p) => p.id === n.id);
    const heading = document.createElement("div");
    heading.className = "node-heading";
    const title = document.createElement("strong");
    title.textContent = label(n);
    if (p || n.id === 0) {
      const img = document.createElement("img");
      illustrate(img, p ? PROJECTS[p.key].asset : "produce-crates");
      heading.append(img);
    }
    if (n.id === -1) {
      const symbol = document.createElement("span");
      symbol.className = "node-symbol";
      symbol.textContent = "≈";
      symbol.setAttribute("aria-hidden", "true");
      heading.append(symbol);
    }
    heading.append(title);
    el.append(heading);
    const detail = document.createElement("div");
    detail.className = "node-detail";
    if (view === "power") {
      detail.textContent = !n.enabled
        ? "Switched off"
        : `${formatPower(n.generation || 0)} generated · ${formatPower(n.demand || 0)} requested${n.demand ? ` · ${n.power >= 0.99 ? "Supplied" : "Needs power"}` : ""}`;
      if (n.battery) {
        const line = document.createElement("p");
        line.textContent = `Battery ${outOf(n.charge, n.battery, 'kWh')}${n.enabled ? "" : " · Unavailable until switched on"}`;
        const meter = document.createElement("progress");
        meter.max = n.battery;
        meter.value = n.charge;
        detail.append(line, meter);
      }
    } else {
      if(n.kind==='water-pump' && seaIntake(n.x,n.z,state().landSeed)){
        const source=document.createElement('p');
        source.textContent=p?.desalination?'Sea intake · Filter fitted · Up to 24 L/h':
          'Sea intake · Select the pump to fit a seawater filter.';
        detail.append(source);
      }
      // The river is a place to fill buckets, not a tank with a level.
      for (const [i, k] of LIQUIDS.map(k => [liquidIndex(k), k]))
        if (n.capacity[i] && n.kind !== "river") {
          const line = document.createElement("div");
          line.className = `water-level ${k}`;
          if (i >= 2 && n.water[i] >= .9 * n.capacity[i]) line.classList.add('network-warning');
          line.textContent = `${{ fresh: n.kind==="wetland"?"Reclaimed for nearby crops":"Clean water", greywater: "Greywater", sewage: "Sewage" }[k]} · ${outOf(n.water[i], n.capacity[i], 'L')}`;
          const meter = document.createElement("progress");
          meter.max = n.capacity[i];
          meter.value = n.water[i];
          line.append(meter);
          detail.append(line);
        }
      if (!n.enabled) {
        const off = document.createElement("p");
        off.textContent = "Switched off";
        detail.append(off);
      }
    }
    if(view==='water' && n.kind==='calcadao'){
      const controls=document.createElement('section');
      controls.className='farm-readings';
      renderFarmWater(controls,state().infrastructure,n.id,text=>{notify(text);refresh();},state());
      for (const b of controls.querySelectorAll('button')) b.dataset.action = 'reserve-' + b.textContent;
      detail.append(controls);
    }
    el.append(detail);
    if (view === 'power') {
      const job = state().operations?.find(o => !o.done && !o.water && o.site === n.id);
      if (job) {
        const status = document.createElement('p');
        status.textContent = (PROCESSES[job.recipe]?.name || 'Job') + ' · ' + (n.enabled ? job.status || 'Queued' : 'Waiting for this building to be switched on');
        el.append(status);
      }
    }
    const inspectButton = document.createElement("button");
    inspectButton.textContent = "Find on map";
    inspectButton.dataset.action = 'find';
    inspectButton.onclick = () => {
      dialog.close();
      inspect(n.id);
    };
    heading.append(inspectButton);
    if (canSwitchBuilding(state().infrastructure, n)) {
      const actions = document.createElement('div');
      actions.className = 'node-actions';
      const toggle = document.createElement("button");
      toggle.textContent = n.enabled ? "Switch power off" : "Switch power on";
      toggle.onclick = () => {
        if (!switchBuilding(state().infrastructure,n.id)) return;
        notify(
          `${label(n)} ${n.enabled ? "switched on" : "switched off"}. Network supply updates when the village resumes.`,
        );
        refresh();
      };
      toggle.dataset.action = 'power';
      if (!n.enabled) toggle.className = 'primary-action';
      actions.append(toggle);
      el.append(actions);
    }
    // Tanks and crop sites can be topped up by hand; taps fed from them cannot.
    if(view==='water' && n.capacity[0] && ['camp','well','water-storage','garden','greenhouse','orchard','quintal','grove'].includes(n.kind)) {
      const actions=document.createElement('div');actions.className='node-actions';
      const waterJob=(state().operations||[]).find(o=>!o.done && o.water && o.site===n.id);
      const pending=!!waterJob,full=n.capacity[0]-n.water[0]<.1;
      const fetch=document.createElement('button');fetch.textContent='Carry river water';fetch.dataset.action='carry';
      disabledReason(fetch,pending ? "A water job is already queued here. Wait for it to finish." : "This tank is full. Use water or add storage first.");
      fetch.disabled=pending || full;
      if (state().hydrology?.river === 0) fetch.textContent = 'Queue pickup when the river flows';
      if (!fetch.disabled && n.maintainFresh !== undefined && waterReserve(state()).low) fetch.className='primary-action';
      fetch.onclick=()=>{notify(queueWater(state(),-1,n.id)||'Water collection queued for the next available resident.');refresh();};actions.append(fetch);
      if(n.maintainFresh!==undefined) {const maintain=document.createElement('button');maintain.dataset.action='maintain-water';maintain.textContent=n.maintainFresh?'Maintain drinking reserve: on':'Maintain drinking reserve: off';maintain.setAttribute('aria-pressed',String(!!n.maintainFresh));maintain.onclick=()=>{const e=setMaintenance(state(),n.id,'maintainFresh',!n.maintainFresh);if(e)notify(e);refresh();};actions.append(maintain);}
      const sources=nodeIndex(state().infrastructure).live.filter(a=>a.id!==n.id && ['groundwater-well','rain-barrel','water-pump'].includes(a.kind) && a.water[0]>=1);
      for(const source of sources){const carry=document.createElement('button');carry.dataset.action='source-'+source.id;carry.textContent=`Carry from ${label(source)}`;disabledReason(carry,pending ? "Wait for the current water job to finish." : "The receiving tank is full.");carry.disabled=pending||full;carry.onclick=()=>{notify(queueWater(state(),source.id,n.id)||'Water collection queued.');refresh();};actions.append(carry);}
      el.append(actions);
    }
    if(view==='water' && (n.capacity[2] || n.capacity[3]) && !['wetland','biodigester','banana_treatment'].includes(n.kind)) {
      const warnings = wasteWarnings(n);
      const status = document.createElement('p');
      status.textContent = warnings.join(' · ') || 'Residents can empty sealed tanks. Treatment buildings automate disposal.';
      if(n.id===0)status.textContent += ' The temporary camp latrine drains into this tank. Automatic service starts at 80% full when enabled.';
      if (warnings.length) status.className = 'network-warning';
      el.append(status);
      const sanitation=document.createElement('div');sanitation.className='node-actions';el.append(sanitation);
      const service=document.createElement('button');service.dataset.action='service';service.textContent='Service waste tanks';
      const reason=sanitationBlocker(state(),n.id);
      disabledReason(service,reason);
      service.disabled=!!reason;
      service.onclick=()=>{notify(queueSanitation(state(),n.id)||'Queued. A resident will bury the waste in a covered pit away from water.');refresh();};sanitation.append(service);
      const auto=document.createElement('button');auto.dataset.action='maintain-sanitation';auto.textContent=n.maintainSanitation?'Maintain sanitation: on':'Maintain sanitation: off';auto.setAttribute('aria-pressed',String(!!n.maintainSanitation));auto.onclick=()=>{const e=setMaintenance(state(),n.id,'maintainSanitation',!n.maintainSanitation);if(e)notify(e);refresh();};sanitation.append(auto);
      if (warnings.length) {
        if (!service.disabled) service.className = 'primary-action';
        detail.after(status, sanitation);
      }
    }
    if(view==='water'){
      for(const job of state().operations || []){
        if(job.done || !job.water || job.site!==n.id)continue;
        const status=document.createElement('p'),worker=state().people.find(r=>r.operation===job.id);
        const duration=job.water.service?emptyingWork(n):0;
        status.textContent=`${worker?worker.name:'Awaiting a rested resident'} · ${job.status||'Queued'}${job.water.amount?` · ${amount(job.water.amount)} L carried`:''}${duration?` · ${Math.min(100,Math.round(job.work/duration*100))}%`:''}`;
        el.append(status);
      }
    }
    const planning = document.createElement('div');
    planning.className = 'utility-planning';
    renderUtilityPlanning(planning, state(), n.id, text => { notify(text); refresh(); }, [view === 'power' ? 'power' : 'pipe']);
    if (!planning.hidden) el.append(planning);
    if (n.kind === 'river') detail.textContent = 'Choose a receiving tank to have a resident carry river water there.';
    return el;
  }
  function render() {
    if (!dialog.open) return;
    const s = state();
    dialog.dataset.screen = view;
    $("management-title").textContent = SCREENS[view].title;
    $("management-title").dataset.hint = view;
    $("management-intro").textContent = SCREENS[view].intro;
    if(['food','directory','finances'].includes(view)){
      const outlook=document.createElement('button');
      outlook.type='button';outlook.id='view-outlook';outlook.textContent='Seven-day outlook';
      outlook.onclick=()=>open('overview',{section:'week'});
      $('management-intro').append(' ',outlook);
    }
    document.querySelectorAll(".management-tabs [data-manage]").forEach((b) => {
      b.classList.toggle("active", b.dataset.manage === view);
      b.setAttribute("aria-pressed", String(b.dataset.manage === view));
    });
    const villageScreen = view === 'overview' || view === 'directory';
    $('village-screen').hidden = !villageScreen;
    $('management-stats').hidden = villageScreen;
    $("grid-power-panel").hidden = view !== "power";
    if (view === "power") {
      const grid = s.infrastructure.grid;
      const free = s.mode === "sandbox";
      const status = !grid.enabled ? "Off-grid" : gridDown(s) ? "Power cut, " + outageText(s) : !free && spendableMoney(s) <= 0 ? "No funds for grid power" : "Grid backup connected";
      const paid = grid.spent + (s.finances?.fractions?.electricity || 0) / 100;
      $("grid-power-status").textContent = `${status} · ${formatPower(grid.importing)} imported now · ${amount(grid.imported)} kWh total` +
        (free ? "" : ` · ${brl(Math.max(0, paid))} paid`);
      const {capacity, tariff, minimumKwh, cycleDays} = GRID_POWER;
      const bill = gridBill(grid);
      $("grid-tariff-description").textContent = free ? `Up to ${capacity} kW. Grid power is free in Sandbox.` :
        `Up to ${capacity} kW at ${brl(tariff)}/kWh. Imports count toward a ${brl(tariff * minimumKwh)} minimum every ${cycleDays} days, prorated for time connected. ` +
        `Top-up so far ${brl(bill.topUp)} · billed in ${bill.daysLeft} ${bill.daysLeft === 1 ? "day" : "days"}.` +
        (bill.unpaid >= .005 ? ` ${brl(bill.unpaid)} overdue. Paid automatically when funds are available.` : "");
      $("toggle-grid-power").textContent = grid.enabled ? "Disconnect grid power" : "Connect grid power";
      $("toggle-grid-power").setAttribute("aria-pressed", String(grid.enabled));
      renderPowerPlan($("power-plan"), s, batteryReserve(s), text => { notify(text); refresh(); });
    }
    const inventoryView = view === 'resources' || view === 'items' || view === 'food';
    const groups = inventoryView ? matches() : [];
    // Selling or reserving stock can change membership of the active filter.
    // Requote before showing the next item, even if the search hasn't changed.
    if (inventoryView && trade.select(groups)) return refresh();
    $('production-heading').textContent = view === 'items' ? 'Craft items' : view==='food'?'Kitchens & food preservation':'Making things together';
    setSearchHint($('resource-search'),view==='items'?'Find an item…':view==='food'?'Food or kitchen…':'Resource or producer…');
    $('resource-search').setAttribute('aria-label', view === 'items' ? 'Find an item' : 'Find a resource');
    document.querySelector('label[for="purchase"]').textContent = view === 'items' ? 'Town store · equipment' : view === 'food' ? 'Town store · food' : 'Town store · resources';
    $("resource-screen").hidden = !inventoryView;
    if (inventoryView) trade.render();
    $("network-screen").hidden = view !== "power" && view !== "water";
    $("finance-screen").hidden = view !== "finances";
    $('journal-screen').hidden=view!=='journal';
    if(view!=='journal')delete $('journal-screen').dataset.slot;
    $("neighbours-screen").hidden = view !== "neighbours";
    if (view === "neighbours") renderNeighbours(s, $("neighbours-screen"), PROJECTS, {notify, refresh, say, open, ready: p => p.delivered >= requiredLoads(p)});
    $('crafting-screen').hidden = view !== 'crafting';
    if(view==='crafting')renderCrafting(s,$('crafting-screen'),notify,refresh,open,planBuilding,persist);
    $("utility-panel").hidden = true;
    $("pantry-panel").parentElement.hidden = !inventoryView;
    if (villageScreen) {
      renderVillageScreen(view, directoryOptions);
      directoryOptions = undefined;
      return;
    }
    const nodes = nodeIndex(s.infrastructure).live;
    $("haul-water").hidden = true;
    $("connect-utility").hidden = true;
    for (const id of ["utility-from", "utility-to", "utility-kind"]) {
      $(id).hidden = true;
      document.querySelector(`label[for="${id}"]`).hidden = true;
    }
    $("connection-title").textContent =
      view === "power" ? "Automatic power network" : "Automatic water network";
    $("connection-hint").textContent =
      view === "power"
        ? "Completed buildings within 30 m of the network connect automatically, and pass power along. Farther ones need a cable or their own generation. Generation and battery capacity still determine whether the village has enough power."
        : "Completed buildings within 60 m of each other share pipes to compatible sources and treatment. Farther ones need a pipe, their own tank or someone to carry water. Place a water pump by a river or well for automatic supply; cisterns store it and collect rain. Greywater and sewage stay separate.";
    if(view==='water' && s.worldSettings?.coast==='ocean'){
      const liters=amount(s.infrastructure.account.desalinated);
      $('connection-hint').textContent+=` Seawater filters have supplied ${liters} L of fresh water. Select a pump on the coastal strip to fit a filter.`;
    }
    $("network-title").textContent =
      view === "power"
        ? "Generation, storage & demand"
        : "Sources, tanks & treatment";
    const forecast = view === 'food' ? pantryForecast(s, undefined, plannedFood(s, PROJECTS, PROCESSES)) : null;
    let stats;
    if(view==='journal')stats=showJournal($('journal-screen'),s,{
      locate:(visit,live)=>{dialog.close();watchWildlife(visit,live);},
      answered:answerFieldQuestion,replant:replanting,
    });
    else if (view === "neighbours") stats = neighbourStats(s);
    else if(view === "finances") {
      stats=renderFinances(s,$("finance-screen"),{
        open,refresh,persist,notify,
        resident:s.people.find(person=>person.id===dayShiftResidentId)||s.people[0],
        choose:id=>{dayShiftResidentId=id; render();},
        inspect:id=>{dialog.close(); inspect(id);},
      });
    }
    else if (view === 'crafting')
      stats=[['Craft jobs',craftEntries(s, 'jobs').length],['Residents',s.people.length]];
    else if (view === 'items')
      stats = [
        ['Savings', s.mode==='sandbox'?'Unlimited':brl(s.money)],
        ['Items owned', [...EQUIPMENT_IDS].reduce((total, id) => total + materialCount(s, id), 0)],
        ['Crafting jobs', `${craftEntries(s, 'jobs').length} queued`],
      ];
    else if(view==='food'){
      const f=forecast,c=coolingStatus(s);
      stats=[['Ready food',`${amount(f.portions)} portions`],['Rough supply',s.mode==='sandbox'?'Unlimited':`${amount(s.people.length?f.portions/platesADay(s):0)} days`],['At risk of spoilage',s.mode==='sandbox'?'Inactive':`${amount(f.atRisk)} portions`],['Powered cold storage',`${c.capacity} L`]];
    }
    else if (inventoryView)
      stats = [
        ["Savings", s.mode==='sandbox'?'Unlimited':brl(s.money)],
        [
          "Storage used",
          s.mode === 'sandbox' ? 'Unlimited' : outOf(Math.round(storedMaterials(s)), storageCapacity(s), 'spaces'),
        ],
        [
          "Resident jobs",
          `${(s.operations || []).filter((o) => !o.done).length} queued`,
        ],
      ];
    else if (view === 'power') {
      const {grid, account} = s.infrastructure;
      const battery = batteryReserve(s, nodes);
      const sum = key => nodes.reduce((v, n) => v + (n.enabled ? n[key] || 0 : 0), 0);
      stats = [
        ['Local generation', formatPower(sum('generation')),amount(account.generated)+' kWh generated · '+amount(account.curtailed)+' kWh curtailed since arrival'],
        ['Demand', formatPower(sum('demand')),amount(Math.max(0,account.consumed-grid.imported))+' of '+amount(account.consumed)+' kWh served locally since arrival'],
        ['Usable battery', outOf(battery.available, battery.capacity, 'kWh'),
          battery.disconnected ? `${amount(battery.disconnected)} kWh switched off` : ''],
        ['Local share since arrival', account.consumed > 0
          ? `${Math.max(0, 100 * (1 - grid.imported / account.consumed)).toFixed(0)}%` : 'No usage yet'],
        ['Undersupplied', nodes.filter(n => n.enabled && n.demand > 0 && (n.power || 0) < .99).length],
      ];
    } else {
      const needs = basicNeeds(s);
      const water = needs.find(row => row.id === 'water');
      const reserve = waterReserve(s, nodes);
      if (reserve.low || reserve.thirsty.length) {
        const {thirsty} = reserve;
        const who = thirsty.length === 1 ? thirsty[0].name + ' is thirsty. ' :
          thirsty.length > 1 ? thirsty.length + ' residents are thirsty. ' : '';
        const advice = reserve.low
          ? 'Carry water to camp or a cistern. Only switched-on sites with at least 0.5 L count toward drinking reserves.'
          : 'Check that residents can reach a stocked site. Livestock tanks are reserved for animals.';
        $('management-intro').textContent = who + advice;
      }
      const sanitation = needs.find(row => row.id === 'sanitation');
      const total = i => amount(nodes.reduce((v, n) => v + n.water[i], 0)) + ' L';
      stats = [
        ['Drinking water', amount(reserve.litres) + ' L', water.summary],
        ['All clean water', total(0)],
        ['Greywater', total(2)],
        ['Sewage', total(3)],
        ['Toilets & washing', sanitation.summary, sanitation.facilities],
      ];
    }
    $("management-stats").innerHTML = stats
      .map(
        ([name, value, note]) =>
          `<div><small>${name}</small><strong>${value}</strong>${note ? `<span>${note}</span>` : ''}</div>`,
      )
      .join("");
    if (inventoryView) {
      const active = document.activeElement;
      const action = active.dataset.action;
      const site = active.closest('.production-site')?.dataset.productionId;
      const search = searchText(), committed = committedMaterials(s);
      $("resource-grid").replaceChildren();
      $("local-production").hidden=view!=="resources"||!!search||!!stock.filter.value;
      if(!$("local-production").hidden)localPanel(s,$("local-production"),refresh);
      $("source-guide").hidden=view!=="resources"||!!search||!!stock.filter.value;
      if(!$("source-guide").hidden)renderSources($("source-guide"),s,PROCESSES);
      if (view === 'resources' && !search && !stock.filter.value) {
        if (s.mode !== 'sandbox') $('resource-grid').append(purchaseDefaults(s, refresh));
        $("resource-grid").append(storagePanel(s,PROJECTS,MATERIALS,id=>{dialog.close();inspect(id);},storesOpen,value=>storesOpen=value,storageCapacity(s)));
        const resourceMaterials = Object.fromEntries(Object.entries(MATERIALS).filter(([id]) => !EQUIPMENT_IDS.has(id)));
        economyControls($("resource-grid"),s,resourceMaterials,PROCESSES,materialCount,refresh);
      }
      if(view==='food' && !search && !stock.filter.value){
        foodControls($('resource-grid'),s,PROJECTS,PROCESSES,MATERIALS,refresh,forecast,notify);
        const purchaseSettings=document.createElement('details');
        purchaseSettings.className='purchase-settings';purchaseSettings.open=purchaseSettingsOpen;
        purchaseSettings.ontoggle=()=>{if (purchaseSettings.isConnected) purchaseSettingsOpen=purchaseSettings.open;};
        const settingsTitle=document.createElement('summary');settingsTitle.textContent='Food reserves & delivery';
        const settingsBody=document.createElement('div');settingsBody.className='purchase-settings-body';
        purchaseSettings.append(settingsTitle,settingsBody);$('resource-grid').append(purchaseSettings);
        const reserve=document.createElement('button');
        reserve.dataset.action='food-purchases';reserve.textContent=`Automatic food purchases: ${s.emergencyFood===false?'off':'on'}`;
        reserve.title='Maintain the chosen food reserve with affordable ingredient purchases, within the daily food budget. Growing crops cannot replace food needed today.';
        reserve.setAttribute('aria-pressed',String(s.emergencyFood!==false));
        reserve.onclick=()=>{const e=setFoodPlan(s,'emergencyFood',s.emergencyFood===false);if(e)notify(e);refresh();};
        settingsBody.append(reserve);
        for(const [key,label,value,max,step] of [['foodReserveDays','Food reserve in days',1.5,7,.5],['foodPurchaseBudget','Daily food purchase budget including transport (R$)',foodPurchaseLimit(s,MATERIALS.food),100000,1]]){
         const field=document.createElement('label');field.textContent=label;const input=document.createElement('input');input.type='number';input.min=0;input.max=max;input.step=step;input.value=s[key]??value;input.setAttribute('aria-label',label);input.onchange=()=>{const e=setFoodPlan(s,key,Math.max(0,Math.min(max,Number(input.value)||0)),value);if(e)notify(e);refresh();};field.append(input);settingsBody.append(field);
        }
        const pantry=document.createElement('p');pantry.className='food-forecast';pantry.setAttribute('role','status');pantry.textContent=foodPlanText(s,forecast);settingsBody.append(pantry);
        const waste=document.createElement('p');waste.textContent=s.mode==='sandbox'?'Food does not spoil in sandbox.':forecast.atRisk>0?`About ${amount(forecast.atRisk)} portions may spoil during this reserve period. Cook short-lived ingredients, dry provisions for later, or lower production targets.`:'No stored portions are forecast to spoil during this reserve period.';settingsBody.append(waste);
        const packCost=MATERIALS.food.price+transportCost(s);
        const reserveNote=document.createElement('p');
        reserveNote.textContent=`One order covers ${MATERIALS.food.quantity} portions for ${brl(packCost)} including a dedicated ${s.deliveryOnly?'delivery':'trip'}. Below two meals per person, the grocer can split the order for ${brl(MATERIALS.food.price/2+transportCost(s))} if cash or the budget runs short.`;
        if(s.emergencyFood!==false && foodPurchaseLimit(s,MATERIALS.food)<MATERIALS.food.price/2+transportCost(s))reserveNote.textContent+=' Your daily limit is too low for a dedicated order.';
        settingsBody.append(reserveNote);
      }
      for (const group of groups) {
        const heading = document.createElement("h4");
        heading.className = "resource-group-title";
        heading.textContent = group.name;
        if (view !== 'items') $("resource-grid").append(heading);
        for (const id of group.ids) {
          const item = MATERIALS[id];
          const b = document.createElement("button");
          b.className = "stock-card";
          b.dataset.action = 'stock-' + id;
          if (item.quantity) b.setAttribute('aria-pressed',String($('purchase').value === id));
          b.title=(item.description ? item.description+' ' : '')+materialUnitText(id)+" "+marketTerms(id,item)+(item.quantity?` Available from the supplier today: ${quantityText(id,supplierAvailable(s,id,MATERIALS))}.`:"");
          const status = shelfStock(s, id, materialCount);
          const price = !item.quantity ? 'Find local producers →' : item.quantity === 1
            ? brl(item.price) + ' each' : `${brl(item.price)} for ${quantityText(id,item.quantity)}`;
          b.innerHTML = `${stockIcon(id)}<span class="stock-name">${item.name.charAt(0).toUpperCase() + item.name.slice(1)}</span><strong>${quantityText(id,status.available)}<small>available</small></strong><small class="stock-detail">${price}</small>`;
          const details = [];
          if (committed[id]) details.push(quantityText(id,committed[id]) + ' committed');
          if (status.borrowers?.length) details.push('In use by ' + status.borrowers.join(', '));
          if (status.broken) details.push(status.broken + ' need repair');
          if (status.repairing) details.push(status.repairing + ' being repaired');
          if (status.wear) details.push(`Wear · ${Math.round(status.wear / EQUIPMENT_LIFE * 100)}% of one tool`);
          if (details.length) {
            const detail = document.createElement('small');
            detail.className = 'equipment-status';
            detail.classList.toggle('repair-needed', !!status.broken);
            detail.textContent = details.join(' · ');
            b.append(detail);
          }
          illustrateResources(b);
          b.onclick = () => {
            if (!item.quantity) return stock.showProducers(item.name);
            $("purchase").value = id;
            refresh();
          };
          $("resource-grid").append(b);
        }
      }
      if (!groups.length) {
        const empty = document.createElement('p');
        empty.className = 'stock-empty';
        empty.textContent = 'No stock matches. Try another name or clear the filters.';
        $('resource-grid').append(empty);
      }
      const showProduction = view !== 'items' && !stock.filter.value;
      $('production-heading').hidden = $('production-sites').hidden = !showProduction;
      $('production-sites').replaceChildren();
      if (showProduction) renderProduction(s, search);
      stock.render(view, groups, search);
      if (active && !active.isConnected) {
        const scope = site ? dialog.querySelector(`[data-production-id="${site}"]`) : $('resource-screen');
        const focus = action ? scope?.querySelector(`[data-action="${action}"]`)
          : active.id ? $(active.id) : [...(scope?.querySelectorAll('[aria-label]') || [])]
            .find(el => el.getAttribute('aria-label') === active.getAttribute('aria-label'));
        (focus?.disabled && site ? scope.querySelector('select') : focus)?.focus({preventScroll:true});
      }
    } else if (view === 'water' || view === 'power') {
      network.render(s, view, trends());
    }
  }
  function renderProduction(s, search) {
      const account=productionSummary(s,PROCESSES),accountNote=document.createElement('p');
      accountNote.textContent=s.mode==='sandbox'?'Processing records are disabled in sandbox. Recipe estimates below show the normal production balance.':`Processing record: ${account.batches} batches · approximately ${amount(account.inputKg)} kg input, ${amount(account.outputKg)} kg usable output and ${amount(account.lossKg)} kg process losses. Includes process water and local material preparation. Excludes farming, livestock and building assembly. Output may still be in transit. Earlier batches are not reconstructed.`;
      const notes = document.createElement('details'), title = document.createElement('summary');
      title.textContent = 'Processing record & food storage';
      const freshnessNote=document.createElement('p');freshnessNote.textContent=[foodStorageText(s),coolingText(s),foodSafeText(s)].filter(Boolean).join(' ');
      notes.append(title, accountNote, freshnessNote);
      $('production-sites').append(notes);
      for (const p of s.projects) {
        if(view==='food'&&p.key!=='solar-dryer'&&!KITCHEN_KINDS.includes(PROJECTS[p.key].kind))continue;
        if(PROJECTS[p.key].kind==='wild-tree')continue;
        if(p.cultivation){
          if(p.work<PROJECTS[p.key].work)continue;
          const beds=p.cultivation.beds,name=projectLabel(p,PROJECTS);
          if(search&&!`${name} ${beds.map(b=>b.crop).join(' ')}`.toLowerCase().includes(search))continue;
          const card=document.createElement('article');card.className='production-site';card.dataset.cultivationSite=p.id;
          const img=document.createElement('img');illustrate(img,PROJECTS[p.key].asset);
          const title=document.createElement('strong');title.textContent=name;
          const detail=document.createElement('p');detail.textContent=`${counted(beds.length,'bed')} · ${beds.filter(b=>b.stage==='harvestable'&&!harvestExpired(b,s.time)).length} ready to harvest · ${beds.filter(restingBed).length} resting · ${(s.operations||[]).filter(o=>o.site===p.id&&!o.done).length} jobs pending. Choose crops, rotations and irrigation for one bed or the whole site.`;
          const manage=document.createElement('button');manage.textContent='Manage cultivation beds';manage.onclick=()=>{dialog.close();inspect(p.id);};
          card.append(img,title,detail,manage);$('production-sites').append(card);continue;
        }
        const recipes = Object.entries(PROCESSES).filter(
          ([id, d]) => !d.craft && !d.muck && d.kind === PROJECTS[p.key].kind &&
            (id!=='desalination'||seaIntake(p.x,p.z,s.landSeed)) && !d.equipmentRepair && !Object.keys(d.output).some(id => EQUIPMENT_IDS.has(id)),
        );
        if (!recipes.length || p.work < PROJECTS[p.key].work) continue;
        const searchTerms = [PROJECTS[p.key].name, ...recipes.flatMap(([, recipe]) => [
          recipe.name, ...Object.keys(recipe.output).map((id) => MATERIALS[id].name),
        ])];
        if (search && !searchTerms.some((text) => text.toLowerCase().includes(search))) continue;
        const el = document.createElement("article");
        el.className = "production-site";
        el.dataset.productionId = p.id;
        const img = document.createElement("img");
        illustrate(img, PROJECTS[p.key].asset);
        const name = document.createElement("strong");
        name.textContent = projectLabel(p,PROJECTS,s);
        if(Object.values(CROP_CARE).some(c=>c.kind===PROJECTS[p.key].kind)){
          const irrigationLabel=document.createElement('label');irrigationLabel.textContent='Crop irrigation ';
          const irrigation=document.createElement('select');irrigation.setAttribute('aria-label',`Irrigation for ${projectLabel(p,PROJECTS)}`);
          for(const [value,text] of Object.entries(IRRIGATION_POLICIES)){const option=document.createElement('option');option.value=value;option.textContent=text;irrigation.append(option);}
          irrigation.value=p.irrigationPolicy||'balanced';irrigation.onchange=()=>{const pending=setWaterPlan(s,p.id,irrigation.value);if(pending)notify(pending);refresh();};irrigationLabel.append(irrigation);el.append(irrigationLabel);
          const hint=document.createElement('p');hint.textContent='Change during growth: conserving saves stored water but leaves less drought buffer. Rain-fed crops rely on rain; dry soil slows or stops growth. Residents still handle harvesting.';el.append(hint);
        }
        if(p.soilFertility!==undefined){const soil=document.createElement("p");soil.textContent=`Soil fertility: ${Math.round(p.soilFertility*100)}%. Residents apply stored compost below 70%; each application restores 30 percentage points. ${s.upkeep?.jobs.find(j=>j.target===p.id&&j.soil)?.status||""}`;el.append(soil);}
        if(p.animalHealth!==undefined){const care=document.createElement("p");care.textContent=animalCareText(p);el.append(care);}
        const kind=PROJECTS[p.key].kind;
        if(activePen(s,p,kind)){
          const summary=document.createElement('p'),manage=document.createElement('button');
          const ration=rationFor(p,kind),pasture=kind==='goat_pasture'&&pastureStatus(s,p);
          summary.textContent=(pasture?(pasture.grazing?'Grazing':'Pasture resting')+' · '+amount(pasture.grassKg)+' kg grass · ':'')+
            amount(p.animalCare?.manureKg)+' kg manure. Up to '+ration.dailyOutput+(pasture?' L of milk':' eggs')+' per day with full care.';
          manage.textContent='Manage animal care';
          manage.onclick=()=>{dialog.close();inspect(p.id);};
          el.dataset.pen=p.id;
          el.prepend(img,name);el.append(summary,manage);
          $('production-sites').append(el);
          continue;
        }
        const choice = document.createElement("select");
        choice.setAttribute("aria-label", `Work at ${name.textContent}`);
        for (const [id, d] of recipes) choice.add(new Option(d.name, id));
        const op = (s.operations || []).find((o) => o.site === p.id && !o.done && !o.water);
        const remembered = recipeChoices.get(`${view}:${p.id}`);
        choice.value = recipes.some(([id]) => id === remembered) ? remembered : recipes[0][0];
        if(op && (p.key==='fishing-pier' || kind==='solar-dryer')){
          choice.value=op.recipe;
          choice.disabled=true;
        }
        const activity = productionActivity(s, p, PROCESSES);
        const status = document.createElement("p");
        status.textContent =
          (p.readyAt>s.time ? `Growing: ${Math.ceil((p.readyAt-s.time)*.45)} game minutes remaining · faster at higher speed` : op ? op.status || "Resident job queued" : p.productionStatus) ||
          (p.readyAt > s.time
            ? "Growing before the next harvest"
            : "Ready for a job");
        if(op && op.phase!=='growing' && !s.people.some(r=>r.operation===op.id && !r.needTask && !r.tentPhase))status.textContent=`${op.status?.startsWith('Waiting')?op.status:'Waiting for an available resident'} · residents may be resting or doing higher-priority work`;
        const idleKitchen = view==='food' && KITCHEN_KINDS.includes(kind) && !op;
        if (idleKitchen) {
          const plan = kitchenPlan(s,p,PROCESSES,{blocker:productionBlocker,stored:committedStorage,capacity:storageCapacity},kind);
          // A shortage from the last candidate is not a requirement for every batch.
          const summary = plan.reason.startsWith('Missing ') ? 'No batch ready with current supplies.' : plan.reason;
          status.textContent = 'Automatic cooking · ' + summary;
        }
        if (activity) status.textContent = activity.detail;
        else if(p.key==='fishing-pier')status.textContent=fishSummary(s);
        else if(gatheringStatus(s,p))status.textContent=gatheringStatus(s,p);
        if (op?.status?.startsWith('Waiting for ') || op?.status?.startsWith('Greywater tank') || op?.status === 'Storage full') status.textContent = op.status;
        const node = s.infrastructure.nodes[p.id];
        const availability = operationalStatus(p,node,null);
        if (availability !== 'Ready to use') status.textContent = `${availability}${activity ? ' · ' + activity.detail : ''}`;
        if (node?.enabled && node.demand > 0 && node.power < .99 && !op)
          status.textContent += ' · Queuing reserves supplies now. Work waits for power.';
        const start = document.createElement("button");
        start.dataset.action = 'production';
        start.onclick = () => {
          notify(runProductionAction(s, p.id, choice.value));
          refresh();
        };
        const locate=document.createElement('button');locate.textContent=`Find on map · ${Math.round(Math.hypot(p.x-s.stock.x,p.z-s.stock.z))} cells from receiving`;locate.onclick=()=>{dialog.close();inspect(p.id);};
        const recipeInfo=document.createElement('p');
        const manual = idleKitchen ? document.createElement('p') : null;
        if (manual) manual.setAttribute('role','status');
        const describe=()=>{
          const r=PROCESSES[choice.value], action=productionAction(s,p.id,choice.value);
          if (manual) {
            manual.hidden = !!action.switchOn;
            manual.textContent = 'Manual batch · ' + (action.reason || 'Ready to queue');
          }
          start.disabled=action.disabled;
          disabledReason(start,action.reason);
          start.textContent=action.label||activity?.label||(
            choice.value==='desalination'?(p.desalination?'Filter installed':'Fit seawater filter'):
            choice.value==='cold_storage'?(p.coldStorage?'Cold storage installed':'Install cold storage'):
            p.key==='fishing-pier'?fishingAction(choice.value,s.time):
            p.key==='wild-shellfish'?(tideAt(s.time).low?'Gather shellfish':'Queue for low tide'):
            r.gathering?'Gather resources':'Start batch');
          recipeInfo.textContent=`${Object.entries(r.input).map(([id,n])=>`${quantityText(id,n)} ${MATERIALS[id].name}`).join(' + ')||'No material input'} → ${Object.entries(r.output).map(([id,n])=>`${quantityText(id,n)} ${MATERIALS[id].name}`).join(', ')||(r.equipmentRepair?'Restore one tool worth of condition':'Building upgrade')}${r.water?` · ${r.water} L water`:''} · ${Math.ceil(r.work*.45)} game minutes of resident work${recipeLossText(choice.value,r)}${biologyText(choice.value,s)}${['vegetables','greenhouse'].includes(choice.value)&&!p.starterSeedlingsUsed&&!p.harvestCount?' · First planting seeds included in the building bill.':''}${choice.value==='desalination'?' · Up to 24 L/h of fresh water at 0.18 kW.':choice.value==='cold_storage'?' · 80 L of food, 0.08 kW average cooling load; ages food at one-quarter speed while powered.':''}${r.preservedDays?` · Dried provisions keep for ${r.preservedDays.meals} game days from completion; extra ingredients and work are required.`:''}`;};
        choice.onchange=()=>{recipeChoices.set(`${view}:${p.id}`,choice.value);describe();};describe();
        el.prepend(img,name);el.append(locate,status,choice,recipeInfo);
        if (manual) el.append(manual);
        el.append(start);
        if (activity) { const bar=document.createElement('progress');bar.max=1;bar.value=activity.progress;bar.setAttribute('aria-label', `Production at ${name.textContent}`);el.append(bar); }
        if (kind === 'home' && node?.enabled !== false) {
          const action = upgradeAction(p,s.operations||[]);
          start.disabled ||= action.disabled || !!op;
          start.textContent = action.label;
        }
        if(p.coldStorage){const cooling=document.createElement('button');cooling.dataset.action='cooling';cooling.textContent=p.coolingEnabled===false?'Cold storage: off':'Cold storage: on';cooling.setAttribute('aria-pressed',String(p.coolingEnabled!==false));cooling.onclick=()=>{p.coolingEnabled=p.coolingEnabled===false;refresh();};el.append(cooling);}
        $("production-sites").append(el);
      }
      const hasSites = !!$('production-sites').querySelector('.production-site');
      if (!hasSites) {
        const empty = document.createElement('p');
        empty.className = 'stock-empty';
        empty.textContent = search ? 'No completed production sites match this search.'
          : view === 'food' ? 'Build a kitchen or solar dryer to prepare meals and preserve harvests.'
          : 'No completed production sites yet. Search for a resource to find buildings that can make it.';
        $("production-sites").prepend(empty);
      }
      if (search) {
        const producers = Object.entries(PROJECTS).filter(([key,d]) => isBuildOption(key, d) &&
          (view !== 'food' || key === 'solar-dryer' || KITCHEN_KINDS.includes(d.kind)) &&
          (!['water-pump','fishing-pier'].includes(key)||s.worldSettings?.coast==='ocean') &&
          Object.values(PROCESSES).some(recipe => recipe.kind === d.kind) &&
          productionSearchText(d, PROCESSES, MATERIALS).includes(search));
        if (!hasSites && !producers.length && !$('resource-grid').querySelector('.stock-card')) {
          $('production-heading').hidden = $('production-sites').hidden = true;
          $('resource-grid').querySelector('.stock-empty').textContent = 'No stock or producers match. Try another name or clear the filters.';
        }
        for (const [key, definition] of producers) {
          const button = document.createElement('button');
          button.textContent = `Build producer · ${definition.name}`;
          button.disabled = s.mode !== 'sandbox' && !definition.repeatable && s.projects.some(p => p.key === key);
          button.onclick = () => planBuilding(key);
          $("production-sites").append(button);
        }
      }
  }
  return {
    open,
    render,
    get view() {
      return view;
    },
    get resumePaused() { return wasPaused; },
    get isOpen() {
      return dialog.open;
    },
  };
}
