export const INDUSTRY = {};
function site(id, name, materials, description, size = [2, 2]) {
  INDUSTRY[id] = { name, materials, description, size, category: 'Buildings' };
}
site(
  'earthworks',
  'Bioconstruction bench',
  { wood: 4, planks: 4, tools: 1 },
  'Screen soil, mould adobe, ram earth, mix plaster or prepare clay. Supply water by hand or pipe.',
);
site(
  'adobe-yard',
  'Adobe drying yard',
  { earth: 4, wood: 2 },
  'Bricks dry flat for four days, 120 packs at a time, then finish on edge in covered stacks of up to 600 packs. Rain pauses the bricks on the ground.',
  [3, 2],
);
site(
  'drying-rack',
  'Covered drying rack',
  { bamboo: 6, roofing: 2, hardware: 1 },
  'Shelter adobe, clay blanks, poles, plant fibres or fuel. Rain slows drying.',
);
site(
  'press',
  'Manual brick press',
  { wood: 4, hardware: 4, tools: 2 },
  'Mix 5% cement by dry earth mass with prepared earth and water. Blocks cure for 28 days in stacks beside the press.',
);
site(
  'bamboo-tank',
  'Bamboo treatment tank',
  { tank: 1, plumbing: 2, wood: 4 },
  'Soak up to 24 poles with preservative and water before seasoning under cover.',
  [3, 2],
);
site(
  'weaving',
  'Weaving shelter',
  { bamboo: 6, roofing: 2, tools: 1 },
  'Split poles and weave panels, baskets, rope, mats and thatch.',
);
site(
  'carpentry',
  'Carpentry shed',
  { wood: 8, tiles: 6, tools: 2 },
  'Make beams, frames, furniture, openings, moulds and hand tools.',
  [3, 2],
);
site(
  'sorting',
  'Material recovery yard',
  { stone: 4, planks: 4, tools: 1 },
  'Recover timber, crush ceramic fragments, reclaim adobe and compost clean sawdust.',
);
site(
  'kiln',
  'Community kiln',
  { earth: 12, stone: 6, hardware: 2 },
  'Fire dry clay blanks with dry fuel. Full loads spread the cost of heating the lining across more pieces.',
);
