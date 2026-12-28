// ⓘ buttons that explain how a system works. Any element with data-hint="id" gets one at its end,
// also when a screen draws that element again; the words live in hint-texts.js.
//
// Mouse: hover shows the note, a click keeps it open. Keyboard: focus shows it, Enter keeps it open.
// Touch: a tap opens and closes it. Escape hides a kept note and leaves the screen behind it open.
//
// Put data-hint on a heading or an empty <span>. Buttons, labels and summaries have their own click,
// so give those a <span> beside them instead.
import {HINTS} from './hint-texts.js';

const GAP = 8;

export function installHints(state) {
  const note = document.createElement('div');
  note.id = 'hint-note';
  note.className = 'hint-note';
  note.role = 'tooltip';
  note.setAttribute('popover', 'manual');
  document.body.append(note);
  // `kept` stays until dismissed. Otherwise the note goes when the pointer or focus leaves.
  let dot = null, id = '', kept = false, leaving;
  // Dialogs that were open before the current event. A dialog that is just opening focuses its first
  // control, which is often the note in its heading.
  const opened = new WeakSet();

  function hide() {
    clearTimeout(leaving);
    if (note.matches(':popover-open')) note.hidePopover();
    dot?.setAttribute('aria-expanded', 'false');
    dot?.removeAttribute('aria-describedby');
    dot = null; id = ''; kept = false;
  }
  function place() {
    const r = dot.getBoundingClientRect();
    const left = r.left + r.width / 2 - note.offsetWidth / 2, above = r.top - note.offsetHeight - GAP;
    note.style.left = `${Math.max(GAP, Math.min(innerWidth - note.offsetWidth - GAP, left))}px`;
    note.style.top = `${above >= GAP ? above : Math.max(GAP, Math.min(innerHeight - note.offsetHeight - GAP, r.bottom + GAP))}px`;
  }
  function show(button, keep) {
    clearTimeout(leaving);
    if (dot === button) { kept ||= keep; return; }
    hide();
    const hint = HINTS[button.dataset.hintId], s = state();
    const title = document.createElement('strong');
    title.textContent = hint.title;
    note.replaceChildren(title, ...hint.text(s).map(text => Object.assign(document.createElement('p'), {textContent: text})));
    if (hint.story && s.mode === 'sandbox')
      note.append(Object.assign(document.createElement('p'), {className: 'hint-sandbox', textContent: 'Sandbox leaves out some of these rules.'}));
    dot = button; id = button.dataset.hintId; kept = keep;
    // Inside an open dialog, so it is drawn above it and stays part of it.
    (button.closest('dialog[open]') || document.body).append(note);
    note.showPopover();
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-describedby', note.id);
    place();
  }
  // Time to move the pointer from the button onto the note.
  const leave = () => { if (!kept) { clearTimeout(leaving); leaving = setTimeout(hide, 160); } };

  function button(hintId) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hint-dot';
    b.dataset.hintId = hintId;
    b.setAttribute('aria-label', 'About: ' + HINTS[hintId].title);
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(b, false); });
    b.addEventListener('pointerleave', leave);
    b.addEventListener('focus', () => {
      const dialog = b.closest('dialog');
      if (dialog && !opened.has(dialog)) {
        const next = [...dialog.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex="0"]')]
          .find(el => !el.disabled && !el.matches('.hint-dot') && el.checkVisibility({visibilityProperty: true}));
        if (next) { next.focus({preventScroll: true}); return; }
      }
      if (b.matches(':focus-visible')) show(b, false);
    });
    b.addEventListener('blur', () => { if (dot === b && b.isConnected) hide(); });
    b.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      if (dot === b && kept) hide(); else show(b, true);
    });
    return b;
  }

  function attach() {
    for (const dialog of document.querySelectorAll('dialog')) dialog.open ? opened.add(dialog) : opened.delete(dialog);
    for (const host of document.querySelectorAll('[data-hint]')) {
      const wanted = Object.hasOwn(HINTS, host.dataset.hint) ? host.dataset.hint : '';
      const present = host.querySelector(':scope > .hint-dot');
      if (present?.dataset.hintId === wanted) continue;
      if (!present && !wanted) continue;
      const focused = present === document.activeElement;
      present?.remove();
      if (!wanted) continue;
      const fresh = button(wanted);
      host.append(fresh);
      if (focused) fresh.focus({preventScroll: true});
    }
    // The screen was drawn again under an open note: carry on from the new button, or close.
    if (!dot || dot.isConnected && dot.checkVisibility({visibilityProperty: true})) return;
    const wasKept = kept, again = [...document.querySelectorAll('.hint-dot')].find(b => b.dataset.hintId === id && b.checkVisibility({visibilityProperty: true}));
    const lostFocus = document.activeElement === document.body || !document.activeElement;
    hide();
    if (!again) return;
    if (lostFocus && wasKept) again.focus({preventScroll: true});
    show(again, wasKept);
  }

  let queued = false;
  const queue = () => {
    if (queued) return;
    queued = true;
    // A microtask runs before the next paint, so a redrawn heading never shows without its button.
    queueMicrotask(() => { queued = false; attach(); });
  };
  new MutationObserver(queue).observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['data-hint', 'hidden', 'open']});
  attach();

  note.addEventListener('pointerenter', () => clearTimeout(leaving));
  note.addEventListener('pointerleave', leave);
  document.addEventListener('pointerdown', e => { if (dot && !e.target.closest?.('.hint-dot, .hint-note')) hide(); }, true);
  document.addEventListener('scroll', e => { if (dot && !note.contains(e.target)) hide(); }, true);
  addEventListener('resize', hide);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !dot) return;
    // Only a note the player opened takes the key. One that hover or focus brought up lets it pass,
    // so Escape still leaves a screen at the first press.
    if (kept) { e.preventDefault(); e.stopPropagation(); }
    hide();
  }, true);
}
