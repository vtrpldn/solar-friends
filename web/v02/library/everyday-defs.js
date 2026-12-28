// Small places for everyday life. Rules live in weekend/everyday-places.js; each cell is 2 × 2 m.
export const EVERYDAY_PLACES = {
  'honesty-stall': {
    name: 'Honesty stall', size: [2, 1], category: 'Food',
    materials: {wood: 4, planks: 3, roofing: 1, hardware: 1},
    description: 'A roadside shelf with a price board and a money box. Residents stock it with spare produce, and people driving past pay what they take. Place it within sight of the road gate.',
  },
  'swap-corner': {
    name: 'Swap corner', size: [2, 2], category: 'Community',
    materials: {wood: 5, planks: 3, roofing: 1, hardware: 1},
    description: 'A table under a small roof. On Saturday morning neighbours swap seeds, young trees, tools and produce for what the village can spare. No money changes hands.',
  },
  'shared-fridge': {
    name: 'Community fridge', size: [1, 1], category: 'Food',
    materials: {wood: 3, roofing: 1, cooling: 1, electrical: 1, hardware: 1},
    description: 'A fridge anyone may eat from. Food keeps longer while it has power. Careful residents put their name on a portion for later.',
  },
  'own-plots': {
    name: 'Personal garden plots', size: [4, 3], category: 'Food',
    materials: {wood: 4, compost: 2},
    description: 'Four small beds. Residents take one each, choose what to grow and look after it in their free time. Harvests go to the shared stores.',
  },
};
