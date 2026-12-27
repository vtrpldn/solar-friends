import * as THREE from 'three';
import { brl } from './money.js';
import { counted } from './amounts.js';
import { MATERIALS, buildNewTrack, planNewTrack } from './simulation.js';
import { GRAVEL_DEPTH } from './farm-track.js';
import { TRACK_WORKS, FILL_AT, cancelWork, hoursLeft, orderWork, quoteWork, stretchMetres, trackState, trackWorks } from './track-works.js';
import { roadOf } from './road-layout.js';
import { createPegs } from './access-road.js';

// The farm track's own panel: its condition, the work it could use, and choosing where it goes.
const PARK_COLUMN = 32.5, PARK_ROW = -15; // the cell the original clearing is centred on
const span = (hours) => hours < 1 ? 'under an hour' : counted(Math.round(hours), 'hour');
const share = (part) => part >= .995 ? 'all of it' : part < .005 ? 'none yet' : Math.round(part * 100) + '%';

export function installTrackUI({ state, scene, hit, message, persist, elevationAt, busy, buyStone, refresh, clearSelection, focus }) {
  const panel = document.getElementById('track-panel');
  let open = false, choosing = false, draft = null, pegs = null, drawn = '';
  const el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
  const button = (text, onclick) => el('button', text, { type: 'button', onclick });

  // The load a truck left at the gate, until the last barrow is in.
  const pile = new THREE.Group(), crate = new THREE.BoxGeometry(.8, .55, .6);
  for (const [x, y, z, color] of [[-.5, .28, 0, '#a77a48'], [.45, .28, .1, '#b88c55'], [-.05, .83, .05, '#9a6d3e'], [.4, .28, .85, '#c9b58b']]) {
    const box = new THREE.Mesh(crate, new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    box.position.set(x, y, z); box.rotation.y = x; box.castShadow = box.receiveShadow = true;
    pile.add(box);
  }
  pile.visible = false;
  scene.add(pile);
  function placePile() {
    const s = state();
    pile.visible = !!s.delivery?.gate && !s.delivery.gate.done;
    if (!pile.visible) return;
    const p = roadOf(s).along(9), x = p.x + p.dz * 2.6, z = p.z - p.dx * 2.6;
    pile.position.set(x, elevationAt(x, z, s.elevationSeed, s.terrainPads), z);
  }
  function mark(found) {
    if (pegs) { scene.remove(pegs); pegs.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); pegs = null; }
    draft = found;
    if (found) scene.add(pegs = createPegs(state(), found.plan));
  }
  function stopChoosing() { choosing = false; mark(null); drawn = ''; }
  function close() { open = false; stopChoosing(); render(); }

  function order(kind, scope) {
    const error = orderWork(state(), kind, scope);
    message(error || TRACK_WORKS[kind].name + ' is on the work list.');
    if (!error) persist();
    refresh();
  }
  function condition(s, t) {
    const list = el('dl');
    const row = (name, value) => list.append(el('dt', name), el('dd', value));
    row('Length', Math.round(t.length) + ' m');
    row('Deepest rut', t.rut < 5 ? 'none' : Math.round(t.rut / 10) + ' cm');
    row('Drained', share(t.drained));
    row('Gravelled', share(t.gravel));
    if (t.wide) row('Widened', share(t.wide));
    return list;
  }
  const meaning = (t) => t.stuck ? 'A car would sink in now and take about half an hour to dig out.'
    : t.refused ? 'The supplier truck will not drive in. It leaves its load at the gate.'
    : t.soft > .35 ? 'Cars are slow and cut ruts into the soft ground.'
    : t.rut > FILL_AT ? 'The ground is firm, but the ruts are deep enough to catch a car after rain.'
    : 'Cars and the supplier truck get in and out without trouble.';
  function offers(s) {
    const box = el('div', '', { className: 'track-offers' });
    const why = { fill: 'Packs the ruts level.', drain: 'Ditches lead rain away, so the ground dries sooner.',
      gravel: `Stone ${GRAVEL_DEPTH / 10} cm deep under the wheels carries a truck in the wet.`, widen: 'Spreads the wear and halves how fast ruts deepen.' };
    for (const kind of ['fill', 'drain', 'gravel', 'widen']) {
      const all = quoteWork(s, kind, 'all');
      if (!all.steps.length || trackWorks(s).some(j => j.kind === kind)) continue;
      const worst = quoteWork(s, kind, 'worst'), card = el('div', '', { className: 'track-offer' });
      card.append(el('strong', TRACK_WORKS[kind].name), el('p', why[kind]));
      const price = (q) => `${q.metres} m · ${span(q.hours)}` + (q.stone ? ` · ${counted(q.stone, 'stone pack')}` : '');
      const row = el('div', '', { className: 'track-buttons' });
      if (worst.steps.length < all.steps.length) row.append(button('Worst stretch: ' + price(worst), () => order(kind, 'worst')));
      row.append(button('All: ' + price(all), () => order(kind, 'all')));
      card.append(row);
      if (all.stone) {
        const { price: cost, quantity } = MATERIALS.stone, have = Math.floor(s.materials.stone || 0), missing = Math.max(0, all.stone - have);
        card.append(el('p', `${have} stone packs in store.` + (missing ? ` The rest would cost about ${brl(Math.ceil(missing / quantity) * cost)}.` : '')));
        if (missing) card.append(button('Buy or quarry stone', buyStone));
      }
      box.append(card);
    }
    return box;
  }
  function jobs(s) {
    const box = el('div', '', { className: 'track-jobs' });
    for (const job of trackWorks(s)) {
      const line = el('div', ''), crew = s.people.filter(r => r.trackJob === job.id && r.action === 'roadwork').map(r => r.name);
      line.append(el('strong', TRACK_WORKS[job.kind].name), el('p',
        [span(hoursLeft(s, job)) + ' of work left', job.steps.length && job.kind !== 'build' ? stretchMetres(s, job.steps) + ' m to go' : '',
          job.status || (crew.length ? crew.join(', ') : 'Waiting for free hands')].filter(Boolean).join(' · ')));
      if (job.auto) line.append(button('Put it first', () => order(job.kind, 'all')));
      if (job.kind !== 'carry') line.append(button(job.kind === 'build' ? 'Give up the new track' : 'Cancel', () => {
        cancelWork(s, job.id);
        // Cancelling a routine job also means leaving the ruts alone.
        if (job.auto) s.mainRoad.tend = false;
        persist(); refresh();
      }));
      box.append(line);
    }
    return box;
  }
  function route(s) {
    const box = el('div', '', { className: 'track-route' });
    if (s.mainRoad.plan) return box;
    if (!choosing) {
      box.append(el('p', 'The track can run further in, or the cars can park somewhere else. The gate stays where it is.'),
        button('Choose new parking', () => { choosing = true; drawn = ''; render(); message('Click the ground where the cars should park.'); }));
      return box;
    }
    box.append(el('strong', draft ? 'New track' : 'Click where the cars should park'));
    if (draft) box.append(el('p', `${Math.round(draft.length)} m from the gate, ${span(draft.hours)} of work` + (draft.trees ? `, ${counted(draft.trees, 'tree')} to fell` : '') +
      '. The present track stays in use until the new one is ready.'),
    button('Start cutting it', () => {
      const error = buildNewTrack(s, draft.plan.park);
      message(error || s.log[0]);
      persist();
      if (!error) stopChoosing();
      refresh();
    }));
    box.append(button('Keep the present track', () => { stopChoosing(); render(); }));
    return box;
  }
  function render(covered = false) {
    placePile();
    if (covered && open) { open = false; stopChoosing(); }
    const s = state();
    panel.hidden = !open || s.stage !== 'playing';
    if (panel.hidden) return;
    const t = trackState(s);
    const next = JSON.stringify([choosing, draft?.plan.park, t.title, Math.round(t.rut / 10), t.drained, t.gravel, t.wide, Math.floor(s.materials.stone || 0), s.mainRoad.tend, !!s.mainRoad.plan,
      trackWorks(s).map(j => [j.id, j.steps.length, Math.round(hoursLeft(s, j)), j.status, s.people.filter(r => r.trackJob === j.id && r.action === 'roadwork').length])]);
    if (next === drawn) return;
    drawn = next;
    const focused = panel.contains(document.activeElement) ? document.activeElement.textContent : null;
    const title = el('h2', 'Farm track', { id: 'track-title' });
    title.dataset.hint = 'farm-track';
    const shut = button('×', close);
    shut.className = 'track-close'; shut.setAttribute('aria-label', 'Close the farm track');
    const tend = el('label', '', { className: 'track-tend' }), box = el('input', '', { type: 'checkbox', checked: s.mainRoad.tend !== false });
    box.onchange = () => { if (box.checked) delete s.mainRoad.tend; else s.mainRoad.tend = false; persist(); };
    tend.append(box, ` Fill ruts deeper than ${FILL_AT / 10} cm without asking`);
    panel.replaceChildren(shut, title, el('p', t.title + '. ' + meaning(t), { className: 'track-state' }), condition(s, t), jobs(s),
      ...s.mainRoad.plan || choosing ? [] : [offers(s), tend], route(s));
    if (focused) ([...panel.querySelectorAll('button')].find(b => b.textContent === focused) || panel).focus({ preventScroll: true });
  }
  return {
    render, close,
    get isOpen() { return open; },
    open(show = false) {
      clearSelection();
      open = true; drawn = '';
      if (show) { const { centre } = roadOf(state()); focus({ x: 32 + centre.x / 2, z: 32 + centre.z / 2 }); }
      refresh();
      panel.focus({ preventScroll: true });
    },
    // While parking is being chosen the map belongs to this panel.
    click(e) {
      if (!open || !choosing || busy()) return false;
      const p = hit(e);
      if (!p) return true;
      const park = [Math.round(32 + p.x / 2 - PARK_COLUMN), Math.round(32 + p.z / 2 - PARK_ROW)];
      const found = planNewTrack(state(), park);
      mark(found.error ? null : found);
      message(found.error || 'Pegs and string show the new track.');
      drawn = '';
      render();
      return true;
    },
  };
}
