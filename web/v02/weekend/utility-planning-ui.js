import {layLine, MATERIALS, PROJECTS} from './simulation.js';
import {lightOnly} from './infrastructure.js';
import {lineOffer, lineQuote, LINE_KINDS, metres, placementLines, REACH} from './utility-lines.js';
import {PRIORITIES, priorityOf, setPriority, RESERVES, setReserve} from './power-priority.js';
import {SERVICE_RULES, serviceRule, setServiceRule} from './asset-upkeep.js';
import {creditOutlook} from './grid-credits.js';
import {CREDIT_VALUE, SHARED_CREDIT_PRICE} from './economy-reference.js';
import {GRID_POWER} from './infrastructure.js';
import {formatPower} from './basic-needs.js';
import {quantityText} from './material-measures.js';
import {amount} from './amounts.js';
import {brl} from './money.js';

const element = (tag, text) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
};
function choice(label, options, value, change) {
  const wrap = element('label', label), select = element('select');
  for (const [id, text] of options) select.add(new Option(text, id));
  select.value = value;
  select.onchange = () => change(select.value);
  wrap.append(select);
  return wrap;
}
const hours = n => 'about ' + n + (n === 1 ? ' hour' : ' hours') + ' of work';
const lineBill = quote => quantityText(quote.id, quote.parts) + ' ' + MATERIALS[quote.id].name.toLowerCase() + ', ' + hours(quote.hours) +
  (quote.cost ? ' and ' + brl(quote.cost) + ' for missing supplies and delivery' : '');

const advice = {
  power: 'Too far for a free cable. Run one, build generation nearby, or switch this building off.',
  pipe: 'Too far for a free pipe. Lay one, build a tank or well nearby, or let residents carry water.',
};
const GENERATORS = ['solar_farm', 'hydro', 'supply-6'];
const adviceFor = (s, id, kind) => kind === 'power' && GENERATORS.includes(s.infrastructure.nodes[id].kind)
  ? 'Not joined to the village network. Run a cable to share its power.' : advice[kind];
function lineRow(s, id, kind, changed) {
  const offer = lineOffer(s, id, kind);
  if (!offer) return [];
  const row = element('div'), length = metres(offer.cells) + ' m';
  row.className = 'line-offer';
  if (offer.pending) {
    const {pending} = offer, waiting = pending.arrives > s.time;
    row.append(element('p', (kind === 'power' ? 'Cable' : 'Pipe') + ' planned · ' + length + ' · ' +
      (waiting ? pending.crew ? 'Crew booked' : 'Supplies on the way' : Math.floor(100 * pending.work / pending.required) + '% installed')));
    return [row];
  }
  const quote = lineQuote(s, kind, offer.cells, MATERIALS), button = element('button', (kind === 'power' ? 'Run a cable · ' : 'Lay a pipe · ') + length);
  button.type = 'button';
  button.dataset.action = 'line-' + kind;
  button.disabled = !!quote.error;
  button.onclick = () => changed(layLine(s, id, kind) || 'Line planned. ' + (quote.buy ? 'Work starts when the supplies arrive.' : 'A resident will install it.'));
  row.append(element('p', adviceFor(s, id, kind)), button, element('small', quote.error || 'Uses ' + lineBill(quote) + '.'));
  if (s.mode !== 'sandbox') {
    const hired = lineQuote(s, kind, offer.cells, MATERIALS, true), hire = element('button', 'Hire a crew · ' + brl(hired.cost));
    hire.type = 'button';
    hire.dataset.action = 'hire-' + kind;
    hire.disabled = !!hired.error;
    hire.title = hired.error;
    hire.onclick = () => changed(layLine(s, id, kind, true) || 'Crew booked. Two people start tomorrow and work from 8:00 to 16:00.');
    row.append(hire, element('small', 'Two people, ' + Math.ceil(hired.hours / 16) + (hired.hours > 16 ? ' working days' : ' working day') + '. Leaves residents free.'));
  }
  return [row];
}

// Connection and priority choices for one site. `kinds` limits it to the network being viewed.
export function renderUtilityPlanning(host, s, id, changed, kinds = Object.keys(LINE_KINDS)) {
  const node = s.infrastructure?.nodes[id];
  const parts = node ? kinds.flatMap(kind => lineRow(s, id, kind, changed)) : [];
  if (node?.id > 0 && kinds.includes('power') && node.demand !== undefined && consumes(s, node))
    parts.push(choice('Electricity', Object.entries(PRIORITIES), priorityOf(node), value => {
      setPriority(s.infrastructure, id, value);
      changed('Electricity priority updated.');
    }));
  const key = parts.map(p => p.textContent + (p.querySelector('select')?.value ?? '') + !!p.querySelector('button:disabled')).join('|');
  host.hidden = !parts.length;
  if (host.dataset.key === key) return;
  host.dataset.key = key;
  host.replaceChildren(...parts);
}
const consumes = (s, node) => !GENERATORS.includes(node.kind) && s.infrastructure.lines &&
  (node.lightKW !== undefined || node.kind === 'water-pump' || !!node.coldStorage);

export function renderServiceRule(host, s, p, changed) {
  const own = p.serviceAt !== undefined, village = SERVICE_RULES[s.upkeep?.serviceAt ?? 70];
  const key = p.id + ':' + p.serviceAt + ':' + village;
  if (host.dataset.key === key) return;
  host.dataset.key = key;
  host.replaceChildren(choice('Service', [['', 'Village rule · ' + village], ...serviceOptions()], own ? p.serviceAt : '', value => {
    setServiceRule(s, p, value === '' ? null : value);
    changed('Residents will service this building below ' + serviceRule(s, p) + '%.');
  }));
}
const serviceOptions = () => Object.entries(SERVICE_RULES).reverse().map(([n, text]) => [n, 'Below ' + n + '% · ' + text]);
export const villageServiceRule = (s, changed) => choice('Service buildings', serviceOptions(), s.upkeep?.serviceAt ?? 70, value => {
  setServiceRule(s, null, value);
  changed();
});

// A line of the grid panel: what it means on the left, the choice on the right.
function planRow(title, note, control, hint) {
  const row = element('div'), text = element('div'), heading = element('p', title);
  heading.dataset.hint = hint;
  row.className = 'plan-row';
  text.append(heading, element('small', note));
  row.append(text, control);
  return row;
}
// Exports and stored energy. The panel's own status line already reports a power cut.
export function renderPowerPlan(host, s, battery, changed) {
  const {grid} = s.infrastructure, rows = [];
  if (s.mode !== 'sandbox' && (grid.exported > 0 || grid.credits > 0)) {
    const outlook = creditOutlook(grid, (grid.bill?.imported || 0) - GRID_POWER.minimumKwh), sharing = !!grid.shareCredits;
    const share = element('button', sharing ? 'Keep credits' : 'Share with neighbours');
    share.type = 'button';
    share.setAttribute('aria-pressed', String(sharing));
    share.onclick = () => {
      grid.shareCredits = !sharing;
      changed(sharing ? 'Credits stay with the village.' : 'Spare credits go to neighbours at the end of each billing cycle.');
    };
    rows.push(planRow(
      formatPower(grid.exporting || 0) + ' sent to the grid now · ' + amount(outlook.banked) + ' kWh in credits' +
        (grid.earned ? ' · ' + brl(grid.earned) + ' earned' : ''),
      sharing ? 'Spare credits pay ' + brl(outlook.shared) + ' at the next bill, at ' + brl(SHARED_CREDIT_PRICE) + '/kWh.'
        : 'Credits take ' + brl(CREDIT_VALUE) + '/kWh off imports above the minimum. Neighbours would pay ' + brl(SHARED_CREDIT_PRICE) + '/kWh for the rest.',
      share, 'credits'));
  }
  if (battery.capacity > 0) {
    const select = element('select');
    select.setAttribute('aria-label', 'Battery backup');
    for (const n of RESERVES) select.add(new Option(n ? 'Keep ' + n * 100 + '% · ' + amount(battery.capacity * n) + ' kWh' : 'No backup', n));
    select.value = s.infrastructure.batteryReserve || 0;
    select.onchange = () => {
      setReserve(s.infrastructure, Number(select.value));
      changed('Battery backup updated.');
    };
    rows.push(planRow('Battery backup for power cuts', 'Only buildings marked essential can use it, and only when the grid can’t supply them.', select, 'power-priority'));
  }
  const key = rows.map(r => r.textContent + (r.querySelector('select')?.value ?? '')).join('|');
  host.hidden = !rows.length;
  if (host.dataset.key === key) return;
  host.dataset.key = key;
  host.replaceChildren(...rows);
}

// Said while placing a building that would stand out of reach.
export function placementHint(s, key, spot, moving) {
  const needs = placementLines(s, PROJECTS[key].kind || key, spot, moving);
  if (!needs.length) return '';
  // A table or a shed works all day without a cable. Say what is missing, not what is wrong.
  if (lightOnly(PROJECTS[key].kind || key) && needs.every(n => n.kind === 'power'))
    return 'Works without power. Evening light would need a ' + metres(needs[0].cells) + ' m cable.';
  return needs.map(({kind, cells}) => metres(cells) + ' m from the nearest ' + (kind === 'power' ? 'power connection' : 'pipe') +
    ' (free up to ' + metres(REACH[kind]) + ' m)').join(' · ') + ' · You can run a line once it is built.';
}
