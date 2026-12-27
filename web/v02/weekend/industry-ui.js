import { assemblyHours } from '../library/physical-calibration.js';
import {amount} from './amounts.js';
import { recipeBalance } from './production-accounting.js';
import { materialMass } from './material-measures.js';
import { recipeEvidence, references } from './evidence.js';
import { localProcesses } from '../library/local-industry.js';
import { choices, designBill, forecastBill, modes, regionalDesign, routes, seasons } from './production-plan.js';
import {
  PROJECTS,
  PROCESSES,
  materialCount,
  materialText,
  productionBlocker,
  blueprintQuote,
  quoteText,
} from './simulation.js';
import { BIOLOGY, biologyText, seasonAt } from './biological-production.js';
import { projectLabel } from './project-names.js';
import { loadSize } from './batch-loads.js';
import { renderLocalParts } from './local-parts-ui.js';
import { designEffects } from './house-comfort.js';
import { CLIMATE_PROFILES } from './climate-profiles.js';
import { awaitingParts, splitSupply, waitingDays } from './workshop-planner.js';

const titles = {
  foundation: 'Foundation',
  frame: 'Structure',
  wall: 'Walls',
  roof: 'Roof',
  finish: 'Finish',
  fittings: 'Fittings',
};
const buildings = Object.fromEntries(
  Object.entries(PROJECTS)
    .filter(([id, d]) => id !== 'field' && ['home', 'warehouse'].includes(d.kind))
    .map(([k, d]) => [k, d.name]),
);
const processes = Object.fromEntries(Object.entries(localProcesses).map(([id, r]) => [id, r.name]));
const describe = (items) =>
  Object.entries(items)
    .map(([id, n]) => materialText(id, n))
    .join(' · ');
function el(parent, tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  parent.append(node);
  return node;
}
function select(row, label, values, value, update) {
  const control = el(el(row, 'label', label), 'select');
  control.setAttribute('aria-label', label);
  for (const [id, name] of Object.entries(values)) control.add(new Option(name, id));
  control.value = value;
  control.onchange = () => update(control.value);
}
function button(row, text, action, primary = false) {
  const b = el(row, 'button', text, primary ? 'industry-primary' : '');
  b.type = 'button';
  b.onclick = action;
  return b;
}
export function industryPanel() {
  let recipe = 'mould',
    key = 'home-family',
    design,
    mode = 'once',
    target = 12,
    season = 'Summer',
    route = 'hybrid',
    mutirao = false,
    parts = true,
    owner;
  return function render(s, root, refresh) {
    const plan = s.industry,
      sandbox = s.mode === 'sandbox';
    if (owner !== s) {
      owner = s;
      key = plan?.key || 'home-family';
      design = { ...(plan?.design || regionalDesign(s.worldSettings?.biome)) };
      route = plan?.route || 'hybrid';
      mutirao = !!plan?.mutirao;
    }
    const update = () => render(s, root, refresh);
    const settings = () => (s.industry ??= { key: null, design: {}, route: 'hybrid', orders: {}, active: false });
    root.replaceChildren();
    const orders = Object.entries(plan?.orders || {});
    el(
      root,
      'summary',
      'Local production' +
        (plan?.key ? ' · ' + buildings[plan.key] : '') +
        (orders.length ? ' · ' + orders.length + (orders.length === 1 ? ' order' : ' orders') : ''),
    );
    const wrap = el(root, 'div', '', 'industry-body');
    const row = (parent) => el(parent, 'div', '', 'industry-row');
    const actions = (parent) => el(parent, 'div', '', 'industry-actions');
    if (!sandbox) {
      const heading = el(wrap, 'h3', 'Workshop orders');
      el(heading, 'small', seasonAt(s.time));
      const separate = el(wrap, 'label'),
        toggle = el(separate, 'input');
      toggle.type = 'checkbox';
      toggle.checked = !!plan?.separate;
      toggle.onchange = () => {
        settings().separate = toggle.checked;
        refresh();
      };
      separate.append(' Keep collected bed residues as stalks for fibre and fuel');
      const line = row(wrap);
      select(line, 'Process', processes, recipe, (v) => {
        recipe = v;
        update();
      });
      select(line, 'Order', modes, mode, (v) => {
        mode = v;
        update();
      });
      if (mode !== 'once') {
        const n = el(el(line, 'label', 'Target in stock units'), 'input');
        n.type = 'number';
        n.min = 1;
        n.max = 10000;
        n.value = target;
        n.onchange = () => {
          target = Math.max(1, Math.min(10000, Math.floor(+n.value) || 1));
          n.value = target;
        };
      }
      if (mode === 'season')
        select(line, 'Season', Object.fromEntries(seasons.map((k) => [k, k])), season, (v) => {
          season = v;
        });
      const r = localProcesses[recipe],
        sites = s.projects.filter(
          (p) => PROJECTS[p.key].kind === r.kind && p.work >= PROJECTS[p.key].work && !p.removal,
        );
      el(wrap, 'strong', PROJECTS[r.kind].name);
      el(
        wrap,
        'p',
        describe(r.input) +
          (r.water ? ' · ' + r.water + ' L water' : '') +
          ' → ' +
          describe(r.output) +
          (r.gasYield ? ' + ' + r.gasYield + ' biogas' : '') +
          biologyText(recipe, s),
      );
      if (loadSize(recipe) > 1)
        el(
          wrap,
          'p',
          'Holds up to ' + loadSize(recipe) + ' batches at once. A larger load takes the same wait and more hauling.',
        );
      const balance = recipeBalance(recipe, r);
      const audit = el(wrap, 'details');
      el(
        audit,
        'summary',
        'Batch estimate · ' +
          ((r.work * 0.45) / 60).toFixed(2) +
          ' person-hours · ' +
          amount(balance.inputKg) +
          ' kg in',
      );
      el(
        audit,
        'p',
        amount(balance.outputKg) +
          ' kg returned to stores · ' +
          amount(balance.lossKg) +
          ' kg remaining as moisture, fuel products or process residue. Water counts as 1 kg/L.',
      );
      if (r.heat)
        el(
          audit,
          'p',
          amount(r.heat.suppliedMJ) +
            ' MJ supplied by ' +
            materialMass({ fuel: r.input.fuel }) +
            ' kg of fuel.',
        );
      const evidence = recipeEvidence(recipe, r);
      el(audit, 'p', evidence.basis);
      for (const source of evidence.sources) {
        const ref = references[source],
          a = el(audit, 'a', ref.name + ' ↗');
        a.href = ref.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      const blocker = sites.map((p) =>
        s.infrastructure.nodes[p.id]?.enabled === false ? 'Switched off' : productionBlocker(s, p.id, recipe),
      );
      el(
        wrap,
        'p',
        sites.length
          ? blocker.includes('')
            ? 'Ready to queue'
            : blocker[0]
          : 'Build a ' + PROJECTS[r.kind].name + ' first. Orders wait for a free site.',
        'industry-note',
      );
      if (mode === 'surplus') el(wrap, 'p', 'Leaves at least one input batch and respects trade reserves.');
      else if (Object.keys(r.input).some((id) => Object.values(localProcesses).some((job) => job.output[id]))) {
        const chain = el(wrap, 'label'),
          box = el(chain, 'input');
        box.type = 'checkbox';
        box.checked = parts;
        box.onchange = () => (parts = box.checked);
        chain.append(' Make missing parts here first');
      }
      const queue = actions(wrap);
      button(
        queue,
        plan?.orders[recipe] ? 'Replace order' : 'Add order',
        () => {
          settings().orders[recipe] = { mode, target, season, ...(parts ? {} : { parts: false }) };
          refresh();
        },
        true,
      );
      for (const [id, o] of orders)
        button(
          queue,
          processes[id] +
            ' · ' +
            (o.mode === 'once'
              ? 'once'
              : modes[o.mode] + ' ' + o.target + (o.mode === 'season' ? ' · ' + o.season : '')) +
            ' ×',
          () => {
            delete plan.orders[id];
            refresh();
          },
        ).title = 'Stop future batches';
      el(wrap, 'hr');
      const waiting = awaitingParts(s, PROJECTS);
      if (waiting.length) {
        el(wrap, 'h3', 'Homes waiting for parts');
        for (const p of waiting) {
          el(wrap, 'strong', projectLabel(p, PROJECTS));
          renderLocalParts(el(wrap, 'div'), s, p, refresh);
        }
        el(wrap, 'hr');
      }
    }
    el(wrap, 'h3', 'Prepare a building');
    const build = row(wrap);
    select(build, 'Next blueprint', buildings, key, (v) => {
      key = v;
      update();
    });
    if (!sandbox)
      select(build, 'Supply plan', routes, route, (v) => {
        route = v;
        update();
      });
    if (PROJECTS[key].kind === 'home') {
      const options = row(wrap);
      for (const [k, list] of Object.entries(choices))
        select(options, titles[k], list, design[k] || 'standard', (v) => {
          design[k] = v;
          update();
        });
      const presets = actions(wrap);
      button(presets, 'Use regional design', () => {
        design = regionalDesign(s.worldSettings?.biome);
        update();
      });
      button(presets, 'Original materials', () => {
        design = {};
        update();
      });
    } else el(wrap, 'p', 'Eight storage jars add 64 spaces.');
    const bill = designBill(PROJECTS[key], design);
    if (PROJECTS[key].kind === 'home') {
      const climate = CLIMATE_PROFILES[s.worldSettings?.biome] || CLIMATE_PROFILES['mata-atlantica'];
      const effects = el(wrap, 'ul', '', 'design-effects');
      effects.setAttribute('aria-label', 'What this design changes in ' + climate.name);
      for (const line of designEffects(bill, PROJECTS[key].beds, climate.temperatureC)) el(effects, 'li', line);
    }
    const forecast = forecastBill(s, bill, PROJECTS, PROCESSES);
    el(
      wrap,
      'p',
      Math.round(materialMass(bill)).toLocaleString('en-US') +
        ' kg of supplies · ' +
        amount(assemblyHours(PROJECTS[key], bill)) +
        ' person-hours of assembly before hauling and breaks.',
    );
    const units = Object.values(bill).reduce((a, b) => a + b, 0);
    const detail = el(wrap, 'details');
    el(detail, 'summary', 'Bill of materials · ' + units + ' stock units');
    for (const [id, n] of Object.entries(bill)) {
      const have = materialCount(s, id);
      el(
        detail,
        'p',
        materialText(id, n) + ' · ' + (have >= n ? 'in stock' : materialText(id, n - have) + ' short'),
      );
    }
    if (!sandbox && route !== 'buy') {
      const steps = Object.entries(forecast.steps);
      const more = el(wrap, 'details');
      el(
        more,
        'summary',
        steps.reduce((n, [, q]) => n + q, 0) +
          ' batches · ' +
          forecast.water +
          ' L · ' +
          Math.ceil((forecast.work * 0.45) / 60) +
          ' hours of work',
      );
      const waits = waitingDays(forecast.steps, s, PROJECTS, PROCESSES, BIOLOGY);
      if (waits.longest)
        el(
          more,
          'p',
          'Longest single wait · about ' +
            amount(waits.longest) +
            ' days with the sites standing now. Steps that depend on each other add up. More sites shorten the wait. Weather changes the dates.',
        );
      for (const { key: id, n, loads, sites, days } of waits.rows) {
        const job = PROCESSES[id];
        el(
          more,
          'p',
          n +
            ' × ' +
            job.name +
            ' · ' +
            (sites ? '' : 'Need ') +
            PROJECTS[job.kind].name +
            (sites > 1 ? ' × ' + sites : '') +
            (loads < n ? ' · ' + loads + (loads === 1 ? ' load' : ' loads') : '') +
            (days ? ' · ' + amount(days) + ' days waiting' : ''),
        );
      }
      el(
        wrap,
        'p',
        describe(forecast.missing)
          ? 'Still needed from gathering or trade · ' + describe(forecast.missing)
          : 'All inputs accounted for.',
      );
    }
    if (!sandbox && route === 'hybrid') {
      const { make, buy } = splitSupply(s, { route }, bill, PROJECTS, PROCESSES, materialCount, BIOLOGY);
      el(wrap, 'p', 'Made here · ' + (describe(make) || 'nothing yet. Build the workshops above first.'));
      el(wrap, 'p', 'Bought when placed · ' + (describe(buy) || 'nothing'));
    }
    if (!sandbox) {
      const event = el(wrap, 'label'),
        box = el(event, 'input');
      box.type = 'checkbox';
      box.checked = mutirao;
      box.onchange = () => (mutirao = box.checked);
      event.append(' Request a weekend mutirão with two neighbours when placed');
      el(
        wrap,
        'p',
        'Apply, then place this building from Build. Workshops set finished parts aside for it as they come off the bench, so you can place several homes at once. Town purchases follow Auto-buy.',
      );
    } else
      el(
        wrap,
        'p',
        'Apply a design, then place it from Build. Start individual batches at completed workshops below.',
      );
    const buttons = actions(wrap);
    button(
      buttons,
      'Apply to next build',
      () => {
        Object.assign(settings(), {
          key,
          design: { ...design },
          route,
          active: !sandbox && route !== 'buy',
          mutirao: !sandbox && mutirao,
        });
        refresh();
      },
      true,
    );
    if (plan?.key) {
      button(buttons, 'Clear plan', () => {
        plan.key = null;
        plan.active = false;
        refresh();
      });
      el(
        wrap,
        'p',
        buildings[plan.key] +
          ' · ' +
          (sandbox ? 'Free in Sandbox' : routes[plan.route] + ' · ' + quoteText(blueprintQuote(s, plan.key))),
        'industry-note',
      );
    }
  };
}
