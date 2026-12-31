// What the village eats, on the Food page. The rules are in diet.js.
import {counted} from './amounts.js';
import {DIET, DIET_GROUPS, dietOf, dietIll, dietTired, dietWord, groupList, villageDiet} from './diet.js';
import {setFoodPlan} from './community-actions.js';

const add = (parent, tag, text, cls) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  parent.append(el);
  return el;
};
export function renderDiet(root, s, refresh, notify = () => {}) {
  if (s.mode === 'sandbox') return;
  const d = villageDiet(s), box = add(root, 'section', '', 'diet-card');
  box.setAttribute('aria-labelledby', 'diet-title');
  const title = add(box, 'h3', 'What people eat');
  title.id = 'diet-title'; title.dataset.hint = 'diet';
  if (!d.known) add(box, 'p', 'After three full days of meals, this shows what people eat and what is missing.');
  else {
    const fresh = s.people.map(dietOf).filter(v => v.known).every(v => v.fresh);
    const verdict = add(box, 'p', '', 'diet-verdict' + (d.wrong ? ' warning' : ''));
    add(verdict, 'strong', dietWord(d.score, fresh) + '. ');
    verdict.append(d.wrong ? `${d.wrong} of ${counted(d.people, 'resident')} eat too much of the same.` :
      d.missing.length ? `Enough for good health. ${groupList(d.missing).replace(/^./, c => c.toUpperCase())} would make it better.` : 'Everyone gets a bit of everything.');
    const rows = add(box, 'dl');
    for (const group of DIET_GROUPS) {
      const days = Math.round(d.days[group]);
      add(rows, 'dt', DIET[group].name);
      const cell = add(rows, 'dd'), pips = add(cell, 'span', '', 'diet-week');
      pips.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 7; i++) add(pips, 'i', '', i < days ? 'eaten' : '');
      add(cell, 'span', `${days} of 7 days`, 'diet-days');
      if (d.missing.includes(group)) add(cell, 'span', 'From ' + DIET[group].from, 'diet-from');
    }
    const worn = s.people.filter(r => dietTired(r) && !dietIll(r)), ill = s.people.filter(r => r.wellbeing?.ill?.cause === 'diet');
    if (worn.length) add(box, 'p', `${worn.map(r => r.name).join(', ')}: tired after weeks of narrow meals.`, 'diet-worn');
    if (ill.length) add(box, 'p', `${ill.map(r => r.name).join(', ')}: ill from months of narrow meals. Fruit or vegetables with other food every day will help.`, 'diet-worn');
  }
  const top = add(box, 'button', `Buy mixed groceries when meals get narrow: ${s.mixedShopping ? 'on' : 'off'}`);
  top.type = 'button'; top.dataset.action = 'mixed-shopping'; top.setAttribute('aria-pressed', String(!!s.mixedShopping));
  top.title = 'Sends for half an order of mixed groceries when people eat too much of the same, even with full shelves. It costs savings and keeps to the daily food budget.';
  top.onclick = () => { const error = setFoodPlan(s, 'mixedShopping', !s.mixedShopping); if (error) notify(error); refresh(); };
}
