import {gate} from './commons.js';
import {brl} from './money.js';
import {inventoryGroups} from './resource-groups.js';
import {quantityText} from './material-measures.js';
import {transportCost} from './physical-trade.js';
import {equipmentSummary} from './equipment.js';
import {ITEMS} from './items.js';
import {CROPS, SEED_IDS} from './crops.js';
import {resourceIcon, illustrateResources} from './resource-icons.js';

const $ = id => document.getElementById(id);

// Crops and planting stock share the catalogue's harvest and nursery art.
export function stockIcon(id) {
  if (CROPS[id] || id === 'coffee') return resourceIcon('food');
  if (SEED_IDS.includes(id)) return resourceIcon('seedlings');
  if (id === 'saplings' || id === 'coffee_starts') return resourceIcon('tree_starts');
  return resourceIcon(id);
}
export function stockMatches(view, materials, search, include = () => true) {
  return inventoryGroups(view).map(group => ({
    name: group.name,
    ids: group.ids.filter(id => materials[id].name.toLowerCase().includes(search) && include(id, group)),
  })).filter(group => group.ids.length);
}

// Keep the shelf quantity distinct from the total owned. A borrowed or broken
// tool still belongs to the village but isn't ready for the next job.
export function shelfStock(s, id, count) {
  return ITEMS[id]?.durable ? equipmentSummary(s, id) : {available: count(s, id)};
}

export function inventoryTools(materials, state, count, open) {
  const search = $('resource-search'), title = $('inventory-heading');
  const filter = document.createElement('select'), clear = document.createElement('button');
  filter.id = 'stock-filter';
  filter.setAttribute('aria-label', 'Filter stock');
  filter.onchange = () => search.oninput();
  clear.textContent = 'Clear filters';
  clear.onclick = () => {
    search.value = filter.value = '';
    search.oninput();
    search.focus();
  };
  search.after(filter, clear);
  const shortcuts = document.createElement('div');
  shortcuts.className = 'stock-shortcuts';
  shortcuts.setAttribute('role', 'group');
  shortcuts.setAttribute('aria-label', 'Jump to a section');
  const ledger = document.createElement('div');
  ledger.id = 'stock-ledger';
  ledger.append($('resource-grid'), $('production-heading'), $('production-sites'));
  $('resource-screen').append(shortcuts, ledger);
  title.setAttribute('aria-live', 'polite');
  const goTo = selector => {
    const target = ledger.querySelector(selector);
    if (!target) return;
    if (target.tagName === 'SUMMARY') target.parentElement.open = true;
    else target.tabIndex = -1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'start', container:'nearest'});
  };
  const jump = (name, selector, destination) => {
    const link = document.createElement('button');
    link.textContent = name;
    if (destination) {
      link.className = 'stock-destination';
      link.onclick = () => open(destination);
    } else {
      link.onclick = () => goTo(selector);
    }
    shortcuts.append(link);
    return link;
  };
  return {
    ledger,
    filter,
    showProducers(name) {
      filter.value = '';
      search.value = name;
      search.oninput();
      goTo('#production-heading');
    },
    reset(view) {
      ledger.scrollTop = 0;
      search.value = '';
      filter.replaceChildren(new Option('All stock', ''), new Option('Available', 'available'), new Option('None available', 'missing'));
      if (view === 'resources') {
        filter.add(new Option('Village only', 'local'));
        const categories = document.createElement('optgroup');
        categories.label = 'Material groups';
        for (const group of inventoryGroups(view)) categories.append(new Option(group.name, group.name));
        filter.append(categories);
      }
      if (view === 'items') {
        filter.add(new Option('In use', 'borrowed'));
        filter.add(new Option('Needs repair', 'repair'));
      }
      panelScroll();
    },
    matches(view, search) {
      const s = state();
      return stockMatches(view, materials, search, (id, group) => {
        switch (filter.value) {
          case '': return true;
          case 'available': return shelfStock(s, id, count).available > 0;
          case 'missing': return !shelfStock(s, id, count).available;
          case 'borrowed': return shelfStock(s, id, count).borrowers?.length;
          case 'repair': return shelfStock(s, id, count).broken;
          case 'local': return !materials[id].quantity;
          default: return group.name === filter.value;
        }
      });
    },
    render(view, groups, search) {
      const total = groups.reduce((sum, group) => sum + group.ids.length, 0);
      title.textContent = total + ' listed';
      clear.hidden = !filter.value && !search;
      shortcuts.replaceChildren();
      if (view === 'food' && clear.hidden) {
        jump('Kitchen policy', '.food-policy-controls legend');
        jump('Shelves', '#food-shelves');
        jump('Reserves', '.purchase-settings summary');
      }
      if (view === 'resources' && clear.hidden) {
        jump('Storage', '.local-stores summary');
        jump('Work & trade', '.economy-drawer summary');
      }
      if (total && clear.hidden && view !== 'items') jump('Stock', '.resource-group-title');
      if (!$('production-sites').hidden) {
        const sites = $('production-sites').querySelectorAll('.production-site').length;
        jump((view === 'food' ? 'Kitchens & dryers' : 'Production') + ' · ' + sites, '#production-heading');
      }
      if (!shortcuts.children.length && total) {
        const tip = document.createElement('span');
        tip.textContent = groups.some(group => group.ids.some(id => materials[id].quantity))
          ? 'Select an item for a town quote.'
          : 'Choose a supply to find local producers.';
        shortcuts.append(tip);
      }
      if (view === 'resources') {
        const food = jump('Food ↗', null, 'food');
        food.setAttribute('aria-label', 'Manage food in Systems');
      }
      if (view === 'items') jump('Craft & repair ↗', null, 'crafting');
      shortcuts.hidden = !shortcuts.children.length;
    }
  };
}

function panelScroll() {
  $('pantry-panel').parentElement.scrollTop = 0;
}

// #purchase drives the live quote in game.js. Never leave a quote from
// another search visible when no matching item can be traded.
export function tradePane(materials, state, refresh, count) {
  const panel = $('pantry-panel'), purchase = $('purchase');
  const method = document.createElement('select'), label = document.createElement('label');
  const rule = document.createElement('p'), empty = document.createElement('p');
  const heading = panel.querySelector('h3'), guide = document.createElement('details');
  const summary = document.createElement('summary'), itemNote = document.createElement('p');
  const saleNote = panel.querySelector('.hint:last-child');
  itemNote.className = 'hint';
  guide.className = 'trade-guide';
  summary.textContent = 'How town trade works';
  guide.append(summary, itemNote, rule, saleNote);
  panel.append(guide);
  method.id = 'purchase-method';
  label.htmlFor = method.id;
  label.textContent = 'All new village orders';
  method.add(new Option('Resident pickup', 'pickup'));
  method.add(new Option('Supplier delivery', 'delivery'));
  method.onchange = () => {
    state().deliveryOnly = method.value === 'delivery';
    refresh();
  };
  rule.className = 'hint';
  purchase.after(label, method);
  purchase.addEventListener('change', () => {
    $('resource-grid').querySelector(`[data-action="stock-${purchase.value}"]`)?.scrollIntoView({block:'nearest', container:'nearest'});
  });
  empty.setAttribute('role', 'status');
  empty.hidden = true;
  panel.after(empty);
  let listed;
  return {
    select(groups) {
      const previous = purchase.value;
      const keys = groups.map(group => group.name + '/' + group.ids.join(',')).join('|');
      if (keys === listed) return false;
      listed = keys;
      const options = document.createDocumentFragment();
      for (const group of groups) {
        const section = document.createElement('optgroup');
        section.label = group.name;
        for (const id of group.ids) {
          const item = materials[id];
          if (item.quantity)
            section.append(new Option(item.name.charAt(0).toUpperCase() + item.name.slice(1), id));
        }
        if (section.children.length) options.append(section);
      }
      empty.hidden = !!options.children.length;
      empty.textContent = groups.length ? 'These supplies are made locally. Select one to see where to produce it.' : 'No town prices match these filters.';
      if (empty.hidden) {
        purchase.replaceChildren(options);
        if ([...purchase.options].some(o => o.value === previous)) purchase.value = previous;
      }
      return previous !== purchase.value;
    },
    render() {
      const s = state(), id = purchase.value;
      panel.hidden = !empty.hidden;
      if (panel.hidden) return;
      if (heading.dataset.item !== id) {
        panelScroll();
        heading.dataset.item = id;
      }
      const name = materials[id].name;
      const n = shelfStock(s, id, count).available;
      heading.innerHTML = `${stockIcon(id)}<span>${name.charAt(0).toUpperCase() + name.slice(1)}</span><small>${quantityText(id, n)} available in the village</small><small>${brl(materials[id].price)} for ${quantityText(id,materials[id].quantity)} before transport</small>`;
      illustrateResources(heading);
      itemNote.textContent = ITEMS[id]?.description || '';
      itemNote.hidden = !itemNote.textContent;
      summary.textContent = itemNote.hidden ? 'How town trade works' : 'Uses & trade details';
      method.value = s.deliveryOnly ? 'delivery' : 'pickup';
      rule.textContent = s.deliveryOnly
        ? `From ${brl(transportCost(s))} · Larger loads priced by weight or volume. Up to 5 tonnes / 12 m³.`
        : 'A resident drives to town. Oversized building orders still use a supplier truck.';
    },
  };
}

export function purchaseDefaults(s, refresh) {
  const section = document.createElement('section');
  section.className = 'village-purchases';
  const button = document.createElement('button'), text = document.createElement('span');
  section.id = 'village-purchases';
  button.dataset.action = 'auto-buy';
  button.textContent = `Village auto-buy: ${s.autoBuy === false ? 'off' : 'on'}`;
  button.setAttribute('aria-pressed', String(s.autoBuy !== false));
  button.onclick = () => {
    const enabled=s.autoBuy===false;
    const pending=gate(s,'procurement',[enabled],['spending','land'],
      (enabled?'Allow':'Stop')+' automatic purchases for construction and farms');
    if(pending){text.textContent=pending;return;}
    s.autoBuy=enabled;
    refresh();
  };
  text.textContent = 'Missing building materials, plus seeds and compost for farms following this default.';
  section.append(button, text);
  return section;
}
