import {brl} from './money.js';
import {inventoryGroups} from './resource-groups.js';
import {quantityText} from './material-measures.js';
import {transportCost} from './physical-trade.js';

export function stockMatches(view, materials, search) {
  return inventoryGroups(view).map(group => ({
    name: group.name,
    ids: group.ids.filter(id => materials[id].name.toLowerCase().includes(search)),
  })).filter(group => group.ids.length);
}

// #purchase drives the live quote in game.js, so choose a matching material
// before asking for a quote. When nothing can be traded, keep the internal
// selection valid but hide all buy/sell controls.
export function tradePane(materials, state, refresh) {
  const panel = document.getElementById('pantry-panel');
  const purchase = document.getElementById('purchase');
  const method = document.createElement('select'), label = document.createElement('label');
  const rule = document.createElement('p'), empty = document.createElement('p');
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
  purchase.after(label, method, rule);
  empty.setAttribute('role', 'status');
  empty.hidden = true;
  panel.after(empty);
  return {
    select(groups) {
      const previous = purchase.value;
      const options = document.createDocumentFragment();
      for (const group of groups) {
        const section = document.createElement('optgroup');
        section.label = group.name;
        for (const id of group.ids) {
          const item = materials[id];
          if (item.quantity)
            section.append(new Option(`${quantityText(id, item.quantity)} ${item.name} · ${brl(item.price)}`, id));
        }
        if (section.children.length) options.append(section);
      }
      empty.hidden = !!options.children.length;
      empty.textContent = groups.length ? 'These supplies are made locally. Choose a tradable item to see town prices.' : 'Choose a matching item to see town prices.';
      if (empty.hidden) {
        purchase.replaceChildren(options);
        if ([...purchase.options].some(o => o.value === previous)) purchase.value = previous;
      }
      return previous !== purchase.value;
    },
    render() {
      const s = state();
      panel.hidden = !empty.hidden;
      method.value = s.deliveryOnly ? 'delivery' : 'pickup';
      rule.textContent = s.deliveryOnly
        ? `${brl(transportCost(s))} freight · Up to 5 tonnes / 12 m³. No resident driver needed.`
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
  button.textContent = `Village auto-buy · ${s.autoBuy === false ? 'Off' : 'On'}`;
  button.setAttribute('aria-pressed', String(s.autoBuy !== false));
  button.onclick = () => {
    s.autoBuy = s.autoBuy === false;
    refresh();
  };
  text.textContent = 'Missing building materials, plus seeds and compost for farms following this default.';
  section.append(button, text);
  return section;
}
