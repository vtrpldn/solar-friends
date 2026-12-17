import {renderSources} from "./sources-ui.js";
import {industryPanel} from "./industry-ui.js";
import {fishSummary,fishingAction} from './marine.js';
import {seaIntake,tideAt} from './coast-layout.js';
import {storagePanel} from './storage-ui.js';
import {projectLabel} from './project-names.js';
import { brl } from "./money.js";
import { isBuildOption } from "./build-categories.js";
import {networkBrowser} from './almanac-network.js';
import {nodeIndex} from './wild-land.js';
import {stockMatches, tradePane, purchaseDefaults} from './almanac-trade.js';
import {basicNeeds,batteryReserve,waterReserve,formatPower} from './basic-needs.js';
import {animalCareText, ANIMAL_RATIONS, pastureStatus} from './animal-care.js';
import {activePen} from './husbandry-ui.js';
import {harvestExpired,restingBed} from './cultivation.js';
import {foodControls, foodPlanText, productionAction, runProductionAction} from './food-controls.js';
import {kitchenPlan,KITCHEN_KINDS} from './food-policy.js';
import {coolingStatus} from './cold-storage.js';
import {pantryForecast} from './food-planning.js';
import {gatheringStatus} from './gathering.js';
import {STARTING_ENDOWMENT} from './economy-reference.js';
import {supplierAvailable} from './supplier-stock.js';
import {materialLedger,materialReconciliation} from './material-ledger.js';
import {marketTerms} from './local-market.js';
import {inventoryOwnership} from './economy-inventory.js';
import {upkeep,upkeepText,serviceParts,carsSheltered} from "./asset-upkeep.js";
import {biologyText,CROP_CARE,IRRIGATION_POLICIES} from "./biological-production.js";
import {materialUnitText,quantityText,physicalUnit} from "./material-measures.js";
import {tripEstimateText,GRID_TARIFF,ECONOMY_REFERENCE} from "./economy-reference.js";
import {coolingText} from './cold-storage.js';
import {foodSafeText} from './camp-buildings.js';
import {foodStorageText} from './food-storage.js';
import {recipeLossText,productionSummary} from './production-accounting.js';
import {transportCost} from './physical-trade.js';
import {wasteWarnings, operationalStatus} from './session-ui.js';
import {upgradeAction, productionSearchText, productionActivity} from './project-ui.js';
import {economyControls} from './economy-controls.js';
import {financeSummary,financeTime,financeForecast} from './finances.js';
import {dayShiftControls} from './day-shift-ui.js';
import { productionBlocker } from './simulation.js';
import { disabledReason } from './disabled-info.js';
import { renderCrafting } from './crafting-ui.js';
import { equipmentSummary } from './equipment.js';
import { ITEMS } from './items.js';
import { EQUIPMENT_IDS } from "./resource-groups.js";
import { resourceIcon, illustrateResources } from "./resource-icons.js";
import {
  MATERIALS,
  PROJECTS,
  PROCESSES,
  materialCount, committedMaterials,
  storedMaterials,
  storageCapacity,
  queueWater, queueSanitation, say, requiredLoads,
} from "./simulation.js";
import {renderFarmWater} from './quintal-ui.js';
import { LIQUIDS, liquidIndex, canSwitchBuilding, switchBuilding } from "./infrastructure.js";
import { illustrate } from "./ui-art.js";
import { renderNeighbours, neighbourStats } from "./village-life-ui.js";
const $ = (id) => document.getElementById(id);
// Every management screen. Adding one also needs a data-manage button in both rows of index.html,
// a keyboard binding in keyboard-shortcuts.js and a branch in render(); verify-v02-screens.mjs checks they agree.
export const SCREENS = {
  overview: {title: "Village overview", intro: "A look at the essentials, current risks and what to do next."},
  directory: {title: "Building directory", intro: "Find a building, compare its supplies and services, or visit it on the map."},
  finances: {title: "Finances", intro: "See what comes in, what goes out, and what keeps the village running. Click Savings at any time to return here."},
  neighbours: {title: "Neighbours", intro: "Work, teach and celebrate with the people who live around you."},
  food: {title: "Food", intro: "Feed the village today, keep a reserve for tomorrow, and make the most of every harvest."},
  resources: {title: "Resources", intro: "Keep the essentials close, turn local materials into something useful, and plan the next trip to town."},
  items: {title: "Items & equipment", intro: "Keep track of shared equipment and buy items from town. Open Crafting for resident-made items and repairs."},
  crafting: {title: "Crafting & repairs", intro: "Make useful things, care for shared tools, and follow work around the village."},
  water: {title: "Water & sanitation", intro: "Drinking reserves exclude livestock tanks, switched-off sites and amounts below 0.5 L. Residents need a path to the water."},
  power: {title: "Power", intro: "Local generation and batteries supply buildings first. Batteries store 90% of the energy used to charge them."},
};
export function createManagement({
  build,
  beforeOpen = () => {},
  state,
  trends = () => null,
  renderVillageScreen,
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
    grid.enabled = !grid.enabled;
    if (!grid.enabled) grid.importing = 0;
    notify(grid.enabled ? "Grid backup connected. You pay only for imported electricity." : "Grid disconnected. The village now relies on its own power.");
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
  const trade = tradePane(MATERIALS, state, refresh);
  const searchText = () => $('resource-search').value.trim().toLowerCase();
  const matches = () => stockMatches(view, MATERIALS, searchText());
  function open(next, options = {}) {
    if (state().stage === "arrival") return;
    beforeOpen();
    const opening = !dialog.open;
    const change = view !== next || opening;
    view = next;
    if (view === 'resources' || view === 'items' || view === 'food') {
      if (change) $('resource-search').value = '';
      trade.select(matches());
    }
    if (view === 'water' || view === 'power') network.open(options);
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
  }
  document
    .querySelectorAll("[data-manage]")
    .forEach((b) => (b.onclick = () => open(b.dataset.manage)));
  $("close-management").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    releasePause(wasPaused);
  });
  $('resource-search').oninput = () => {
    dialog.querySelector('.management-main').scrollTop = 0;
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
        line.textContent = `Battery ${n.charge.toFixed(1)} / ${n.battery.toFixed(1)} kWh${n.enabled ? "" : " · Unavailable until switched on"}`;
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
          line.textContent = `${{ fresh: "Clean water", greywater: "Greywater", sewage: "Sewage" }[k]} · ${n.water[i].toFixed(1)} / ${n.capacity[i]} L`;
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
      renderFarmWater(controls,state().infrastructure,n.id,text=>{notify(text);refresh();});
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
      if(n.maintainFresh!==undefined) {const maintain=document.createElement('button');maintain.dataset.action='maintain-water';maintain.textContent=n.maintainFresh?'Maintain drinking reserve: on':'Maintain drinking reserve: off';maintain.setAttribute('aria-pressed',String(!!n.maintainFresh));maintain.onclick=()=>{n.maintainFresh=!n.maintainFresh;refresh();};actions.append(maintain);}
      const sources=nodeIndex(state().infrastructure).live.filter(a=>a.id!==n.id && ['groundwater-well','rain-barrel','water-pump'].includes(a.kind) && a.water[0]>=1);
      for(const source of sources){const carry=document.createElement('button');carry.dataset.action='source-'+source.id;carry.textContent=`Carry from ${label(source)}`;disabledReason(carry,pending ? "Wait for the current water job to finish." : "The receiving tank is full.");carry.disabled=pending||full;carry.onclick=()=>{notify(queueWater(state(),source.id,n.id)||'Water collection queued.');refresh();};actions.append(carry);}
      el.append(actions);
    }
    if(view==='water' && (n.capacity[2] || n.capacity[3]) && !['wetland','biodigester','banana_treatment'].includes(n.kind)) {
      const warnings = wasteWarnings(n);
      const status = document.createElement('p');
      status.textContent = warnings.join(' · ') || 'Residents can empty sealed tanks. Treatment buildings automate disposal.';
      if (warnings.length) status.className = 'network-warning';
      el.append(status);
      const sanitation=document.createElement('div');sanitation.className='node-actions';el.append(sanitation);
      const service=document.createElement('button');service.dataset.action='service';service.textContent='Service waste tanks';disabledReason(service,n.water[2]+n.water[3]<1 ? 'There is no accumulated waste to remove.' : 'A water or sanitation job is already queued here. Wait for it to finish.');service.disabled=n.water[2]+n.water[3]<1 || state().operations?.some(o=>!o.done&&o.water&&o.site===n.id);service.onclick=()=>{notify(queueSanitation(state(),n.id)||'Waste service queued for off-site treatment.');refresh();};sanitation.append(service);
      const auto=document.createElement('button');auto.dataset.action='maintain-sanitation';auto.textContent=n.maintainSanitation?'Maintain sanitation: on':'Maintain sanitation: off';auto.setAttribute('aria-pressed',String(!!n.maintainSanitation));auto.onclick=()=>{n.maintainSanitation=!n.maintainSanitation;refresh();};sanitation.append(auto);
      if (warnings.length) {
        if (!service.disabled) service.className = 'primary-action';
        detail.after(status, sanitation);
      }
    }
    if(view==='water'){
      const job=state().operations?.find(o=>!o.done&&o.water&&o.site===n.id);
      if(job){
        const status=document.createElement('p'),worker=state().people.find(r=>r.operation===job.id);
        const duration=job.water.service?45:0;
        status.textContent=`${worker?worker.name:'Awaiting a rested resident'} · ${job.status||'Queued'}${job.water.amount?` · ${job.water.amount.toFixed(1)} L carried`:''}${duration?` · ${Math.min(100,Math.round(job.work/duration*100))}%`:''}`;
        el.append(status);
      }
    }
    if (n.kind === 'river') detail.textContent = 'Choose a receiving tank to have a resident carry river water there.';
    return el;
  }
  function render() {
    if (!dialog.open) return;
    const s = state();
    dialog.dataset.screen = view;
    $("management-title").textContent = SCREENS[view].title;
    $("management-intro").textContent = SCREENS[view].intro;
    document.querySelectorAll(".management-tabs [data-manage]").forEach((b) => {
      b.classList.toggle("active", b.dataset.manage === view);
      b.setAttribute("aria-pressed", String(b.dataset.manage === view));
    });
    const villageScreen = view === 'overview' || view === 'directory';
    $('village-screen').hidden = !villageScreen;
    $('management-stats').hidden = villageScreen;
    $("grid-power-panel").hidden = view !== "power";
    $("grid-tariff-description").textContent=`Up to ${ECONOMY_REFERENCE.electricity.capacityKw} kW at ${brl(GRID_TARIFF)}/kWh. No standing charge. Collection budgets stay protected.`;
    const grid = s.infrastructure.grid;
    $("grid-power-status").textContent = `${grid.enabled ? (s.money <= 0 ? "No funds for grid power" : "Grid backup connected") : "Off-grid"} · ${formatPower(grid.importing)} imported now · ${grid.imported.toFixed(1)} kWh purchased · ${brl(grid.spent)} spent`;
    $("toggle-grid-power").textContent = grid.enabled ? "Disconnect grid power" : "Connect grid backup";
    $("toggle-grid-power").setAttribute("aria-pressed", String(grid.enabled));
    const inventoryView = view === 'resources' || view === 'items' || view === 'food';
    $('inventory-heading').textContent = view === 'items' ? 'Our equipment' : view==='food'?'Our pantry':'In our stores';
    $('production-heading').textContent = view === 'items' ? 'Craft items' : view==='food'?'Kitchens & food preservation':'Making things together';
    $('resource-search').placeholder = view === 'items' ? 'Find an item…' : 'Find a resource…';
    $('resource-search').setAttribute('aria-label', view === 'items' ? 'Find an item' : 'Find a resource');
    document.querySelector('label[for="purchase"]').textContent = view === 'items' ? 'Town store · equipment' : view === 'food' ? 'Town store · food' : 'Town store · resources';
    $("resource-screen").hidden = !inventoryView;
    if (inventoryView) trade.render();
    $("network-screen").hidden = view !== "power" && view !== "water";
    $("finance-screen").hidden = view !== "finances";
    $("neighbours-screen").hidden = view !== "neighbours";
    if (view === "neighbours") renderNeighbours(s, $("neighbours-screen"), PROJECTS, {notify, refresh, say, ready: p => p.delivered >= requiredLoads(p)});
    $('crafting-screen').hidden = view !== 'crafting';
    if(view==='crafting')renderCrafting(s,$('crafting-screen'),notify,refresh);
    $("utility-panel").hidden = true;
    $("pantry-panel").parentElement.hidden = !inventoryView;
    if (villageScreen) {
      renderVillageScreen(view);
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
        ? "Completed buildings connect automatically. Generation and battery capacity still determine whether the village has enough power."
        : "Completed buildings connect to compatible sources and treatment automatically. Place a water pump by a river or well for automatic supply; cisterns store it and collect rain. Greywater and sewage stay separate.";
    if(view==='water' && s.worldSettings?.coast==='ocean'){
      const liters=(s.infrastructure.account.desalinated||0).toLocaleString(undefined,{maximumFractionDigits:1});
      $('connection-hint').textContent+=` Seawater filters have supplied ${liters} L of fresh water. Select a pump on the coastal strip to fit a filter.`;
    }
    $("network-title").textContent =
      view === "power"
        ? "Generation, storage & demand"
        : "Sources, tanks & treatment";
    const forecast = view === 'food' ? pantryForecast(s) : null;
    let stats;
    if (view === "neighbours") stats = neighbourStats(s);
    else if(view === "finances") {
      const f=financeSummary(s), money=n=>`${brl(n)}`;
      stats=[["Shared savings",money(f.balance)],["Income recorded",money(f.income)],["Expenses recorded",money(f.expenses)],["Net change",`${f.net>=0?'+':'−'}${money(Math.abs(f.net))}`]];
      const screen=$("finance-screen");screen.replaceChildren();
      const add=(tag,text,parent=screen)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
      add('p',s.mode==='sandbox'?'Sandbox supplies and funds are unlimited; purchases are not tracked.':`Tracking since ${financeTime(f.since)}, when savings were ${money(f.opening)}.${f.since>0?' Spending before then is not listed.':''}`);
      add('p',`Available to spend: ${money(f.available)}.${f.committed>0?` Set aside for trips to collect ordered building supplies: ${money(f.committed)}, paid as each trip leaves.`:''}`);
      if (s.mode !== 'sandbox') {
        const resident = s.people.find(person => person.id === dayShiftResidentId) || s.people[0];
        screen.append(dayShiftControls(s, resident, refresh, id => {
          dayShiftResidentId = id;
          render();
        }));
      }
      add('h3','Seven-day outlook');
      const forecast=financeForecast(s);
      add('p',forecast.days?`Available cash could reach ${money(forecast.low)}–${money(forecast.high)} if the best or worst daily operating cash flow from the last ${forecast.days} complete days repeats. Mean operating change: ${money(forecast.mean)}/day. This is a scenario range, not guaranteed income; excludes new construction and assumes the same shopping, work and sales.`:'A forecast needs at least one complete recorded day. Future crops and unpaid exports are not included in available cash.');
      add('p',`Construction investment paid: ${money(Math.abs(f.categories.construction||0))}. Other cash spending: ${money(Math.max(0,f.expenses-Math.abs(f.categories.construction||0)))}. Stored supplies and installed buildings are assets, not spendable savings.`);
      const assets=inventoryOwnership(s,PROJECTS,PROCESSES,MATERIALS).values;
      add('p',`Starting circumstances: the land and ${STARTING_ENDOWMENT.vehicles} cars were already owned. Vehicle starting book value: ${money(STARTING_ENDOWMENT.bookValuePerVehicle)} each (scenario estimate, not a sale offer). Savings are working capital after buying the land; these assets do not pay cash income.`);
      add('h3','Store movements');
      const ledger=materialLedger(s),differences=materialReconciliation(s);
      add('p',Object.keys(differences).length?'Some stock changes predate or bypass the movement record. Current physical stock remains authoritative.':'Recorded opening stock plus arrivals minus use and transfers matches current stores.');
      for(const entry of ledger.entries.slice(-8).reverse())add('p',`${financeTime(entry.time)} · ${entry.quantity>0?'+':''}${quantityText(entry.id,entry.quantity)} ${MATERIALS[entry.id].name} · ${entry.reason}`);
      add('h3','Where our supplies are');
      add('p',`Replacement-cost estimates: stores ${money(assets.available)}; committed to projects or sales ${money(assets.reserved)}; processing inputs ${money(assets.processing)}; goods travelling ${money(assets.transit)}; building materials installed ${money(assets.installed)}. These estimates exclude land, cars, labor and depreciation; they are not resale quotes.`);
      add('h3','Protect everyday supplies');
      add('p','Blueprint auto-buy keeps this much cash for food and other essentials. It is a planning reserve, not a charge; everyday purchases and bills can still use it. Existing paid orders keep their collection budget.');
      const reserve=document.createElement('input');reserve.type='number';reserve.min='0';reserve.max='100000';reserve.value=s.expansionReserve??0;reserve.setAttribute('aria-label','Cash to keep before buying building materials');reserve.oninput=()=>{s.expansionReserve=Math.max(0,Math.min(100000,Number(reserve.value)||0));};screen.append(reserve);
      add('h3','Ongoing costs');
      add('p',`Grid power: ${money(f.gridRate)}/hour at the current import rate. Charges change with demand, local generation and available funds.`);
      const power=document.createElement('button');power.textContent='Manage grid power';power.onclick=()=>open('power');screen.append(power);
      const queued=(s.trade?.orders||[]).filter(o=>['queued','loaded'].includes(o.status));
      add('p',`Exports awaiting payment: ${money(queued.reduce((n,o)=>n+o.cents/100,0))} gross in ${queued.length} batches. This is reserved stock, not cash. Resident export trip costs ${money(transportCost({...s,deliveryOnly:false}))}.`);
      add('p',tripEstimateText(s.worldSettings?.town));
      add('h3','Asset upkeep');add('p',upkeepText(s));
      add('p',`Cars: ${upkeep(s).vehicles.map((v,i)=>`car ${i+1} at ${Math.round(v.condition)}%`).join(', ')}. ${carsSheltered(s,PROJECTS)?'Parked under the car shelter, they weather three times more slowly than in the open.':'Parked in the open, sun and rain wear each one down by about one service a year, on top of driving. A car shelter over the parking clearing cuts that to a third.'}`);
      const service=upkeep(s),toggle=document.createElement('button');toggle.textContent=service.automatic?'Automatic upkeep: on':'Automatic upkeep: off';toggle.setAttribute('aria-pressed',String(service.automatic));toggle.onclick=()=>{service.automatic=!service.automatic;render();};screen.append(toggle);
      const allowance=document.createElement('input');allowance.type='number';allowance.min='0';allowance.max='100000';allowance.value=service.dailyBudget;allowance.setAttribute('aria-label','Daily upkeep materials allowance in reais');allowance.oninput=()=>{service.dailyBudget=Math.max(0,Math.min(100000,Number(allowance.value)||0));};allowance.onchange=()=>render();screen.append(allowance);
      const restockLabel=add('label','Daily feed and repair shopping budget including transport (R$)');
      const restock=document.createElement('input');restock.type='number';restock.min='0';restock.max='100000';restock.value=service.restockBudget??0;
      restock.onchange=()=>{service.restockBudget=Math.max(0,Math.min(100000,Number(restock.value)||0));render();};restockLabel.append(restock);
      add('p',`Spent today: ${money(service.restockSpent??0)}. Set a budget above zero to buy missing supplies for queued jobs. Residents use stores and gather available fodder first.`);
      if(service.jobs.length){
        const jobs=add('details','');add('summary',`Inspect ${service.jobs.length} upkeep jobs`,jobs);
        for(const job of service.jobs){
          const site=s.projects.find(p=>p.id===job.target),row=add('article','',jobs);
          add('strong',site?projectLabel(site,PROJECTS):`Car ${(job.vehicle??0)+1}`,row);
          add('p',job.status||'Waiting for an available resident',row);
          add('p',`${job.partsPaid?'Materials already reserved':'Required supplies'}: ${Object.entries(serviceParts(job)).map(([id,n])=>`${quantityText(id,n)} ${MATERIALS[id].name}`).join(' · ')}`,row);
          if(site){const find=add('button','Find in village',row);find.onclick=()=>{dialog.close();inspect(site.id);};}
        }
        const supplies=add('button','Manage service supplies',jobs);supplies.onclick=()=>open('resources');
      }
      add('h3','Where the money goes');
      const groups={outsideWork:'Outside work',courses:'Courses taught',commuting:'Commuting',transport:'Transport',sales:'Surplus sales',construction:'Building materials',purchases:'Operating supplies',household:'Household food',electricity:'Grid electricity'};
      for(const [key,label] of Object.entries(groups))add('p',`${label}: ${money(Math.abs(f.categories[key]||0))}`);
      add('h3','Recent transactions');
      if(!f.entries.length)add('p','No transactions recorded yet.');
      else {
        const table=add('table','');table.className='finance-ledger';
        const head=document.createElement('thead');table.append(head);const heading=add('tr','',head);
        for(const title of ['When','Transaction','Amount'])add('th',title,heading).scope='col';
        const body=document.createElement('tbody');table.append(body);
        for(const entry of f.entries.slice(0,30)){
          const row=add('tr','',body);add('td',financeTime(entry.time),row);add('td',entry.description,row);add('td',`${entry.amount>0?'+':'−'}${money(Math.abs(entry.amount))}`,row);
        }
      }
    }
    else if (view === 'crafting')
      stats=[['Craft jobs',s.operations?.filter(o=>!o.done&&PROCESSES[o.recipe]?.craft).length||0],['Residents',s.people.length]];
    else if (view === 'items')
      stats = [
        ['Shared savings', `${brl(s.money)}`],
        ['Items owned', [...EQUIPMENT_IDS].reduce((total, id) => total + materialCount(s, id), 0)],
        ['Crafting jobs', `${(s.operations || []).filter(o => !o.done && (PROCESSES[o.recipe]?.equipmentRepair || Object.keys(PROCESSES[o.recipe]?.output || {}).some(id => EQUIPMENT_IDS.has(id)))).length} queued`],
      ];
    else if(view==='food'){
      const f=forecast,c=coolingStatus(s);
      stats=[['Edible portions',f.portions],['Rough supply',s.mode==='sandbox'?'Unlimited':`${(s.people.length?f.portions/(s.people.length*3):0).toFixed(1)} days`],['At risk of spoilage',s.mode==='sandbox'?'Inactive':`${f.atRisk.toFixed(1)} portions`],['Powered cold storage',`${c.capacity} L`]];
    }
    else if (inventoryView)
      stats = [
        ["Shared savings", `${brl(s.money)}`],
        [
          "Storage used",
          s.mode === 'sandbox' ? 'Unlimited' : `${Math.round(storedMaterials(s))} / ${storageCapacity(s)}`,
        ],
        [
          "Resident jobs",
          `${(s.operations || []).filter((o) => !o.done).length} queued`,
        ],
      ];
    else if (view === 'power') {
      const battery = batteryReserve(s, nodes);
      const sum = key => nodes.reduce((v, n) => v + (n.enabled ? n[key] || 0 : 0), 0);
      stats = [
        ['Local generation', formatPower(sum('generation'))],
        ['Demand', formatPower(sum('demand'))],
        ['Usable battery', `${battery.available.toFixed(1)} / ${battery.capacity.toFixed(1)} kWh`,
          battery.disconnected ? `${battery.disconnected.toFixed(1)} kWh switched off` : ''],
        ['Local share since arrival', s.infrastructure.account.consumed > 0
          ? `${Math.max(0, 100 * (1 - grid.imported / s.infrastructure.account.consumed)).toFixed(0)}%` : 'No usage yet'],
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
      const total = i => nodes.reduce((v, n) => v + n.water[i], 0).toFixed(1) + ' L';
      stats = [
        ['Drinkable reserve', reserve.litres.toFixed(1) + ' L', water.summary],
        ['All clean water', total(0)],
        ['Greywater', total(2)],
        ['Sewage', total(3)],
        ['Toilets & washing', sanitation.summary, sanitation.headline],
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
      $("local-production").hidden=view!=="resources"||!!search;
      if(!$("local-production").hidden)localPanel(s,$("local-production"),refresh);
      $("source-guide").hidden=view!=="resources"||!!search;
      if(!$("source-guide").hidden)renderSources($("source-guide"),s,PROCESSES);
      if (view === 'resources' && !search) {
        if (s.mode !== 'sandbox') $('resource-grid').append(purchaseDefaults(s, refresh));
        $("resource-grid").append(storagePanel(s,PROJECTS,MATERIALS,id=>{dialog.close();inspect(id);},storesOpen,value=>storesOpen=value,storageCapacity(s)));
        const resourceMaterials = Object.fromEntries(Object.entries(MATERIALS).filter(([id]) => !EQUIPMENT_IDS.has(id)));
        economyControls($("resource-grid"),s,resourceMaterials,PROCESSES,materialCount,refresh);
        const link=document.createElement('button');link.textContent='Manage food in the Food Almanac';link.onclick=()=>open('food');$('resource-grid').append(link);
      }
      if(view==='food' && !search){
        foodControls($('resource-grid'),s,PROJECTS,PROCESSES,MATERIALS,refresh,forecast);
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
        reserve.onclick=()=>{s.emergencyFood=s.emergencyFood===false;refresh();};
        settingsBody.append(reserve);
        for(const [key,label,value,max,step] of [['foodReserveDays','Food reserve in days',1.5,7,.5],['foodPurchaseBudget','Daily food purchase budget including transport (R$)',150,100000,1]]){
         const field=document.createElement('label');field.textContent=label;const input=document.createElement('input');input.type='number';input.min=0;input.max=max;input.step=step;input.value=s[key]??value;input.setAttribute('aria-label',label);input.oninput=()=>{s[key]=Math.max(0,Math.min(max,Number(input.value)||0));};input.onchange=()=>{refresh();};field.append(input);settingsBody.append(field);
        }
        const pantry=document.createElement('p');pantry.className='food-forecast';pantry.setAttribute('role','status');pantry.textContent=foodPlanText(s,forecast);settingsBody.append(pantry);
        const waste=document.createElement('p');waste.textContent=s.mode==='sandbox'?'Food does not spoil in sandbox.':forecast.atRisk>0?`About ${forecast.atRisk.toFixed(1)} portions may spoil during this reserve period. Cook short-lived ingredients, dry provisions for later, or lower production targets.`:'No stored portions are forecast to spoil during this reserve period.';settingsBody.append(waste);
        const reserveNote=document.createElement('p');reserveNote.textContent='Three portions per resident per day, earliest expiry first. Includes edible local deliveries. The budget limits spending without setting cash aside. Drivers, funds or storage may delay purchases. Set the delivery method for new orders in the town panel.';settingsBody.append(reserveNote);
      }
      for (const group of matches()) {
        const heading = document.createElement("h4");
        heading.className = "resource-group-title";
        heading.textContent = group.name;
        $("resource-grid").append(heading);
        for (const id of group.ids) {
          const item = MATERIALS[id];
          const b = document.createElement("button");
          b.className = "stock-card";
          b.dataset.action = 'stock-' + id;
          b.setAttribute('aria-pressed',String($('purchase').value === id));
          b.title=materialUnitText(id)+" "+marketTerms(id,item)+(item.quantity?` Available from the supplier today: ${quantityText(id,supplierAvailable(s,id,MATERIALS))}.`:"");
          b.innerHTML = `${resourceIcon(id)}<span class="stock-name">${item.name.charAt(0).toUpperCase() + item.name.slice(1)}</span><strong>${quantityText(id,materialCount(s,id))}<small>available</small></strong><small class="stock-detail">${committed[id]?`${quantityText(id,committed[id])} committed to projects/jobs · `:""}${item.quantity ? "Trade in town" : "Made here"}</small>`;
          if (ITEMS[id]?.durable) {
            const status=equipmentSummary(s,id), detail=document.createElement('small');
            detail.className='equipment-status';
            detail.textContent=`${status.available} available · ${status.borrowers.length} in use · ${status.broken} need repair${status.repairing ? ` · ${status.repairing} being repaired` : ""}${status.borrowers.length ? ` · Borrowed by ${status.borrowers.join(', ')}` : ''}${status.wear>0 ? ` · Wear: ${(status.wear/1800*100).toFixed(0)}% of one tool` : ''}`;
            b.append(detail);
          }
          illustrateResources(b);
          b.disabled = !item.quantity;
          disabledReason(b, "This material cannot be bought or sold in town. Residents produce and use it in the village.");
          b.classList.toggle("active", $("purchase").value === id);
          b.onclick = () => {
            $("purchase").value = id;
            refresh();
          };
          $("resource-grid").append(b);
        }
      }
      if (!$("resource-grid").querySelector(".stock-card")) {
        const empty=document.createElement("p");empty.textContent=view === "items" ? "No matching items. Try another name." : "No matching supplies. Try another name.";$("resource-grid").append(empty);
      }
      $('production-heading').hidden=view==='items';
      $('production-sites').hidden=view==='items';
      $("production-sites").replaceChildren();
      const account=productionSummary(s,PROCESSES),accountNote=document.createElement('p');
      accountNote.textContent=s.mode==='sandbox'?'Processing records are disabled in sandbox. Recipe estimates below show the normal production balance.':`Processing record: ${account.batches} batches · approximately ${account.inputKg.toFixed(1)} kg input, ${account.outputKg.toFixed(1)} kg usable output and ${account.lossKg.toFixed(1)} kg process losses. Includes process water and local material preparation. Excludes farming, livestock and building assembly. Output may still be in transit. Earlier batches are not reconstructed.`;
      $("production-sites").append(accountNote);
      const freshnessNote=document.createElement('p');freshnessNote.textContent=[foodStorageText(s),coolingText(s),foodSafeText(s)].filter(Boolean).join(' ');$("production-sites").append(freshnessNote);
      for (const p of s.projects) {
        if(view==='food'&&p.key!=='solar-dryer'&&!KITCHEN_KINDS.includes(PROJECTS[p.key].kind))continue;
        if(PROJECTS[p.key].kind==='wild-tree')continue;
        if(p.cultivation){
          if(view==='items'||p.work<PROJECTS[p.key].work)continue;
          const beds=p.cultivation.beds,name=projectLabel(p,PROJECTS);
          if(search&&!`${name} ${beds.map(b=>b.crop).join(' ')}`.toLowerCase().includes(search))continue;
          const card=document.createElement('article');card.className='production-site';card.dataset.cultivationSite=p.id;
          const img=document.createElement('img');illustrate(img,PROJECTS[p.key].asset);
          const title=document.createElement('strong');title.textContent=name;
          const detail=document.createElement('p');detail.textContent=`${beds.length} beds · ${beds.filter(b=>b.stage==='harvestable'&&!harvestExpired(b,s.time)).length} ready to harvest · ${beds.filter(restingBed).length} resting · ${(s.operations||[]).filter(o=>o.site===p.id&&!o.done).length} jobs pending. Choose crops, rotations and irrigation for one bed or the whole site.`;
          const manage=document.createElement('button');manage.textContent='Manage cultivation beds';manage.onclick=()=>{dialog.close();inspect(p.id);};
          card.append(img,title,detail,manage);$('production-sites').append(card);continue;
        }
        const recipes = Object.entries(PROCESSES).filter(
          ([id, d]) => !d.craft && !d.muck && d.kind === PROJECTS[p.key].kind &&
            (id!=='desalination'||seaIntake(p.x,p.z,s.landSeed)) && (view === "items") === (!!d.equipmentRepair || Object.keys(d.output).some(id => EQUIPMENT_IDS.has(id))),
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
          irrigation.value=p.irrigationPolicy||'balanced';irrigation.onchange=()=>{p.irrigationPolicy=irrigation.value;refresh();};irrigationLabel.append(irrigation);el.append(irrigationLabel);
          const hint=document.createElement('p');hint.textContent='Change during growth: conserving saves stored water but leaves less drought buffer. Rain-fed crops rely on rain; dry soil slows or stops growth. Residents still handle harvesting.';el.append(hint);
        }
        if(p.soilFertility!==undefined){const soil=document.createElement("p");soil.textContent=`Soil fertility: ${Math.round(p.soilFertility*100)}%. Residents apply stored compost below 70%; each application restores 30 percentage points. ${s.upkeep?.jobs.find(j=>j.target===p.id&&j.soil)?.status||""}`;el.append(soil);}
        if(p.animalHealth!==undefined){const care=document.createElement("p");care.textContent=animalCareText(p);el.append(care);}
        const kind=PROJECTS[p.key].kind;
        if(activePen(s,p,kind)){
          const summary=document.createElement('p'),manage=document.createElement('button');
          const ration=ANIMAL_RATIONS[kind],pasture=kind==='goat_pasture'&&pastureStatus(s,p);
          summary.textContent=(pasture?(pasture.grazing?'Grazing':'Pasture resting')+' · '+pasture.grassKg.toFixed(1)+' kg grass · ':'')+
            (p.animalCare?.manureKg||0).toFixed(1)+' kg manure. Up to '+ration.dailyOutput+(pasture?' L of milk':' eggs')+' per day with full care.';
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
        if(p.key==='fishing-pier' && op){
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
        if(view==='food'&&p.key!=='solar-dryer'&&!op)status.textContent=kitchenPlan(s,p,PROCESSES,{blocker:productionBlocker,stored:storedMaterials,capacity:storageCapacity},PROJECTS[p.key].kind).reason;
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
        const locate=document.createElement('button');locate.textContent=`Find in village · ${Math.round(Math.hypot(p.x-s.stock.x,p.z-s.stock.z))} cells from receiving`;locate.onclick=()=>{dialog.close();inspect(p.id);};
        const recipeInfo=document.createElement('p');
        const describe=()=>{
          const r=PROCESSES[choice.value], action=productionAction(s,p.id,choice.value);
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
        el.prepend(img,name);el.append(locate,status,choice,recipeInfo,start);
        if (activity) { const bar=document.createElement('progress');bar.max=1;bar.value=activity.progress;bar.setAttribute('aria-label', `Production at ${name.textContent}`);el.append(bar); }
        if (kind === 'home' && node?.enabled !== false) {
          const action = upgradeAction(p,s.operations||[]);
          start.disabled ||= action.disabled || !!op;
          start.textContent = action.label;
        }
        if(p.coldStorage){const cooling=document.createElement('button');cooling.dataset.action='cooling';cooling.textContent=p.coolingEnabled===false?'Cold storage: off':'Cold storage: on';cooling.setAttribute('aria-pressed',String(p.coolingEnabled!==false));cooling.onclick=()=>{p.coolingEnabled=p.coolingEnabled===false;refresh();};el.append(cooling);}
        $("production-sites").append(el);
      }
      if (search && !$("production-sites").querySelector('.production-site'))
        $("production-sites").textContent = "No completed production sites match this search. Try another resource or building name.";
      if (search) {
        const producers = Object.entries(PROJECTS).filter(([key,d]) => isBuildOption(key, d) &&
          (!['water-pump','fishing-pier'].includes(key)||s.worldSettings?.coast==='ocean') &&
          Object.values(PROCESSES).some(recipe => recipe.kind === d.kind) &&
          productionSearchText(d, PROCESSES, MATERIALS).includes(search));
        for (const [key, definition] of producers) {
          const button = document.createElement('button');
          button.textContent = `Build producer · ${definition.name}`;
          button.disabled = s.mode !== 'sandbox' && !definition.repeatable && s.projects.some(p => p.key === key);
          button.onclick = () => { dialog.addEventListener('close', () => build(key), {once:true}); dialog.close(); };
          $("production-sites").append(button);
        }
      }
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
