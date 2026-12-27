import {friendshipLabel} from './resident-personality.js';
import {askToTalk, atOdds, strainBetween, strainReason, talkAsked, tieBetween, FADE_AFTER, FADE_FLOOR} from './friction.js';
import {calendar} from './weather.js';
import {dreamsFor, dreamsDone} from './dreams.js';
import {aspirationStatus} from './resident-mind.js';

const add = (parent, tag, text) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
};
// The Relationships tab of a resident: how close they are, what is between them, and who to nudge.
export function renderRelationships(detail, s, r, {illustrate, changed}) {
  add(detail, 'h3', 'Growing together');
  add(detail, 'p', `Close friends work 8% faster side by side. People at odds work 10% slower together and avoid each other. After ${FADE_AFTER} days apart, a friendship slowly fades.`);
  const today = calendar(s.time).absoluteDay;
  const order = s.people.filter(p => p !== r).sort((a, b) => Number(atOdds(s, r, b)) - Number(atOdds(s, r, a)) || (r.friendships?.[b.id] || 0) - (r.friendships?.[a.id] || 0));
  for (const friend of order) {
    const score = r.friendships?.[friend.id] || 0, odds = atOdds(s, r, friend), strain = strainBetween(s, r, friend), tie = tieBetween(s, r, friend);
    const row = add(detail, 'div'); row.className = 'relationship-row';
    const img = add(row, 'img'); illustrate(img, friend.id); img.alt = '';
    const text = add(row, 'div');
    add(text, 'strong', friend.name);
    add(text, 'p', odds ? 'At odds' : friendshipLabel(score));
    const bar = add(text, 'progress'); bar.max = 100; bar.value = score; bar.setAttribute('aria-label', `Friendship with ${friend.name}`);
    if (odds || strain >= 20) {
      const note = add(text, 'p', (odds ? '' : 'Some tension. ') + strainReason(tie)); note.className = 'relationship-strain';
    }
    const apart = tie ? today - tie.met : 0;
    if (apart >= FADE_AFTER && score > FADE_FLOOR) add(text, 'p', `They have not spent time together for ${apart} days.`);
    const memory = r.mind?.memories.find(m => m.other === friend.id);
    if (memory) add(text, 'p', memory.text);
    if (!odds) continue;
    const asked = talkAsked(s, r, friend), button = add(text, 'button', asked ? 'They have agreed to talk' : 'Ask them to talk it over');
    button.type = 'button'; button.disabled = asked;
    button.onclick = () => changed(askToTalk(s, r, friend) || `${r.name} and ${friend.name} will talk as soon as both can stop.`);
  }
}
// The current hope, with the ones before it.
export function renderDream(detail, s, r, catalog) {
  const wish = aspirationStatus(s, r, catalog), all = dreamsFor(r), done = dreamsDone(r);
  add(detail, 'h3', done < all.length ? 'A personal hope' : 'Everything hoped for');
  add(detail, 'p', `${wish.label} · ${wish.status}`);
  add(detail, 'p', wish.reason);
  if (done) add(detail, 'p', `Came true: ${all.slice(0, done).map(d => d.label.toLowerCase()).join(', ')}. ${r.name} needs company and fun ${done * 8}% less often.`);
}
