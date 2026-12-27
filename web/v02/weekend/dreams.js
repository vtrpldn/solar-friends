import {profileFor} from './resident-personality.js';
import {CLOSE} from './friction.js';
import {calendar} from './weather.js';
import {sitesWhere} from './wild-land.js';

// What a resident hopes for once their first building stands. Each person has
// two further dreams, one after the other. Every condition is read from the
// village as it is, so nothing here needs its own bookkeeping beyond a count.
//   build: a finished building    close: that many close friends
//   taught: courses given         festas: festas attended
//   pages: pages in a collection  ritual: days a little tradition has lasted
//   skill: a level in a practical skill    people: residents in the village
const dream = (label, reason, goal) => ({label, reason, ...goal});
const FOLLOWING = {
  iara: [dream('Seeds of our own', 'Keep what the garden gives, so next year starts here.', {build: 'seed-house'}),
    dream('Teach what the garden taught me', 'Stand among visitors with soil on my hands and answer their questions.', {taught: 1})],
  bento: [dream('A workshop worth inheriting', 'Somewhere the next person can find every tool where it belongs.', {build: 'workshop'}),
    dream('Friends who notice', 'Be close enough to two people that I do not have to say I am tired.', {close: 2})],
  luz: [dream('A festa to remember', 'Three evenings with music, a full pot and nobody in a hurry.', {festas: 3}),
    dream('To be known', 'Three people who would notice my empty chair.', {close: 3})],
  caua: [dream('Hands that know the system', 'Get good enough that nothing here is a mystery.', {skill: ['utilities', 3]}),
    dream('Leave the knowledge here', 'Teach the repair, not just do it.', {taught: 1})],
  nina: [dream('A room for books', 'A quiet table where plans can wait.', {build: 'reading-room'}),
    dream('Plans made together', 'Run a course where I change my mind at least once.', {taught: 2})],
  joana: [dream('Trees at every age', 'Raise seedlings that will replace the oldest trees.', {build: 'seedling-bench'}),
    dream('Know every row', 'Work this ground until I could walk it in the dark.', {skill: ['farming', 3]})],
  davi: [dream('Trusted by the shy one', 'Become the person the animals come to.', {skill: ['animals', 3]}),
    dream('Company at dawn', 'Someone who shares the early hour with me.', {ritual: 5})],
  marina: [dream('No drop wasted', 'Catch the rain before it runs past us.', {build: 'rain-barrel'}),
    dream('A map others can read', 'Teach people to find their own water.', {taught: 1})],
  rafael: [dream('Our own earth yard', 'Make the bricks here, with whoever wants a turn.', {build: 'adobe-yard'}),
    dream('A master’s eye', 'Build until I can tell a true wall from across the field.', {skill: ['building', 4]})],
  teresa: [dream('Shelves for the lean months', 'Learn this fruit well enough to change my recipes.', {skill: ['preservation', 2]}),
    dream('A table with regulars', 'Keep the same company long enough to skip the small talk.', {ritual: 6})],
  miguel: [dream('One friend for the long net', 'Someone I would call before the job needs two.', {close: 1}),
    dream('A deck by the water', 'Sit by the river without a line in my hand.', {build: 'deck-banho'})],
  camila: [dream('A class of my own', 'Teach outside and let the beetles interrupt.', {taught: 1}),
    dream('A book of riddles', 'Fill ten pages, and keep two answers secret.', {pages: 10})],
  antonio: [dream('Furniture for friends', 'Work wood until my hands stop asking questions.', {skill: ['carpentry', 3]}),
    dream('Two chairs by the window', 'Someone to sit in the other one.', {close: 1})],
  yara: [dream('A place to paint', 'An easel among the flowers.', {build: 'painting-garden'}),
    dream('Ten flowers from life', 'Draw them before the season turns.', {pages: 10})],
  gabriel: [dream('Lights along the path', 'Walk home by our own electricity.', {build: 'streetlight'}),
    dream('Measure first', 'Understand the whole system before I promise anything.', {skill: ['utilities', 3]})],
  helena: [dream('Quieter voices', 'A village big enough to need a full circle.', {people: 8}),
    dream('Nobody by the door', 'Three festas where every neighbour finds a seat.', {festas: 3})],
  pedro: [dream('Laughing at the same joke', 'Two people who know when I am not joking.', {close: 2}),
    dream('The repair class', 'Teach patching, and collect better excuses.', {taught: 1})],
  rosa: [dream('Cook without counting', 'Learn this kitchen by heart.', {skill: ['cooking', 3]}),
    dream('Save me a plate', 'Three people who keep one back for me.', {close: 3})],
  mateus: [dream('Ten short poems', 'Finish something small.', {pages: 10}),
    dream('Somebody to wait with', 'A friend for the slow years.', {close: 1})],
  beatriz: [dream('A floor to dance on', 'Flags overhead and room for two pairs.', {build: 'dance-courtyard'}),
    dream('The whole village in time', 'Play four festas and hear everyone clap on the beat.', {festas: 4})],
};
export const dreamsFor = r => [{...profileFor(r).aspiration, build: profileFor(r).aspiration.key}, ...(FOLLOWING[r.id] || [])];
export const dreamsDone = r => r.mind?.fulfilled ? 1 + (r.mind.dreams || 0) : 0;
// The dream a resident holds now; after the last one, there is none.
export const currentDream = r => dreamsFor(r)[dreamsDone(r)];

// Any proper home answers a wish for one, and any planted field a wish for a garden.
const answers = (p, key, catalog) => p.key === key || key === 'house' && catalog[p.key]?.kind === 'home' || key === 'garden' && !!p.cultivation;
export function dreamProgress(s, r, dream, catalog, sites = s.projects) {
  if (dream.build) {
    const found = sites.filter(p => answers(p, dream.build, catalog) && !p.removal);
    return {have: Number(found.some(p => p.work >= catalog[p.key].work)), need: 1, started: found.length > 0};
  }
  const [have, need, unit] = dream.close ? [s.people.filter(p => p !== r && (r.friendships?.[p.id] || 0) >= CLOSE).length, dream.close, 'close friends']
    : dream.taught ? [r.mind?.taught || 0, dream.taught, 'courses taught']
    : dream.festas ? [r.mind?.festas || 0, dream.festas, 'festas']
    : dream.pages ? [r.mind?.album?.pages || 0, dream.pages, 'pages']
    : dream.ritual ? [Math.max(0, ...(r.rituals || []).map(v => v.count)), dream.ritual, 'days of one tradition']
    : dream.skill ? [Math.floor((r.practice?.[dream.skill[0]] || 0) / 300), dream.skill[1], `levels in ${dream.skill[0]}`]
    : [s.people.length, dream.people, 'residents'];
  return {have: Math.min(have, need), need, unit, started: have > 0};
}
export const fulfilled = progress => progress.have >= progress.need;
// The same answer as fulfilled(dreamProgress(…)). Every resident asks on every tick, and most wait
// for a building, so look only at the buildings that would do. A garden is any planted site, which
// can change, so that wish looks through them all.
const wishes = new Map();
export function dreamFulfilled(s, r, dream, catalog, sites = s.projects) {
  const key = dream.build;
  if (!key) return fulfilled(dreamProgress(s, r, dream, catalog, sites));
  if (key !== 'garden') {
    if (!wishes.has(key)) wishes.set(key, (def, p) => p.key === key || key === 'house' && def?.kind === 'home');
    sites = sitesWhere(s, catalog, wishes.get(key));
  }
  return sites.some(p => answers(p, key, catalog) && !p.removal && p.work >= catalog[p.key].work);
}

// People live with what they have for a season before hoping for the next thing.
export const DREAM_GAP = 30;
export const readyForNext = (s, r) => r.mind?.dreamDay === undefined || calendar(s.time).absoluteDay >= r.mind.dreamDay + DREAM_GAP;
export function countMoment(r, key) {
  const mind = r.mind ??= {memories: [], quietUntil: 0};
  mind[key] = (mind[key] || 0) + 1;
}
export function validDreams(m, r) {
  const count = n => n === undefined || Number.isSafeInteger(n) && n >= 0;
  return ['festas', 'taught', 'wins', 'hands', 'dreamDay'].every(k => count(m[k])) &&
    (m.dreams === undefined || count(m.dreams) && !!m.fulfilled && m.dreams < dreamsFor(r).length);
}
