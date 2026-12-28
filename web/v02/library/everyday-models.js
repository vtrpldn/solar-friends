import {ball as roundBall, beam, box, cylinder} from '../workshop/models.js';

const sides = [-1, 1];
// Fruit, leaves and blossoms are small and many, so each is a simple solid.
const ball = (g, r, colour, x, y, z) => roundBall(g, r, colour, x, y, z, [1, 1, 1], 0);
// Colours for produce seen from the path; the rest reads as a filled crate.
const PRODUCE = {
  radish: 'bean', greens: 'moss', beans: 'jungle', corn: 'ochre', cassava: 'clay', sweet_potato: 'guava', pumpkin: 'guava',
  cowpea: 'straw', eggs: 'lime', honey: 'ochre', coffee: 'clay', 'harvest-basket': 'straw', 'garden-tools': 'indigo',
  'watering-can': 'blue', tree_starts: 'jungle',
};

// Posts and one roof sheet falling to the back.
function leanTo(g, w, d, front, back, dye) {
  for (const x of sides) {
    box(g, .09, front, .09, 'timber', x * (w / 2 - .12), front / 2, d / 2 - .12);
    box(g, .09, back, .09, 'timber', x * (w / 2 - .12), back / 2, -d / 2 + .12);
    beam(g, [x * (w / 2 - .12), front, d / 2 - .1], [x * (w / 2 - .12), back, -d / 2 + .1], .08, 'timber');
  }
  const roof = dye(box(g, w + .24, .05, Math.hypot(d + .3, front - back), 'tile', 0, (front + back) / 2 + .08, 0), 'blue');
  roof.rotation.x = -Math.atan2(front - back, d);
}
// A crate with up to four rows of whatever is in it.
function crate(g, id, amount, x, y, z, dye) {
  box(g, .46, .05, .4, 'timberLight', x, y + .025, z);
  for (const side of sides) {
    box(g, .46, .14, .03, 'timberLight', x, y + .1, z + side * .185);
    box(g, .03, .14, .4, 'timberLight', x + side * .215, y + .1, z);
  }
  const colour = PRODUCE[id] || 'straw';
  for (let i = 0; i < amount * 2; i++)
    dye(ball(g, .075, 'leaf', x - .13 + (i % 4) * .087, y + .12 + (i >> 2) * .06, z + (i % 2 ? .07 : -.07)), colour);
}
const goodsOf = signature => (signature?.startsWith('goods:') ? signature.split(':')[1] : 'greens*3,pumpkin*2,eggs*3,corn*2')
  .split(',').filter(Boolean).map(g => { const [id, n] = g.split('*'); return [id, Number(n)]; });

function honestyStall(g, stage, signature, {dye}) {
  for (const x of sides) box(g, .12, .08, 1.3, 'stone', x * 1.45, .04, 0);
  if (!stage) return;
  leanTo(g, 3.2, 1.5, 2.15, 1.8, dye);
  box(g, 3, .06, .62, 'timberLight', 0, .82, .1);
  box(g, 3, .06, .4, 'timberLight', 0, 1.24, -.32);
  if (stage === 1) return;
  for (const z of [-.5]) box(g, 3, .9, .04, 'timber', 0, .5, z);
  goodsOf(signature).slice(0, 8).forEach(([id, n], i) =>
    crate(g, id, n, -1.2 + (i % 5) * .5, i < 5 ? .85 : 1.27, i < 5 ? .12 : -.32, dye));
  // Money box with a slot, on its own post beside the shelf.
  dye(box(g, .24, .24, .2, 'teal', 1.32, .97, .16), 'bean');
  box(g, .12, .012, .025, 'glass', 1.32, 1.096, .16);
  // Price board: chalk lines while open, turned over when closed.
  const closed = signature?.endsWith(':closed');
  dye(box(g, .95, .5, .04, 'timber', 0, 1.86, .68), closed ? 'straw' : 'indigo');
  if (!closed) for (let i = 0; i < 3; i++) dye(box(g, .7 - i * .12, .035, .01, 'plaster', -.04 * i, 1.98 - i * .12, .706), 'lime');
}

function swapCorner(g, stage, signature, {dye}) {
  for (const x of sides) for (const z of sides) cylinder(g, .16, .2, .1, 'stone', x * 1.38, .05, z * 1.1, 8);
  if (!stage) return;
  leanTo(g, 3, 2.45, 2.45, 2.1, dye);
  if (stage === 1) return;
  box(g, 2.2, .07, .85, 'timberLight', 0, .76, 0);
  for (const x of sides) for (const z of sides) box(g, .08, .74, .08, 'timber', x * .98, .37, z * .32);
  const cloth = dye(box(g, 1.2, .012, .87, 'plaster', 0, .802, 0), 'ochre');
  cloth.position.x = -.2;
  goodsOf(signature).slice(0, 6).forEach(([id, n], i) => crate(g, id, n, -.8 + (i % 4) * .52, i < 4 ? .81 : .02, i < 4 ? .05 : .75, dye));
  for (const z of sides) box(g, 1.3, .06, .26, 'timber', 0, .44, z * .86 - .06);
  // A string of paper flags across the front.
  beam(g, [-1.38, 2.3, 1.12], [1.38, 2.3, 1.12], .02, 'timber');
  ['guava', 'lime', 'blue', 'ochre', 'moss', 'bean', 'lime'].forEach((c, i) => dye(box(g, .2, .22, .012, 'plaster', -1.14 + i * .38, 2.18, 1.12), c));
}

function sharedFridge(g, stage, signature, {dye}) {
  box(g, 1.3, .1, 1.1, 'stone', 0, .05, 0);
  if (!stage) return;
  leanTo(g, 1.45, 1.25, 2.2, 1.95, dye);
  if (stage === 1) return;
  const [full, labels] = signature?.startsWith('food:') ? signature.split(':').slice(1).map(Number) : [3, 2];
  dye(box(g, .8, 1.5, .66, 'plaster', 0, .87, -.08), 'lime');
  // Glass door with four shelves behind it.
  dye(box(g, .64, 1.2, .03, 'glass', 0, .93, .262), 'indigo');
  for (let row = 0; row < 4; row++) {
    box(g, .6, .02, .02, 'plaster', 0, .42 + row * .28, .285);
    if (row >= full) continue;
    for (let i = 0; i < 4; i++) dye(box(g, .1, .13, .02, 'plaster', -.21 + i * .14, .5 + row * .28, .285), ['guava', 'moss', 'straw', 'ochre'][(i + row) % 4]);
  }
  // Names on strips of tape.
  for (let i = 0; i < Math.min(4, labels || 0); i++) dye(box(g, .11, .04, .012, 'plaster', -.21 + i * .14, .5 + .28 * (i % Math.max(1, full)), .3), 'lime');
  dye(box(g, .035, .4, .05, 'timber', .27, .98, .29), 'cement');
  dye(box(g, .5, .16, .02, 'plaster', 0, 1.72, .262), 'ochre');
}

const FLOWERS = ['guava', 'ochre', 'lime', 'bean'];
function ownPlots(g, stage, signature, {dye, part}) {
  const beds = signature?.startsWith('beds:') ? signature.slice(5).split(',') : ['beans/3/0', 'flowers/4/0', 'greens/2/0', 'radish/4/0'];
  for (let i = 0; i < 4; i++) {
    const bed = part(g, -2.85 + i * 1.9, 0, 0);
    for (const x of sides) box(bed, .07, stage ? .2 : .08, 3.1, 'timber', x * .78, .1, 0);
    for (const z of sides) box(bed, 1.6, stage ? .2 : .08, .07, 'timber', 0, .1, z * 1.55);
    if (!stage) continue;
    const [crop, size = 0, weedy] = beds[i].split('/');
    dye(box(bed, 1.48, .12, 3.02, 'earth', 0, .08, 0), crop === 'grass' ? 'moss' : 'clay');
    if (stage === 1 || crop === 'grass') continue;
    // A stake with a painted board marks whose it is.
    box(bed, .05, .7, .05, 'timber', .6, .35, 1.42);
    dye(box(bed, .34, .18, .03, 'timberLight', .6, .68, 1.45), FLOWERS[i]);
    if (crop === 'bare') continue;
    const s = Number(size), tall = crop === 'corn' || crop === 'cassava' ? .34 : crop === 'flowers' || crop === 'beans' || crop === 'cowpea' ? .13 : .08;
    for (let row = 0; row < 6; row++) for (let col = 0; col < 3; col++) {
      const x = -.46 + col * .46 + (row % 2 ? .06 : -.06), z = -1.2 + row * .46, h = tall * s;
      dye(cylinder(bed, .05 + .02 * s, .07 + .035 * s, h, 'leaf', x, .14 + h / 2, z, 5), 'moss');
      dye(ball(bed, .07 + .045 * s, 'leaf', x, .16 + h, z), (row + col) % 3 ? 'moss' : 'jungle');
      if (s === 4 && crop === 'flowers') dye(ball(bed, .1, 'leaf', x, .33 + h, z), FLOWERS[(row + col + i) % 4]);
      else if (s === 4 && (row + col) % 2) dye(ball(bed, .075, 'leaf', x + .2, .15 + h * .7, z + .06), PRODUCE[crop] || 'ochre');
    }
    if (weedy === '1') for (let k = 0; k < 9; k++) dye(ball(bed, .06, 'leaf', -.6 + (k * .37) % 1.2, .17, -1.35 + k * .33), 'straw');
  }
  if (stage === 2) dye(cylinder(g, .13, .15, .26, 'teal', 3.78, .13, 1.7, 10), 'blue');
}

export function everydayModel(g, id, stage, signature, tools) {
  ({'honesty-stall': honestyStall, 'swap-corner': swapCorner, 'shared-fridge': sharedFridge, 'own-plots': ownPlots})[id](g, stage, signature, tools);
}
