import { firing } from './physical-calibration.js';
// Stock packs: display name, kg, cargo litres and town price per pack.
// Intermediate wet or unfinished goods have no town supplier.
const goods = {
  stalks: ['Collected crop stalks', 1, 10, 2],
  digestate: ['Digestate', 1, 1, 0],
  sifted: ['Prepared earth', 20, 15, 0],
  fibre: ['Plant fibre', 1, 8, 6],
  wet_adobe: ['Wet adobe', 22, 18, 0],
  adobe_bricks: ['Adobe bricks', 19, 16, 16],
  cement: ['Cement', 1, 0.85, 1],
  blocks: ['Stabilized earth blocks', 19, 15, 22],
  plaster: ['Natural plaster', 15, 12, 13],
  formwork: ['Ramming formwork', 5, 25, 90],
  rammed: ['Rammed earth sections', 18, 15, 0],
  strips: ['Split bamboo', 0.8, 5, 4],
  treatment: ['Bamboo preservative', 1, 2, 20],
  treated: ['Treated poles', 3, 18, 0],
  seasoned: ['Structural bamboo', 2.7, 18, 14],
  lattice: ['Woven panels', 2, 24, 15],
  cane_frame: ['Bamboo frames', 10, 65, 76],
  beams: ['Timber beams', 7, 24, 74],
  joinery: ['Door and window set', 8, 60, 150],
  furniture: ['Bed and table set', 9, 80, 180],
  dust: ['Clean sawdust', 0.5, 5, 0],
  offcuts: ['Untreated offcuts', 1, 5, 0],
  fuel: ['Dry fuel bundle', 2, 8, 8],
  clay: ['Washed clay', 16, 12, 6],
  greenware: ['Unfired clay blanks', 16, 14, 0],
  blanks: ['Dry clay blanks', 14, 14, 0],
  bricks: ['Fired bricks', 12, 10, 24],
  shards: ['Ceramic fragments', 1, 2, 0],
  aggregate: ['Recycled aggregate', 10, 7, 7],
  pipes: ['Clay drainpipes', 4, 10, 18],
  pots: ['Storage jars', 3, 12, 14],
  ollas: ['Irrigation pots', 3, 12, 16],
  trellis: ['Trellis', 3, 18, 16],
  rope: ['Fibre rope', 1, 4, 8],
  mats: ['Woven mats', 2, 15, 14],
  thatch: ['Thatch bundles', 4, 40, 17],
  handles: ['Tool handles', 0.5, 3, 6],
  reclaimed: ['Salvaged boards', 1.5, 6, 10],
};
export const industryUnits = {},
  industryStock = {};
for (const [id, [name, kg, litres, price]] of Object.entries(goods)) {
  industryUnits[id] = [name, kg, litres / 1000];
  industryStock[id] = [name, Math.max(1, Math.min(6, Math.floor(20 / kg))), price ? 4 : 0, price * 4];
}

// Inputs to the work model are person-hours per batch at ordinary skill.
export const localProcesses = {},
  cycles = {};
function job(kind, id, name, input, output, hours, water = 0, days = 0, stage = 'Drying') {
  localProcesses[id] = { kind, name, input, output, work: (hours * 60) / 0.45, water, local: true };
  if (days) cycles[id] = { days, stage, window: Infinity, plantingFraction: 0.75 };
}
const earth = (...args) => job('earthworks', ...args);
// 200 kg/h screening, 16 hand-moulded or 24 pressed units/h (two per pack),
// 100 kg/h mixing or tamping. Estimated crew productivity, excluding haulage.
earth('sift', 'Screen building earth', { earth: 8 }, { sifted: 8 }, 160 / 200);
earth('mould', 'Mould adobe', { sifted: 6, fibre: 2 }, { wet_adobe: 6 }, 12 / 16, 20);
earth('plaster_mix', 'Mix natural plaster', { earth: 3, fibre: 1 }, { plaster: 4 }, 60 / 100, 8);
earth('ram', 'Tamp earth in forms', { sifted: 8, formwork: 1 }, { rammed: 8, formwork: 1 }, 144 / 100, 12);
job(
  'press',
  'compress',
  'Press stabilized earth blocks',
  { sifted: 6, cement: 6 },
  { blocks: 6 },
  12 / 24,
  12,
  28,
  'Curing',
);
job('adobe-yard', 'sun_adobe', 'Sun-dry adobe', { wet_adobe: 6 }, { adobe_bricks: 6 }, 0.35, 0, 21);
job('drying-rack', 'roof_adobe', 'Shelter adobe under cover', { wet_adobe: 6 }, { adobe_bricks: 6 }, 0.35, 0, 24);
job(
  'bamboo-tank',
  'preserve_poles',
  'Treat bamboo',
  { bamboo: 6, treatment: 1 },
  { treated: 6 },
  0.75,
  24,
  7,
  'Soaking',
);
job('drying-rack', 'season', 'Season treated poles', { treated: 6 }, { seasoned: 6 }, 0.5, 0, 56, 'Seasoning');
job('drying-rack', 'fibres', 'Dry and comb crop residues', { stalks: 6 }, { fibre: 3 }, 0.5, 0, 1);
job('drying-rack', 'biomass', 'Dry untreated offcuts', { offcuts: 5 }, { fuel: 2 }, 0.25, 0, 14);
const weave = (...args) => job('weaving', ...args);
weave('split', 'Split bamboo', { bamboo: 2 }, { strips: 6, offcuts: 1 }, 0.5);
weave('panels_woven', 'Weave panels', { strips: 6 }, { lattice: 2 }, 2);
weave('basketry', 'Weave a harvest basket', { strips: 3 }, { 'harvest-basket': 1 }, 3);
weave('supports', 'Lash a trellis', { strips: 4 }, { trellis: 1 }, 0.5);
weave('twist', 'Twist rope', { fibre: 3 }, { rope: 2 }, 2);
weave('matting', 'Weave mats', { fibre: 5 }, { mats: 2 }, 6);
weave('bundle', 'Tie thatch', { fibre: 8, rope: 1 }, { thatch: 2 }, 0.75);
const cut = (...args) => job('carpentry', ...args);
cut('pole_frame', 'Lash a bamboo frame', { seasoned: 4, hardware: 1 }, { cane_frame: 1 }, 2);
cut('beam', 'Shape beams', { wood: 4 }, { beams: 2, offcuts: 1, dust: 2 }, 1.5);
cut('forms', 'Make reusable formwork', { planks: 4 }, { formwork: 1, dust: 2 }, 1);
cut('openings', 'Fit doors and windows', { planks: 5, hardware: 1 }, { joinery: 1, offcuts: 1 }, 16);
cut('furnish', 'Build beds and tables', { planks: 6, hardware: 1 }, { furniture: 1, offcuts: 1, dust: 2 }, 16);
cut('turn', 'Turn tool handles', { offcuts: 2 }, { handles: 3, dust: 1 }, 0.5);
cut('tools_local', 'Fit garden tools', { handles: 2, tool_heads: 1 }, { 'garden-tools': 1 }, 0.5);
job('workshop', 'sawmill', 'Mill logs with power', { logs: 6 }, { wood: 7, offcuts: 6, dust: 4 }, 0.75);
job('sorting', 'reclaim', 'Dress salvaged boards', { reclaimed: 4 }, { planks: 3, offcuts: 1, dust: 1 }, 1);
job('sorting', 'crush', 'Crush broken ceramics', { shards: 10 }, { aggregate: 1 }, 0.5);
job('sorting', 'recover', 'Reprocess adobe', { adobe_bricks: 6 }, { earth: 5 }, 0.75);
job(
  'sorting',
  'carbon',
  'Compost clean sawdust and residues',
  { dust: 4, scraps: 4 },
  { compost: 3 },
  0.5,
  0,
  60,
  'Composting',
);
earth('wash', 'Separate clay from earth', { earth: 5 }, { clay: 4 }, 1, 16);
earth('shape', 'Shape clay blanks', { clay: 4 }, { greenware: 4 }, 2, 8);
job('drying-rack', 'air_clay', 'Air-dry clay blanks', { greenware: 4 }, { blanks: 4 }, 0.5, 0, 10);
function fire(id, name, n, output) {
  const heat = firing(n * goods.blanks[1], goods.fuel[1]);
  job(
    'kiln',
    id,
    name,
    { blanks: n, fuel: heat.packs },
    { ...output, shards: n },
    1 + n * 0.25,
    0,
    heat.days,
    'Firing and cooling',
  );
  localProcesses[id].heat = heat;
}
fire('tile_pair', 'Fire a small tile load', 2, { tiles: 2 });
fire('tile_load', 'Fire a full tile load', 8, { tiles: 8 });
fire('brick_load', 'Fire masonry bricks', 6, { bricks: 6 });
fire('drains', 'Fire drainpipes', 2, { pipes: 6 });
fire('pottery', 'Fire storage jars', 2, { pots: 8 });
fire('irrigators', 'Fire porous irrigation pots', 2, { ollas: 8 });
job(
  'biodigester',
  'digest',
  'Digest organic residues for biogas',
  { scraps: 8 },
  { digestate: 5 },
  0.5,
  0,
  30,
  'Digesting',
);
localProcesses.digest.gasYield = 1.2;
job(
  'sorting',
  'mature',
  'Mature digestate with plant fibre',
  { digestate: 5, stalks: 2 },
  { compost: 4 },
  0.5,
  0,
  45,
  'Composting',
);
job(
  'sorting',
  'mulch',
  'Shred clean bamboo offcuts for mulch',
  { offcuts: 4 },
  { compost: 2 },
  0.5,
  0,
  30,
  'Composting',
);
job('drying-rack', 'briquettes', 'Dry and bind stalks for fuel', { stalks: 8 }, { fuel: 2 }, 1, 0, 3);
job('camp-kitchen', 'fuel_meals', 'Cook with dry fuel', { food: 4, fuel: 1 }, { meals: 4, scraps: 1 }, 0.5);
job('carpentry', 'bamboo_bed', 'Build bamboo furniture', { seasoned: 4, rope: 1 }, { furniture: 1 }, 12);
job('weaving', 'screen', 'Weave a bamboo fence section', { strips: 6, rope: 1 }, { lattice: 2 }, 1.25);

// Residents clear these leftovers themselves once two batches pile up.
for (const id of ['reclaim', 'crush', 'carbon', 'mature']) localProcesses[id].tidy = true;

// The small workshop combines pre-drying and firing in a single order.
export const workshopHeat = firing(2 * goods.blanks[1], 4);
cycles.tiles = {
  stage: 'Preparing, firing and cooling',
  days: 10 + workshopHeat.days,
  window: Infinity,
  plantingFraction: 0.75,
};
// Earth wall units need the same weeks of curing as other unfired blocks.
cycles.walls = { stage: 'Curing', days: 28, window: Infinity, plantingFraction: 0.75 };
