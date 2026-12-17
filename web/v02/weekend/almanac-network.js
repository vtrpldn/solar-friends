import {basicNeeds, formatPower} from './basic-needs.js';
import {hasPowerService} from './infrastructure.js';
import {wasteWarnings} from './session-ui.js';

const $ = id => document.getElementById(id);
const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const controls = {attention: 'Needs attention', all: 'All sites', connections: 'Connections'};
const lowSupply = n => n.demand > 0 && (n.power || 0) < .99;

function siteStatus(view, n, operation, lowWater) {
  if (view === 'water') {
    const warnings = wasteWarnings(n);
    if (warnings.length) return {alert: true, text: warnings.join(' · ')};
    if (operation && /waiting for usable water/i.test(operation.status))
      return {alert: true, text: operation.status};
    if (lowWater && n.maintainFresh !== undefined && n.water[0] < n.capacity[0])
      return {alert: true, text: 'Low village reserve · Carry water'};
  }
  if (!n.enabled)
    return {alert: !!operation, text: operation ? 'Job waiting · Switched off' : 'Switched off'};
  if (view === 'power') {
    if (lowSupply(n) || operation?.status === 'Waiting for power')
      return {alert: true, text: n.power > 0 && lowSupply(n) ? 'Limited power' : 'Waiting for power'};
    if (n.demand) return {text: formatPower(n.demand) + ' requested · Supplied'};
    if (n.generation) return {text: formatPower(n.generation) + ' generated'};
    if (n.battery) return {text: n.charge.toFixed(1) + ' / ' + n.battery + ' kWh'};
    return {text: 'On · No current demand'};
  }
  if (n.kind === 'river') return {text: 'Manual collection'};
  if (operation?.water) return {text: operation.status || 'Water job queued'};
  if (n.capacity[0]) return {text: n.water[0].toFixed(1) + ' / ' + n.capacity[0] + ' L clean water'};
  if (n.capacity[1]) return {text: n.water[1].toFixed(1) + ' / ' + n.capacity[1] + ' L irrigation'};
  return {text: 'Treatment · ' + (n.water[2] + n.water[3]).toFixed(1) + ' L waste'};
}

// Derive warnings from the same loads, reserve thresholds and waste readings
// as the HUD. A switched-off idle site is an intentional choice.
export function utilitySites(s, view, label) {
  const jobs = new Map();
  for (const job of s.operations || []) if (!job.done && (view === 'water' || !job.water)) jobs.set(job.site, job);
  const water = view === 'water' && basicNeeds(s).find(r => r.id === 'water');
  const lowWater = water && (water.status === 'watch' || water.summary === 'No drinking water');
  return Object.values(s.infrastructure.nodes)
    .filter(n => view === 'water' ? n.capacity.some(Boolean) : hasPowerService(s.infrastructure, n))
    .map(node => ({node, name: label(node), ...siteStatus(view, node, jobs.get(node.id), lowWater)}));
}

export function utilityStart(rows, {siteId, filter} = {}) {
  const target = rows.find(r => r.node.id === siteId);
  const warning = rows.find(r => r.alert);
  const attention = warning && (!target || target.alert) && (!filter || filter === 'attention');
  return {
    filter: filter === 'connections' ? filter : attention ? 'attention' : 'all',
    id: (target || (attention && warning) || rows[0])?.node.id,
  };
}

export function networkBrowser(card, label) {
  const screen = $('network-screen'), links = $('utility-links'), list = $('network-nodes');
  const toolbar = document.createElement('div'), body = document.createElement('div');
  const detail = document.createElement('div'), connections = document.createElement('section');
  const search = document.createElement('input'), empty = document.createElement('p');
  toolbar.className = 'network-toolbar';
  body.className = 'network-layout';
  detail.id = 'network-detail';
  screen.querySelector('#network-nodes + h3')?.remove(); // Replaced by the Connections filter.
  connections.id = 'network-connections';
  connections.append($('connection-hint'), links, empty);
  body.append(list, detail);
  screen.append(toolbar, body, connections);
  list.setAttribute('aria-labelledby', 'network-title');
  list.setAttribute('role', 'group');
  search.id = 'network-search';
  search.type = 'search';
  search.autocomplete = 'off';
  search.setAttribute('aria-label', 'Find a site or connection');

  let rows = [], filter, id, previous, pending, focusedLink;
  const filters = {};
  for (const key of Object.keys(controls)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.networkFilter = key;
    button.onclick = () => {
      if ((filter === 'connections') !== (key === 'connections')) search.value = '';
      filter = key;
      draw(true);
    };
    toolbar.append(button);
    filters[key] = button;
  }
  toolbar.append(search);
  search.oninput = () => draw(true);
  search.onkeydown = e => {
    if (e.isComposing || !['ArrowDown', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    (filter === 'connections' ? links : list).querySelector('button:not([hidden])')?.focus();
  };
  // Game redraws connection buttons before management.render() runs.
  $('management').addEventListener('focusin', event => {
    focusedLink = links.contains(event.target) ? event.target : null;
  });

  function draw(reset = false) {
    const connecting = filter === 'connections', query = fold(search.value);
    search.placeholder = connecting ? 'Find a connection…  /' : 'Find a building…  /';
    body.hidden = connecting;
    connections.hidden = !connecting;
    const counts = {
      all: rows.length,
      attention: rows.filter(row => row.alert).length,
      connections: links.querySelectorAll('[aria-pressed]').length,
    };
    for (const [key, button] of Object.entries(filters)) {
      button.textContent = controls[key] + ' · ' + counts[key];
      button.setAttribute('aria-pressed', String(key === filter));
    }
    if (connecting) {
      let match, matches = 0;
      for (const b of links.children) {
        // A removable connection's second button belongs to the same row.
        if (b.hasAttribute('aria-pressed')) {
          match = fold(b.textContent).includes(query);
          if (match) matches++;
        }
        b.hidden = !match;
        if (focusedLink && !focusedLink.isConnected && b.dataset.linkId === focusedLink.dataset.linkId &&
            b.hasAttribute('aria-pressed') === focusedLink.hasAttribute('aria-pressed') && match)
          b.focus({preventScroll:true});
      }
      empty.textContent = counts.connections && !matches ? 'No matching connections. Try a building name or pipe type.' : '';
      if (reset) connections.scrollTop = 0;
      if (focusedLink && !focusedLink.isConnected) search.focus({preventScroll:true});
      return;
    }

    const visible = rows.filter(row => (filter === 'all' || row.alert) && fold(row.name + ' ' + row.text).includes(query));
    const active = document.activeElement;
    const focusRow = list.contains(active);
    const focusAction = detail.contains(active) ? active.dataset.action : null;
    const selected = visible.find(row => row.node.id === id) || visible[0];
    const scroll = list.scrollTop, top = detail.scrollTop;
    list.replaceChildren();
    detail.replaceChildren();
    detail.hidden = !selected;
    if (!selected) {
      list.textContent = query ? 'No matching sites. Try another building name.' : 'No sites need attention.';
      if (filter === 'attention') {
        const show = document.createElement('button');
        show.textContent = 'Show all sites';
        show.onclick = () => { filters.all.focus(); filters.all.click(); };
        list.append(show);
      }
      return;
    }
    id = selected.node.id;
    for (const row of visible) {
      const button = document.createElement('button');
      button.className = 'network-entry';
      button.dataset.siteId = row.node.id;
      button.setAttribute('aria-pressed', String(row === selected));
      button.setAttribute('aria-controls', 'network-detail');
      const name = document.createElement('strong'), status = document.createElement('small');
      name.textContent = row.name;
      status.textContent = row.text;
      if (row.alert) status.className = 'network-warning';
      button.append(name, status);
      button.onclick = () => {
        id = row.node.id;
        draw();
      };
      list.append(button);
    }
    detail.append(card(selected.node));
    list.scrollTop = reset ? 0 : scroll;
    detail.scrollTop = previous === id ? top : 0;
    const selectedButton = list.querySelector('[aria-pressed="true"]');
    if (reset || previous !== id) selectedButton.scrollIntoView({block:'nearest'});
    previous = id;
    if (focusRow) selectedButton.focus({preventScroll:true});
    if (focusAction) {
      const target = [...detail.querySelectorAll('[data-action]')].find(b => b.dataset.action === focusAction);
      (target && !target.disabled ? target : selectedButton).focus({preventScroll:true});
    }
  }
  return {
    open(options = {}) {
      pending = options;
      previous = focusedLink = null;
      search.value = '';
    },
    render(s, view) {
      rows = utilitySites(s, view, label);
      if (pending) ({filter, id} = utilityStart(rows, pending));
      // Keep a just-resolved site visible, with the same action focused.
      const resolved = !pending && filter === 'attention' && rows.some(row => row.node.id === id && !row.alert);
      if (resolved) filter = 'all';
      draw(!!pending || resolved);
      pending = null;
    },
  };
}
