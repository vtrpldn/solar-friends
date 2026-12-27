import {villageAlerts, watchAlerts} from './village-alerts.js';
import {eventTime, eventHistory} from './event-history.js';
import {counted} from './amounts.js';
import {HOUR} from './weather.js';
import {keyLabel} from './keyboard-shortcuts.js';

const $ = id => document.getElementById(id);
const preferenceKey = 'solar-friends.alert-banners';
// The roda asks for a decision; nothing is wrong yet.
const severityText = a => a.severity === 'urgent' ? 'Urgent' : a.id === 'roda' ? 'Question' : 'Warning';
function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

export function installAlerts({state, holdPause, releasePause, beforeOpen, visit}) {
  const bell = $('show-alerts'), dialog = $('village-alerts'), entries = $('alert-entries');
  const banner = $('alert-banner'), read = $('read-alert'), preference = $('alert-preference');
  const views = dialog.querySelectorAll('[data-alert-view]');
  let owner = state(), watch = watchAlerts(owner.view?.alerts, owner.time);
  let active = [], resolved = [], bannerId, cleared = false, timer;
  const pending = new Set();
  try {
    const saved = localStorage.getItem(preferenceKey);
    if (['all','urgent','off'].includes(saved)) preference.value = saved;
  } catch { /* The preference lasts for this visit. */ }
  preference.onchange = () => {
    try { localStorage.setItem(preferenceKey, preference.value); } catch {}
  };

  function dismiss() {
    clearTimeout(timer);
    if (banner.contains(document.activeElement)) bell.focus({preventScroll:true});
    banner.hidden = true;
    bannerId = null;
    cleared = false;
    $('alert-announcement').textContent = '';
  }
  function finishBanner() {
    dismiss();
    showPending();
  }
  $('dismiss-alert').onclick = finishBanner;

  // Pause reading time while hovered or using the keyboard. A banner never
  // takes focus, pauses play, or replaces the current placement instructions.
  function expire() {
    clearTimeout(timer);
    if (!banner.matches(':hover, :focus-within')) timer = setTimeout(finishBanner, cleared ? 5000 : 8500);
  }
  // Fast speeds can solve a problem while its banner is being read, or just as it is clicked.
  // It stays long enough to say so, and a click then opens what has been resolved.
  function clearBanner() {
    if (cleared) return;
    cleared = true;
    banner.dataset.severity = 'cleared';
    read.firstElementChild.textContent = 'Resolved';
    read.title = 'Open resolved alerts.';
    expire();
  }
  banner.onpointerenter = () => clearTimeout(timer);
  banner.addEventListener('focusin', () => clearTimeout(timer));
  banner.onpointerleave = expire;
  banner.addEventListener('focusout', () => queueMicrotask(expire));

  const allowed = a => preference.value === 'all' || preference.value === a.severity;
  function showPending() {
    if (!pending.size || document.hidden || document.querySelector('dialog[open]')) return;
    const next = active.find(a => pending.has(a.id) && allowed(a));
    // A warning arriving behind an urgent banner still gets a turn if it persists.
    if (next && !banner.hidden && !cleared && banner.dataset.severity === 'urgent' && next.severity !== 'urgent') return;
    pending.clear();
    if (!next) return;
    bannerId = next.id;
    cleared = false;
    banner.dataset.severity = next.severity;
    banner.hidden = false;
    renderBanner(next);
    $('alert-announcement').textContent = severityText(next) + '. ' + next.title + '. ' + next.detail;
    expire();
  }
  function renderBanner(row) {
    const others = active.filter(allowed).length - 1;
    read.firstElementChild.textContent = severityText(row) + (others ? ' · ' + others + ' more ' + (others === 1 ? 'alert' : 'alerts') : '');
    read.lastElementChild.textContent = row.title;
    read.title = row.detail + ' Open village alerts.';
  }
  // Advance days can finish behind a summary dialog. Only surface problems
  // still present once the player has returned to the map.
  document.addEventListener('close', showPending, true);
  document.addEventListener('visibilitychange', showPending);

  function render(needs, enabled) {
    $('alert-slot').hidden = !enabled;
    if (owner !== state()) {
      owner = state();
      watch = watchAlerts(owner.view?.alerts, owner.time);
      active = [];
      resolved = [];
      pending.clear();
      if (bannerId) dismiss();
    }
    if (!enabled) { pending.clear(); if (bannerId) dismiss(); return; }
    const result = watch(villageAlerts(state(), needs), state().time);
    active = result.active;
    resolved = result.resolved;
    const urgent = active.filter(a => a.severity === 'urgent').length;
    const count = $('alert-count');
    count.hidden = !active.length;
    count.textContent = active.length;
    bell.dataset.severity = active[0]?.severity || 'clear';
    const status = active.length ? active.length + ' active, ' + urgent + ' urgent' : 'No active alerts';
    bell.setAttribute('aria-label', 'Village alerts. ' + status);
    bell.title = 'Village alerts · ' + status + ' · ' + keyLabel('alerts');
    if (bannerId && !cleared) {
      const current = active.find(a => a.id === bannerId);
      if (!current) clearBanner();
      else if (!allowed(current)) dismiss();
      else {
        banner.dataset.severity = current.severity;
        renderBanner(current);
      }
    }
    // A dialog can outlive the incident. Don't transfer its queued banner
    // to a recurrence that is still within the cooldown.
    for (const id of pending) if (!active.some(a => a.id === id && allowed(a))) pending.delete(id);
    for (const a of result.fresh) if (allowed(a)) pending.add(a.id);
    showPending();
  }

  function showList(view) {
    for (const button of views) {
      const selected = button.dataset.alertView === view;
      button.setAttribute('aria-pressed', selected);
      if (selected) entries.setAttribute('aria-label',button.firstChild.textContent.trim());
    }
    entries.replaceChildren();
    if (view === 'active') {
      for (const a of active) {
        const card = element('article', '');
        card.dataset.alert = a.id;
        card.dataset.severity = a.severity;
        const heading = element('div', '');
        heading.append(element('strong',severityText(a)),element('time',eventTime(a.since)));
        const action = element('button',a.action + ' →');
        action.onclick = () => {
          dialog.addEventListener('close', () => visit(a), {once:true});
          dialog.close();
        };
        card.append(heading, element('h3',a.title), element('p',a.detail), action);
        entries.append(card);
      }
    } else {
      const history = view === 'log' ? eventHistory(state()) : resolved;
      if (view === 'resolved') entries.append(element('p','Problems cleared since you opened this village.'));
      for (const item of history) {
        const row = element('div','');
        row.className = 'alert-history';
        const lasted = item.since === undefined ? 0 : (item.time - item.since) / HOUR;
        const when = eventTime(item.time) + (item.count > 1 ? ' · ×' + item.count : '') + (lasted >= 1 ? ' · lasted ' + counted(Math.round(lasted), 'hour') : '');
        row.append(element('time',when), element('p',item.text ?? '✓ ' + item.title));
        entries.append(row);
      }
    }
    if (!entries.children.length || view === 'resolved' && !resolved.length) {
      const empty = element('div','');
      empty.className = 'alert-empty';
      const heading = view === 'active' ? 'No active alerts' : view === 'resolved' ? 'No resolved alerts yet' : 'No events yet';
      empty.append(element('strong',heading));
      if (view === 'active') empty.append(element('p','The bell will flag shortages, stalled deliveries and other problems as they arise.'));
      entries.replaceChildren(empty);
    }
    entries.scrollTop = 0;
  }
  for (const button of views) button.onclick = () => showList(button.dataset.alertView);
  $('close-alerts').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => {
    if (e.key === 'Escape') e.stopPropagation(); // Preserve open map tools underneath.
  });
  function toggle() {
    if (dialog.open) return dialog.close();
    if ($('alert-slot').hidden) return;
    beforeOpen();
    const resume = holdPause();
    const view = cleared ? 'resolved' : 'active';
    pending.clear();
    dismiss();
    views[0].querySelector('b').textContent = active.length;
    views[1].querySelector('b').textContent = resolved.length;
    showList(view);
    dialog.addEventListener('close', () => releasePause(resume), {once:true});
    dialog.showModal();
  }
  read.onclick = bell.onclick = toggle;
  return {render, toggle, snapshot: () => owner === state() ? watch.snapshot() : undefined, get urgent(){return active.filter(a=>a.severity==='urgent');}};
}
