import {setSearchHint} from './keyboard-shortcuts.js';
import {drinkingTank, formatPower, waterReserve} from './basic-needs.js';
import {canSwitchBuilding, hasPowerService} from './infrastructure.js';
import {formatTrend, watershedLevels} from './resource-trends.js';
import {nodeIndex} from './wild-land.js';
import {wasteWarnings} from './session-ui.js';

const $ = id => document.getElementById(id);
const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const controls = {attention: 'Needs attention', all: 'All sites', connections: 'Connections'};
const lowSupply = n => n.demand > 0 && (n.power || 0) < .99;

function siteStatus(view, n, operation, lowWater, sys) {
  if (view === 'water') {
    const warnings = wasteWarnings(n);
    if (operation && /waiting for usable water/i.test(operation.status)) warnings.push(operation.status);
    if (lowWater && !n.enabled && canSwitchBuilding(sys, n) && drinkingTank(n))
      warnings.push('Switch on for ' + n.water[0].toFixed(1) + ' L of drinking water');
    if (lowWater && n.enabled && n.maintainFresh !== undefined && n.capacity[0] - n.water[0] >= .1) {
      const task = operation?.water;
      const action = task ? operation.status || (task.service ? 'Service queued' : 'Water delivery queued') : 'Carry water';
      warnings.push('Low village reserve · ' + action);
    }
    if (warnings.length) return {alert: true, text: warnings.join(' · ')};
  }
  if (!n.enabled)
    return {alert: !!operation, text: operation ? 'Job waiting · Switched off' : 'Switched off'};
  if (view === 'power') {
    if (lowSupply(n) || operation?.status === 'Waiting for power')
      return {alert: true, text: n.power > 0 && lowSupply(n) ? 'Limited power' : 'Waiting for power'};
    if (n.demand) return {text: formatPower(n.demand) + ' requested · Supplied'};
    if (n.generation) return {text: formatPower(n.generation) + ' generated'};
    if (n.battery) return {text: n.charge.toFixed(1) + ' / ' + n.battery.toFixed(1) + ' kWh'};
    return {text: 'On · No current demand'};
  }
  if (n.kind === 'river') return {text: 'Manual collection'};
  if (operation?.water) return {text: operation.status || 'Water job queued'};
  if(n.kind==='wetland')return {text:n.water[0].toFixed(1)+' L reclaimed · nearby irrigation only'};
  if (n.capacity[0]) return {text: n.water[0].toFixed(1) + ' / ' + n.capacity[0] + ' L clean water'};
  if (n.capacity[1]) return {text: n.water[1].toFixed(1) + ' / ' + n.capacity[1] + ' L irrigation'};
  return {text: 'Treatment · ' + (n.water[2] + n.water[3]).toFixed(1) + ' L waste'};
}

// Derive warnings from the same loads, reserve thresholds and waste readings
// as the HUD. A switched-off idle site is an intentional choice.
export function utilitySites(s, view, label) {
  const jobs = new Map();
  for (const job of s.operations || []) {
    if (job.done || (view === 'power' && job.water)) continue;
    if (!jobs.get(job.site)?.water || job.water) jobs.set(job.site, job);
  }
  const nodes = nodeIndex(s.infrastructure).live;
  const lowWater = view === 'water' && waterReserve(s, nodes).low;
  return nodes
    .filter(n => view === 'water' ? n.capacity.some(Boolean) : hasPowerService(s.infrastructure, n))
    .map(node => ({node, name: label(node), ...siteStatus(view, node, jobs.get(node.id), lowWater, s.infrastructure)}));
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

function renderWatershed(root, s, trends) {
  const {groundwater, capacity, river, flowLitersPerDay} = watershedLevels(s);
  const amount = n => Math.round(n).toLocaleString('en-US');
  const reading = (label, value, rate) => {
    const row = document.createElement('div');
    const level = document.createElement('strong');
    level.textContent = value;
    row.append(label, level);
    if (rate != null) {
      const change = document.createElement('span');
      change.textContent = formatTrend(rate, false, ' L');
      if (rate <= -.05) change.className = 'network-warning';
      row.append(change);
    }
    return row;
  };
  const note = document.createElement('small');
  note.textContent = trends
    ? 'Net changes cover the last game hour or time observed since loading. Rain replenishes the groundwater shared by all wells.'
    : 'Net changes appear after five game minutes. Rain replenishes the groundwater shared by all wells.';
  root.replaceChildren(
    reading('Groundwater', amount(groundwater) + ' / ' + amount(capacity) + ' L', trends?.groundwater),
    reading('River reserve', amount(river) + ' L', trends?.river),
    reading('River outflow', amount(flowLitersPerDay) + ' L/day'),
    note,
  );
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(text, onClick, className) {
  const button = element('button', text, className);
  button.type = 'button';
  button.onclick = onClick;
  return button;
}

// Keep numbered sites distinct. "House 1" should never include houses 10–19.
function matches(query, name, description, enabled) {
  if (!query) return true;
  const text = fold(name + ' ' + description);
  return query.split(/\s+/).every(term => {
    if (enabled !== undefined && (term === 'on' || term === 'off')) return enabled === (term === 'on');
    if (/^\d+$/.test(term)) return name.split(/\s+/).includes(term);
    return text.includes(term);
  });
}

const kinds = {power: 'Power', fresh: 'Clean water', greywater: 'Greywater', sewage: 'Sewage'};

// game.js provides the switch and removal actions. Keep those exact controls
// (including persistence) and give each end of a route its own inspection link.
function routeRows(links, sys, view, rows, label, visit) {
  const sites = new Map(rows.map(row => [row.node.id, row]));
  const routes = new Map();
  for (const link of sys.links) {
    if ((view === 'power') !== (link.kind === 'power')) continue;
    const from = sites.get(link.from)?.name || label(sys.nodes[link.from]);
    const to = sites.get(link.to)?.name || label(sys.nodes[link.to]);
    routes.set(String(link.id), {link, from, to});
  }
  for (const button of links.querySelectorAll('button[data-link-id]')) {
    const route = routes.get(button.dataset.linkId);
    if (route) route[button.hasAttribute('aria-pressed') ? 'toggle' : 'remove'] = button;
  }

  function endpoint(id, name) {
    if (!sites.has(id)) return element('span', name);
    const button = action(name, () => visit(id), 'network-end');
    button.title = 'View ' + name;
    return button;
  }

  function build({link, from, to, toggle, remove}) {
    const row = element('div', '', 'network-route');
    const power = link.kind === 'power';
    const kind = element('strong', kinds[link.kind]);
    if (link.work < link.required)
      kind.append(element('small', Math.floor(100 * link.work / link.required) + '% installed'));
    const description = kinds[link.kind] + (power ? ' between ' : ' from ') + from + (power ? ' and ' : ' to ') + to;
    const arrow = element('span', power ? '↔' : '→', 'network-direction');
    arrow.setAttribute('aria-hidden', 'true');
    toggle.textContent = link.enabled ? 'On' : 'Off';
    toggle.setAttribute('aria-label', description);
    row.append(kind, endpoint(link.from, from), arrow, endpoint(link.to, to), toggle);
    if (remove) {
      remove.className = 'network-remove';
      remove.setAttribute('aria-label', 'Remove ' + description);
      row.append(remove);
    }
    return row;
  }
  return {routes: [...routes.values()].filter(route => route.toggle), build};
}

export function networkBrowser(card, label) {
  const screen = $('network-screen'), links = $('utility-links'), list = $('network-nodes');
  const toolbar = element('div', '', 'network-toolbar'), body = element('div', '', 'network-layout');
  const detail = element('div'), connections = element('section');
  const search = element('input'), empty = element('div', '', 'network-empty');
  const watershed = element('section'), status = element('span', '', 'network-result-status');
  status.setAttribute('role', 'status');
  watershed.id = 'watershed-summary';
  watershed.setAttribute('aria-label', 'Watershed reserves');
  screen.prepend(watershed);
  detail.id = 'network-detail';
  detail.setAttribute('role', 'region');
  screen.querySelector('#network-nodes + h3')?.remove(); // Replaced by the Connections filter.
  connections.id = 'network-connections';
  connections.setAttribute('aria-label', 'Network connections');
  connections.append($('connection-hint'), links);
  body.append(list, detail);
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', 'Network filters');
  screen.append(toolbar, status, body, connections);
  list.setAttribute('aria-labelledby', 'network-title');
  list.setAttribute('role', 'group');
  search.id = 'network-search';
  search.type = 'search';
  search.autocomplete = 'off';
  search.setAttribute('aria-label', 'Find a site or connection');
  setSearchHint(search,'Site or status…');

  let rows = [], filter, id, previous, pending, focusedLink, network;
  const filters = {};
  for (const key of Object.keys(controls)) {
    const button = action(controls[key], () => {
      if ((filter === 'connections') !== (key === 'connections')) search.value = '';
      filter = key;
      draw(true);
    });
    button.dataset.networkFilter = key;
    button.append(element('span', '', 'network-count'));
    toolbar.append(button);
    filters[key] = button;
  }
  const nextIssue = action('Next issue →', null, 'next-issue');
  toolbar.append(nextIssue, search);
  search.oninput = () => draw(true);
  search.onkeydown = e => {
    if (e.isComposing || !['ArrowDown', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    const target = filter === 'connections'
      ? links.querySelector('.network-route:not([hidden]) button')
      : list.querySelector('.network-entry');
    (target || empty.querySelector('button'))?.focus();
  };
  // Keep one Tab stop for the list. Arrow keys change the selected site,
  // so Tab always proceeds to its actions, even in a large village.
  list.onkeydown = e => {
    const current = e.target.closest('.network-entry');
    if (!current || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const target = {
      ArrowDown: current.nextElementSibling, ArrowUp: current.previousElementSibling,
      Home: list.firstElementChild, End: list.lastElementChild,
    }[e.key];
    if (target) {
      e.preventDefault();
      target.click();
    }
  };
  // Game redraws the original connection controls before management.render().
  $('management').addEventListener('focusin', event => {
    focusedLink = links.contains(event.target) && event.target.dataset.linkId ? event.target : null;
  });

  function visit(siteId) {
    filter = 'all';
    id = siteId;
    search.value = '';
    draw(true);
    list.querySelector('[aria-pressed="true"]')?.focus({preventScroll: true});
  }

  function noResults(container, message, showAll = false) {
    empty.replaceChildren(element('p', message));
    if (search.value) empty.append(action('Clear search', () => {
      search.value = '';
      draw(true);
      search.focus();
    }));
    if (showAll) empty.append(action('Show all sites', () => {
      filters.all.click();
      filters.all.focus();
    }));
    container.append(empty);
    status.textContent = message;
  }

  function drawConnections(query, reset) {
    const {routes, build} = network;
    // Following a site's Connections button fills the same editable search.
    const exact = rows.find(row => fold(row.name) === query);
    if (!routes.length) links.replaceChildren();
    let count = 0, restore;
    for (const route of routes) {
      const {link, from, to, toggle, remove} = route;
      if (!route.element) {
        route.element = build(route);
        links.append(route.element);
      }
      const visible = exact ? link.from === exact.node.id || link.to === exact.node.id :
        matches(query, from + ' ' + to, kinds[link.kind], link.enabled);
      route.element.hidden = !visible;
      if (!visible) continue;
      count++;
      if (focusedLink?.dataset.linkId === toggle.dataset.linkId)
        restore = focusedLink.hasAttribute('aria-pressed') ? toggle : remove;
    }
    status.textContent = count + (count === 1 ? ' connection shown' : ' connections shown');
    if (!count) noResults(connections, routes.length
      ? 'No matching connections. Try a site name or a pipe type.'
      : 'No connections yet. Compatible buildings connect when construction finishes.');
    if (reset) connections.scrollTop = 0;
    if (focusedLink && !focusedLink.isConnected) (restore || search).focus({preventScroll: true});
  }

  function siteCard(selected) {
    const site = card(selected.node);
    const heading = site.querySelector('.node-heading');
    for (const meter of site.querySelectorAll('progress')) {
      const reading = meter.closest('.water-level') || meter.previousElementSibling;
      if (reading) meter.setAttribute('aria-label', reading.textContent);
    }
    const routes = network.routes.filter(({link}) => link.from === id || link.to === id);
    if (routes.length) {
      const off = routes.filter(({link}) => !link.enabled).length;
      const badge = off ? off + ' off' : routes.length;
      const show = action('Connections · ' + badge, () => {
        filter = 'connections';
        search.value = selected.name;
        draw(true);
        search.focus();
        search.select();
      });
      show.dataset.action = 'connections';
      if (off) show.className = 'has-disconnection';
      show.setAttribute('aria-label', 'Connections for ' + selected.name + ', ' + off + ' of ' + routes.length + ' switched off');
      heading.querySelector('[data-action="find"]').before(show);
    }
    return site;
  }

  function draw(reset = false) {
    const connecting = filter === 'connections', query = fold(search.value);
    setSearchHint(search,connecting ? 'Site or connection…' : 'Site or status…');
    search.setAttribute('aria-controls', connecting ? 'utility-links' : 'network-nodes');
    body.hidden = connecting;
    connections.hidden = !connecting;
    empty.remove();
    const counts = {
      all: rows.length,
      attention: rows.filter(row => row.alert).length,
      connections: network.routes.length,
    };
    for (const [key, button] of Object.entries(filters)) {
      button.lastElementChild.textContent = counts[key];
      button.setAttribute('aria-pressed', String(key === filter));
    }
    filters.attention.classList.toggle('has-alerts', counts.attention > 0);
    if (connecting) {
      nextIssue.hidden = true;
      return drawConnections(query, reset);
    }

    const matchesSearch = rows.filter(row => matches(query, row.name, row.text));
    const issues = matchesSearch.filter(row => row.alert);
    const visible = filter === 'all' ? matchesSearch : issues;
    const active = document.activeElement;
    const focusRow = list.contains(active);
    const focusAction = detail.contains(active) ? active.dataset.action : null;
    const selected = visible.find(row => row.node.id === id) || visible[0];
    const scroll = list.scrollTop, top = detail.scrollTop;
    list.replaceChildren();
    detail.replaceChildren();
    detail.hidden = !selected;
    if (!selected) {
      nextIssue.hidden = true;
      const outside = filter === 'attention' && matchesSearch.length;
      noResults(list, outside && !query ? 'No sites need attention.' :
        outside ? 'Matching sites have no alerts.' : 'No matching sites. Try a site name or status.', outside);
      return;
    }
    id = selected.node.id;
    const currentIssue = issues.indexOf(selected);
    nextIssue.hidden = !issues.some(row => row !== selected);
    nextIssue.onclick = () => {
      id = issues[(currentIssue + 1) % issues.length].node.id;
      draw();
      if (nextIssue.hidden) list.querySelector('[aria-pressed="true"]').focus();
    };
    status.textContent = visible.length + (visible.length === 1 ? ' site' : ' sites') +
      ' shown. Selected ' + selected.name + '. ' + selected.text;
    for (const row of visible) {
      const button = action('', () => {
        id = row.node.id;
        draw();
      }, 'network-entry');
      button.dataset.siteId = row.node.id;
      button.setAttribute('aria-pressed', String(row === selected));
      button.setAttribute('aria-controls', 'network-detail');
      button.tabIndex = row === selected ? 0 : -1;
      button.append(element('strong', row.name), element('small', row.text, row.alert ? 'network-warning' : ''));
      list.append(button);
    }
    detail.setAttribute('aria-label', selected.name);
    detail.append(siteCard(selected));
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
    render(s, view, trends) {
      watershed.hidden = view !== 'water';
      if (!watershed.hidden) renderWatershed(watershed, s, trends);
      rows = utilitySites(s, view, label);
      network = routeRows(links, s.infrastructure, view, rows, label, visit);
      if (pending) ({filter, id} = utilityStart(rows, pending));
      // Keep a just-resolved site visible, with the same action focused.
      const current = rows.find(row => row.node.id === id);
      const resolved = !pending && filter === 'attention' && current && !current.alert;
      if (resolved) filter = 'all';
      if (current && detail.contains(document.activeElement) && !matches(fold(search.value), current.name, current.text))
        search.value = '';
      draw(!!pending || resolved);
      pending = null;
    },
  };
}
