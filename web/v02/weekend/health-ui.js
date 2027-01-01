// Who is hurt or ill, and how the village looks after them. The rules are in health.js.
import {KIT, SUPPLY_TARGETS, coldOf, healthPlan, hurtOf, laidUp, needsClinic, needsDressing, setRest, unwell, unwellText} from './health.js';

const add = (parent, tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  parent.append(el);
  return el;
};
/** What is being done for someone right now, in a few words. */
export function careText(s, r) {
  const carer = s.people.find(p => p.errand?.kind === 'care' && p.errand.patient === r.id);
  if (r.outsideWork?.clinic) return 'at the health post';
  if (needsClinic(s, r)) return 'needs the health post';
  if (carer && carer !== r) return `${carer.name} is looking after them`;
  if (needsDressing(s, r)) return 'needs a clean dressing';
  return laidUp(r) ? 'resting in bed' : coldOf(r) || hurtOf(r) ? 'up, on light work' : 'works slowly';
}
export function renderHealth(host, s, changed) {
  host.hidden = s.mode === 'sandbox' || s.stage !== 'playing';
  if (host.hidden) return;
  const plan = healthPlan(s), sick = s.people.filter(unwell), stock = s.materials[KIT] || 0;
  const draft = document.createElement('div');
  add(draft, 'h3', 'Health and care').dataset.hint = 'health';
  if (!sick.length) add(draft, 'p', 'Everyone is well.');
  else {
    const list = add(draft, 'ul');
    for (const r of sick) { const li = add(list, 'li'); add(li, 'strong', r.name); li.append(` · ${unwellText(r)} · ${careText(s, r)}`); }
  }
  const row = add(draft, 'div', undefined, 'health-choices');
  const group = (label, options, current, select) => {
    const box = add(row, 'div', undefined, 'health-choice');
    add(box, 'span', label);
    for (const [key, name, title] of options) {
      const b = add(box, 'button', name);
      b.type = 'button'; b.title = title; b.dataset.health = key; b.setAttribute('aria-pressed', String(key === current));
      b.onclick = () => { select(key); changed(); };
    }
  };
  group('When someone is hurt or ill', [['rest', 'Rest first', 'They stay in bed for the first days, and friends bring food.'], ['work', 'Light work', 'They carry on slowly. Healing takes longer and a second accident is likelier.']],
    plan.rest ? 'rest' : 'work', key => setRest(s, key === 'rest'));
  group(`Dressings to keep (${stock} in store)`, SUPPLY_TARGETS.map(n => [String(n), n ? String(n) : 'None', n ? 'Bought with the next car to town when half are gone.' : 'Nothing is bought. Cuts are only washed.']),
    String(plan.supplies), key => { plan.supplies = Number(key); });
  // Rebuild only when something reads differently, so a button keeps its focus.
  if (host.dataset.reading === draft.innerHTML) return;
  const focus = host.contains(document.activeElement) && document.activeElement.dataset.health;
  host.dataset.reading = draft.innerHTML;
  host.replaceChildren(...draft.childNodes);
  if (focus) host.querySelector(`[data-health="${focus}"]`)?.focus();
}
